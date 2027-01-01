# python3 dev/sheet.py out.png cols width files...
import sys; from PIL import Image, ImageDraw
o,c,w,*F=sys.argv[1:]; c=int(c); w=int(w); I=[Image.open(f).convert('RGB') for f in F]; h=round(w*I[0].height/I[0].width); S=Image.new('RGB',(c*(w+4),-(-len(I)//c)*(h+4)),(70,20,70))
for i,m in enumerate(I):
  m=m.resize((w,h),Image.LANCZOS); t=(int(F[i].rsplit('-',1)[1][:4])-1000)/100; ImageDraw.Draw(m).text((6,4),f'{t:.1f}s',fill=(255,90,160)); S.paste(m,((i%c)*(w+4),(i//c)*(h+4)))
S.save(o)
