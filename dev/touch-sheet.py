# contact sheet: python3 dev/touch-sheet.py out.png width cols files...
import sys; from PIL import Image
o,w,c,fs=sys.argv[1],int(sys.argv[2]),int(sys.argv[3]),sys.argv[4:]; im=[Image.open(f).convert('RGB') for f in fs]; h=int(w*im[0].height/im[0].width)
W=Image.new('RGB',(w*c,h*((len(fs)+c-1)//c)))
for i,m in enumerate(im): W.paste(m.resize((w,h)),(i%c*w,i//c*h))
W.save(o)
