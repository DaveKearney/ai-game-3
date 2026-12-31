# contact sheet: python3 dev/fin-sheet.py <name> [cols] [cell width] [from s] [to s]
import sys,glob,os
from PIL import Image,ImageDraw
n=sys.argv[1]; cols=int(sys.argv[2]) if len(sys.argv)>2 else 4; cw=int(sys.argv[3]) if len(sys.argv)>3 else 480; a=float(sys.argv[4]) if len(sys.argv)>4 else 0; b=float(sys.argv[5]) if len(sys.argv)>5 else 1e9
f=[x for x in sorted(glob.glob(f'dev/out/fin/{n}/*.jpg')) if a<=int(os.path.basename(x)[:5])/10<=b]; w,h=Image.open(f[0]).size; ch=int(cw*h/w); per=cols*max(1,int(1900/ch))
for s in range(0,len(f),per):
  g=f[s:s+per]; im=Image.new('RGB',(cols*(cw+4),((len(g)+cols-1)//cols)*(ch+4)),(60,60,90)); d=ImageDraw.Draw(im)
  for i,x in enumerate(g): p=Image.open(x).resize((cw,ch)); X,Y=(i%cols)*(cw+4),(i//cols)*(ch+4); im.paste(p,(X,Y)); d.text((X+4,Y+ch-14),str(int(os.path.basename(x)[:5])/10),fill=(255,120,60))
  o=f'dev/out/fin/{n}-sheet{s//per}.jpg'; im.save(o,quality=88); print(o)
