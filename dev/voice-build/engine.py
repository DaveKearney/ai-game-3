"""The voices of EPOCH 3: a hands-on wrapper round Kokoro-82M (Apache 2.0). Reads local weights only, never the network.

The stock pipeline hides the three things a performance is made of, so the forward pass is opened up here:
  durations  every phoneme's length can be stretched, and the exact alignment is kept for lip sync
  pitch      the predicted F0 curve can be moved, widened, tilted or redrawn before the voice is rendered
  who        the voice is a weighted average of several reference voices, and may change from phrase to phrase
"""
import os, json, re, warnings
os.environ.setdefault('HF_HUB_OFFLINE', '1'); os.environ.setdefault('HF_HUB_DISABLE_TELEMETRY', '1'); os.environ.setdefault('TOKENIZERS_PARALLELISM', 'false')
warnings.filterwarnings('ignore')
import numpy as np, torch
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '../..')); CACHE = os.path.join(ROOT, 'dev/cache/voice'); KOK = os.path.join(CACHE, 'kokoro')
SR = 24000; FRAME = 600                      # one duration frame = 25 ms; the pitch curve has two points per frame
THREADS = int(os.environ.get('VOICE_THREADS', 2)); torch.set_num_threads(THREADS)          # a small laptop with other people working on it

class Engine:
    def __init__(self):
        from loguru import logger; logger.remove()
        from kokoro.model import KModel
        self.m = KModel(repo_id='hexgrad/Kokoro-82M', config=f'{KOK}/config.json', model=f'{KOK}/kokoro-v1_0.pth').eval(); self.vocab = self.m.vocab; self._v = {}; self._g = {}
    def g2p(self, text, british=True):
        """Phonemes as [(word, phonemes, trailing space)]. Words may be forced: [word](/phonemes/) or restressed: [word](+1)."""
        if british not in self._g:
            from misaki import en, espeak
            self._g[british] = en.G2P(trf=False, british=british, fallback=espeak.EspeakFallback(british=british))
        _, toks = self._g[british](text); return [(t.text, t.phonemes or '', bool(t.whitespace)) for t in toks]
    def voice(self, name):
        if name not in self._v: self._v[name] = torch.load(f'{KOK}/voices/{name}.pt', weights_only=True)
        return self._v[name]
    def blend(self, mix, row):
        """mix: {voice: weight}; timbre and prosody may have different recipes: {'timbre': {...}, 'prosody': {...}}"""
        def one(m):
            s = sum(m.values()); return sum(self.voice(k)[row] * (w / s) for k, w in m.items())
        if 'timbre' in mix: t, p = one(mix['timbre']), one(mix['prosody']); return torch.cat([t[:, :128], p[:, 128:]], 1)
        return one(mix)
    @torch.no_grad()
    def render(self, ps, mix, speed=0.9, row=None, stretch=None, f0=None, energy=None, timbres=None):
        """ps: phoneme string. stretch: fn(chars, frames)->frames. f0: fn(hz array at 80 Hz, frames, energy)->hz array.
        Returns { audio, chars, dur (frames per char, first and last are the padding), f0 }"""
        m = self.m; chars = [c for c in ps if c in self.vocab]; ids = torch.LongTensor([[0, *[self.vocab[c] for c in chars], 0]]); n = ids.shape[1]
        row = min(509, max(0, len(chars) - 1 if row is None else row)); ref = self.blend(mix, row); L = torch.LongTensor([n]); mask = torch.zeros(1, n, dtype=torch.bool)
        d_en = m.bert_encoder(m.bert(ids, attention_mask=(~mask).int())).transpose(-1, -2); s = ref[:, 128:]
        d = m.predictor.text_encoder(d_en, s, L, mask); x, _ = m.predictor.lstm(d); dur = torch.sigmoid(m.predictor.duration_proj(x)).sum(-1)[0].numpy() / speed
        if stretch: dur = stretch(['^', *chars, '$'], dur)
        dur = np.maximum(1, np.round(dur)).astype(int); idx = torch.repeat_interleave(torch.arange(n), torch.LongTensor(dur)); a = torch.zeros(1, n, len(idx)); a[0, idx, torch.arange(len(idx))] = 1
        F, N = m.predictor.F0Ntrain(d.transpose(-1, -2) @ a, s)
        if f0: F = torch.tensor(np.asarray(f0(F[0].numpy().copy(), dur, N[0].numpy()), dtype=np.float32))[None]
        if energy: N = torch.tensor(np.asarray(energy(N[0].numpy().copy(), dur), dtype=np.float32))[None]
        t = m.text_encoder(ids, L, mask) @ a
        outs = [m.decoder(t, F, N, self.blend(k, row)[:, :128]).squeeze().numpy() for k in (timbres or [mix])]
        return dict(audio=outs[0], outs=outs, chars=['^', *chars, '$'], dur=dur, f0=F[0].numpy(), n=N[0].numpy())

def f0_track(x, sr=SR, hop=0.01, lo=60, hi=500):
    """Normalised autocorrelation pitch with a little continuity: returns (hz with 0 = unvoiced, clarity 0..1) every hop seconds."""
    w = int(0.04 * sr); h = int(hop * sr); x = np.pad(np.asarray(x, dtype=np.float64), (w // 2, w)); n = (len(x) - w) // h; nf = 4096; win = np.hanning(w)
    S = np.lib.stride_tricks.sliding_window_view(x, w)[:n * h:h]; S = S - S.mean(1, keepdims=True); e = np.sqrt((S ** 2).mean(1)); w0 = np.fft.irfft(np.abs(np.fft.rfft(win, nf)) ** 2)[:w]
    R = np.fft.irfft(np.abs(np.fft.rfft(S * win, nf, axis=1)) ** 2, axis=1)[:, :w]; R = R / (R[:, :1] + 1e-12) / np.maximum(w0 / w0[0], 0.05); F = np.zeros(n); C = np.zeros(n); a, b = int(sr / hi), int(sr / lo); last = 0
    for i in range(n):
        if e[i] < 0.004: last = 0; continue
        seg = R[i, a:b]; pk = np.where((seg[1:-1] > seg[:-2]) & (seg[1:-1] >= seg[2:]))[0] + 1
        if not len(pk): last = 0; continue
        c = seg[pk] - 0.02 * np.log2((pk + a) / a)
        if last: c = c - 0.12 * np.minimum(1.5, np.abs(np.log2((pk + a) / last)))
        k = pk[np.argmax(c)] + a; y0, y1, y2 = R[i, k - 1], R[i, k], R[i, k + 1]; C[i] = min(1, y1)
        if y1 > 0.5: last = k + 0.5 * (y0 - y2) / (y0 - 2 * y1 + y2 - 1e-12); F[i] = sr / last
        else: last = 0
    return F, C
