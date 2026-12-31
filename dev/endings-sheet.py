# contact sheet: python3 dev/endings-sheet.py <prefix> [width] -> dev/out/<prefix>-sheet.jpg
import sys, glob, os; from PIL import Image
p = sys.argv[1]; W = int(sys.argv[2]) if len(sys.argv) > 2 else 760; d = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'out'); f = sorted(glob.glob(f'{d}/{p}-[0-9]*.png')); I = [Image.open(x).convert('RGB') for x in f]; I = [i.resize((W, i.height * W // i.width), Image.LANCZOS) for i in I]; n = 2 if W > 500 else 5; h = I[0].height
S = Image.new('RGB', (n * (W + 4), -(-len(I) // n) * (h + 4)), (70, 70, 70)); [S.paste(i, (k % n * (W + 4), k // n * (h + 4))) for k, i in enumerate(I)]; S.save(f'{d}/{p}-sheet.jpg', quality=88)
