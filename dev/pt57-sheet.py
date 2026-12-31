# contact sheets: python3 dev/pt57-sheet.py <name> [columns] [per sheet]
import sys, json; from PIL import Image, ImageDraw, ImageFont
n = sys.argv[1]; cols = int(sys.argv[2]) if len(sys.argv) > 2 else 4; per = int(sys.argv[3]) if len(sys.argv) > 3 else 16
fs = json.load(open(f'dev/out/pt57-{n}.json')); W = 1900 // cols; font = ImageFont.truetype('/System/Library/Fonts/Menlo.ttc', 14)
for k in range(0, len(fs), per):
    im = [(Image.open(f).convert('RGB'), t) for f, t in fs[k:k + per]]; h = int(W * im[0][0].height / im[0][0].width); rows = -(-len(im) // cols); S = Image.new('RGB', (W * cols, (h + 4) * rows), (90, 90, 90)); d = ImageDraw.Draw(S)
    for i, (m, t) in enumerate(im): x, y = i % cols * W, i // cols * (h + 4); S.paste(m.resize((W - 3, h)), (x, y)); d.text((x + 6, y + h - 20), t, fill=(255, 220, 0), font=font)
    o = f'dev/out/pt57-{n}-sheet{k // per}.jpg'; S.save(o, quality=82); print(o)
