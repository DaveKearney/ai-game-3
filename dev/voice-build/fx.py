"""Listens to the sounds that dev/voice-fx.mjs rendered: which words survive the wall, the microphone and the metal, and how loud each is."""
import sys, os, glob; from engine import *; from measure import asr, wer, lufs, tilt; from takes import lines
say = {l['id']: l['say'] for l in lines()}
for f in sorted(glob.glob(sys.argv[1] + '/*.f32'), key=lambda f: (f.split('~')[1], f)):
    id, fx, k = os.path.basename(f)[:-4].split('~')
    if len(sys.argv) > 2 and sys.argv[2] and fx != sys.argv[2]: continue
    # the noise is a quiet room round the listener: Whisper alone hears far below what an ear can
    y = np.fromfile(f, np.float32); w = np.fft.rfft(np.random.RandomState(1).randn(len(y))); w /= np.sqrt(np.maximum(np.arange(len(w)), 20)); w = np.fft.irfft(w, len(y)); t = asr(y + (w / w.std() * 10 ** (-52 / 20)).astype(np.float32))[0]; print(f'{fx:6s} {k:5s} {id:9s} words lost {min(1, wer(say[id], t)) * 100:3.0f}%  {lufs(y):6.1f} LUFS  peak {np.abs(y).max():.2f}  2-5k {tilt(y)[0]:4.0f} dB | {t}')
