# contact sheet: python3 dev/bit-sheet.py out.png cols width a.png b.png ...
import sys
from PIL import Image, ImageDraw
out,cols,w=sys.argv[1],int(sys.argv[2]),int(sys.argv[3]);fs=sys.argv[4:]
im=[Image.open(f).convert('RGB') for f in fs];h=round(im[0].height*w/im[0].width);rows=-(-len(im)//cols)
s=Image.new('RGB',(cols*(w+4),rows*(h+4)),(60,30,60));d=ImageDraw.Draw(s)
for i,(f,m) in enumerate(zip(fs,im)):
    x,y=(i%cols)*(w+4),(i//cols)*(h+4);s.paste(m.resize((w,h),Image.LANCZOS),(x,y));d.text((x+4,y+4),f.split('/')[-1][:-4],fill=(120,160,120))
s.save(out)
