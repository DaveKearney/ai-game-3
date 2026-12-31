// Plays DARK in real time with pointer events.  node dev/dark-play.mjs run|graves good|clumsy|idle [phone] [tag] [ff seconds first]
import { spawnSync } from 'child_process'; const [part, how, size = 'desk', tag = 'a', ff = '0'] = process.argv.slice(2), phone = size === 'phone';
const bot = { good: 'window.__bot({react:0.6,keep:5});setInterval(()=>window.__botStep(0.1),100)', clumsy: 'window.__bot({react:2.2});setInterval(()=>window.__botStep(0.1),100);setInterval(()=>__tap(Math.random()*innerWidth,Math.random()*innerHeight),1700)', idle: '0' }[how];
const steps = [...(+ff ? [{ eval: `${bot};__ff(${ff})` }] : [{ eval: bot }]), ...Array.from({ length: 13 }, (_, i) => [{ wait: 4700 }, { shot: String(i).padStart(2, '0') }, { eval: "JSON.stringify([window.__peek?.()?.sum, document.body.innerText.trim().slice(0,120)])" }]).flat(), { eval: 'JSON.stringify(window.__result)' }];
const o = `dev/out/dark/${tag}-${part}-${how}-${size}`, r = spawnSync('node', ['dev/shot.mjs', 'dev/dark.js', o, '--steps', JSON.stringify(steps), '--query', 'dpr=1&opts=' + encodeURIComponent(JSON.stringify({ part, seed: 3 })), '--timeout', '88000', ...(phone ? ['--size', '390x844', '--touch'] : [])], { encoding: 'utf8' }); console.log(how, r.status, (r.stdout + r.stderr).split('\n').filter((l) => !/^saved/.test(l)).join('\n'));
spawnSync('python3', ['-c', `
import glob,sys
from PIL import Image
f=sorted(glob.glob('${o}-[0-9][0-9].png'));im=[Image.open(x).convert('RGB') for x in f];s=${phone ? 1 : 0.5};c=${phone ? 7 : 3}
w,h=int(im[0].width*s*${phone ? 0.75 : 1}),int(im[0].height*s*${phone ? 0.75 : 1});r=-(-len(im)//c);S=Image.new('RGB',(c*(w+4),r*(h+4)),(60,60,60))
for i,x in enumerate(im):S.paste(x.resize((w,h)),(i%c*(w+4),i//c*(h+4)))
S.save('${o}-sheet.png')`], { stdio: 'inherit' });
