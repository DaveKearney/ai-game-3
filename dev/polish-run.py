# python3 dev/polish-run.py <out> <game page query> <size> <gap s> <shots> [first js]
import json,subprocess,sys,os,re
os.chdir(os.path.dirname(os.path.abspath(__file__))+'/..'); o,q,z,g,n=sys.argv[1:6]; js=sys.argv[6] if len(sys.argv)>6 else 'void 0'
s=[{'wait':1200},{'eval':js}]+[x for i in range(int(n)) for x in ({'wait':int(float(g)*1000)},{'shot':'%02d'%i})]+[{'eval':'__gaps()+" "+JSON.stringify(window.__result)'}]
r=subprocess.run(['node','dev/shot.mjs','dev/polish-page.js','dev/out/polish-'+o,'--size',z,'--query','dpr=1&'+q,'--steps',json.dumps(s),'--timeout','280000'],capture_output=True,text=True)
print('==',o,'\n'.join(l[:900] for l in (r.stdout+r.stderr).split('\n') if l.strip() and not l.startswith('saved')))
