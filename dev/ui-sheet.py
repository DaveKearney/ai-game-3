import sys
from PIL import Image
out,cols,*f=sys.argv[1:]; cols=int(cols); im=[Image.open(x).convert('RGB') for x in f]; w,h=im[0].size; rows=-(-len(im)//cols)
S=Image.new('RGB',(cols*(w+6),rows*(h+6)),(70,20,20))
for i,m in enumerate(im): S.paste(m,((i%cols)*(w+6),(i//cols)*(h+6)))
S.save(out)
