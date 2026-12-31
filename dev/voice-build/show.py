"""Pictures of the finished voice for a reader who cannot hear it: spectrogram, pitch, phones and words.   python show.py out.png id [id ...]"""
import sys, re, json, numpy as np
from engine import *; from PIL import Image, ImageDraw, ImageFont
def row(id, y, L, W=1500, H=190):
    x = np.pad(y, 512); hop = max(1, int(len(y) / (W - 90))); S = np.lib.stride_tricks.sliding_window_view(x, 1024)[::hop][:W - 90]; P = 20 * np.log10(np.abs(np.fft.rfft(S * np.hanning(1024), axis=1)).T[:214] / 120 + 1e-6); g = np.clip((P + 72) / 72, 0, 1); im = np.repeat(g[::-1], 1, 0); im = np.array(Image.fromarray((im * 255).astype(np.uint8)).resize((im.shape[1], H - 40))); A = np.zeros((H, W, 3), np.uint8); A[14:14 + im.shape[0], 90:90 + im.shape[1]] = np.stack([im * .9, im * .6, im * .35], -1).astype(np.uint8)
    I = Image.fromarray(A); d = ImageDraw.Draw(I); f = ImageFont.truetype('/System/Library/Fonts/Supplemental/Arial Unicode.ttf', 12); px = lambda t: 90 + t * SR / hop; F, C = f0_track(y); top, bot = 14, 14 + H - 40
    for i, v in enumerate(F):
        if v > 0: yy = bot - (np.log2(v / 70) / 2.2) * (bot - top); d.ellipse([px(i * .01) - 1.5, yy - 1.5, px(i * .01) + 1.5, yy + 1.5], fill=(90, 220, 255))
    for h in (100, 150, 200, 300): yy = bot - (np.log2(h / 70) / 2.2) * (bot - top); d.line([84, yy, 90, yy], fill=(90, 220, 255)); d.text((58, yy - 7), str(h), font=f, fill=(90, 160, 190))
    for a, b, s in L['ph']: d.line([px(a), bot - 26, px(a), bot + 4], fill=(120, 255, 120)); d.text((px(a) + 1, bot + 1), s, font=f, fill=(200, 255, 200) if s != '_' else (90, 90, 90))
    for a, b, s in L['words']: d.text((px(a), 0), s, font=f, fill=(255, 255, 255))
    d.text((2, 2), id, font=f, fill=(255, 200, 120)); d.text((2, 18), '%.2fs' % L['dur'], font=f, fill=(200, 160, 100)); return I
if __name__ == '__main__':
    src = open(f'{ROOT}/src/voice-data.js').read(); L = json.loads(re.search(r'LINES = (\{.*\});', src, re.S)[1]); Y = np.load(f'{CACHE}/final.npz'); R = [row(i, Y['x_' + i], L[i]) for i in sys.argv[2:]]; O = Image.new('RGB', (1500, 192 * len(R)))
    for k, r in enumerate(R): O.paste(r, (0, 192 * k))
    O.save(sys.argv[1])
