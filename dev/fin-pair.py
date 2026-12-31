import sys
from PIL import Image
o=sys.argv[1]; f=[Image.open(x) for x in sys.argv[2:]]; w,h=f[0].size; im=Image.new('RGB',(w*2+6,(h+6)*((len(f)+1)//2)),(60,60,90))
for i,p in enumerate(f): im.paste(p,((i%2)*(w+6),(i//2)*(h+6)))
im.save(o,quality=90)
