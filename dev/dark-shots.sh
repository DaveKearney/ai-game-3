# usage: dark-shots.sh <prefix> <steps> [size] [opts]   then a contact sheet: dev/out/<prefix>-sheet.png
O=$4; [ -z "$O" ] && O='{"seed":3}'
cd "$(dirname "$0")/.."; rm -f dev/out/$1-*.png; node dev/shot.mjs dev/dark.js dev/out/$1 --size ${3:-1280x720} --query "dpr=${5:-1}&opts=$O" --steps "$2" | grep -v '^saved'
python3 - "$1" <<'P'
import sys,glob; from PIL import Image
f=sorted(glob.glob(f'dev/out/{sys.argv[1]}-[a-z0-9]*.png')); f=[x for x in f if 'sheet' not in x]; im=[Image.open(x).convert('RGB') for x in f]; w,h=im[0].size; k=640/w if w>h else 330/w; W,H=int(w*k),int(h*k); c=2 if w>h else 4; S=Image.new('RGB',(W*c+4*c,(H+4)*((len(im)+c-1)//c)),(60,60,60))
for i,x in enumerate(im): S.paste(x.resize((W,H),Image.LANCZOS),((i%c)*(W+4),(i//c)*(H+4)))
S.save(f'dev/out/{sys.argv[1]}-sheet.png')
P
