#!/bin/sh
# contact sheet: listen-sheet.sh out.png cols a.png b.png ...
o=$1; c=$2; shift 2; python3 - "$o" "$c" "$@" <<'P'
import sys; from PIL import Image
o,c,*f=sys.argv[1:]; c=int(c); im=[Image.open(x).convert('RGB') for x in f]; s=900/im[0].width if im[0].width>900 else 1
im=[i.resize((int(i.width*s),int(i.height*s)),3) for i in im]; w,h=im[0].size; r=-(-len(im)//c); S=Image.new('RGB',(w*c+4*(c-1),h*r+4*(r-1)),(70,0,0))
for k,i in enumerate(im): S.paste(i,((k%c)*(w+4),(k//c)*(h+4)))
S.save(o)
P
