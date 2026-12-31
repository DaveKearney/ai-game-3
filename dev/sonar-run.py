import subprocess,sys,json
from PIL import Image
name,steps,q=sys.argv[1],sys.argv[2],sys.argv[3]; size=sys.argv[4] if len(sys.argv)>4 else '1280x720'
import os; os.chdir('/Users/davekearney/Documents/GitHub/ai-game-3')
r=subprocess.run(['node','dev/shot.mjs','dev/sonar.js','dev/out/sonar-'+name,'--timeout','170000','--size',size,'--query',q,'--steps',steps]+sys.argv[5:],capture_output=True,text=True); print(r.stdout[:3000].replace('saved /Users/davekearney/Documents/GitHub/ai-game-3/dev/out/',''),r.stderr[-1500:])
fs=[f"dev/out/sonar-{name}-{s['shot']}.png" for s in json.loads(steps if steps[0]=='[' else open(steps).read()) if 'shot' in s]
fs=[f for f in fs if os.path.exists(f)]
ims=[Image.open(f).convert('RGB') for f in fs]
if ims:
  w,h=ims[0].size; W=960 if w>h else 390; H=round(h*W/w); C=2 if w>h else 4; o=Image.new('RGB',(C*W+(C-1)*4,((len(ims)+C-1)//C)*(H+4)),(60,60,60))
  for i,m in enumerate(ims): o.paste(m.resize((W,H),Image.LANCZOS),((i%C)*(W+4),(i//C)*(H+4)))
  o.save(f'dev/out/sonar-{name}-sheet.png')
