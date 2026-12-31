# crop the same part of several frames: name x0,y0,x1,y1 cols t t t
import sys,glob
from PIL import Image,ImageDraw
n=sys.argv[1]; c=[float(v) for v in sys.argv[2].split(',')]; cols=int(sys.argv[3]); T=[float(t) for t in sys.argv[4:]]; F=sorted(glob.glob(f'dev/out/fin/{n}/*.jpg')); g=[]
for t in T:
  x=min(F,key=lambda f:abs(int(f[-9:-4])/10-t)); p=Image.open(x); w,h=p.size; g.append(p.crop((int(c[0]*w),int(c[1]*h),int(c[2]*w),int(c[3]*h))))
w,h=g[0].size; im=Image.new('RGB',(cols*(w+4),((len(g)+cols-1)//cols)*(h+4)),(60,60,90))
for i,p in enumerate(g): im.paste(p,((i%cols)*(w+4),(i//cols)*(h+4)))
im.save('dev/out/fin/crop.jpg',quality=92); print(im.size)
