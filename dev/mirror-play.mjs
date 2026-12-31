// Plays MIRROR in real time.  node dev/mirror-play.mjs good|clumsy|idle [phone] [tag]
import { spawnSync } from 'child_process'; const [how, size = 'desk', tag = 'a'] = process.argv.slice(2), phone = size === 'phone', W = phone ? 390 : 1280, H = phone ? 844 : 720;
const ev = `const M=(x,y)=>document.getElementById('g2').dispatchEvent(new PointerEvent('pointermove',{clientX:x,clientY:y,pointerId:1,bubbles:true,pointerType:'mouse'}));let x=${W / 2},y=${H * .6},X=x,Y=y;setInterval(()=>{x+=(X-x)*.12;y+=(Y-y)*.12;M(x,y)},16);`;
const bot = { good: ev + `let i=0;setInterval(()=>{const p=window.__run.game.peek?.();if(p&&p.next){X=p.next.x;Y=p.next.y}else{i++;const a=[[.05,.5],[.95,.5],[.5,.05],[.5,.95]][i%4];X=a[0]*${W};Y=a[1]*${H}}},1600)`, clumsy: ev + `setInterval(()=>{X=Math.random()*${W};Y=Math.random()*${H}},900)`, idle: '' }[how];
const steps = [{ eval: `(()=>{${bot}})()` }, ...Array.from({ length: 16 }, (_, i) => [{ wait: 3600 }, { shot: String(i).padStart(2, '0') }, { eval: "JSON.stringify([window.__run.game.peek?.(), document.body.innerText.trim().slice(0,120), window.__result])" }]).flat()];
const o = `dev/out/mirror/${tag}-${how}-${size}`, r = spawnSync('node', ['dev/shot.mjs', 'dev/mirror.js', o, '--steps', JSON.stringify(steps), '--query', 'dpr=1', '--timeout', '88000', ...(phone ? ['--size', '390x844', '--touch'] : [])], { encoding: 'utf8' }); console.log(how, r.status, (r.stdout + r.stderr).split('\n').filter((l) => !/^saved/.test(l)).join('\n'));
spawnSync('python3', ['-c', `
import glob
from PIL import Image
f=sorted(glob.glob('${o}-[0-9][0-9].png'));im=[Image.open(x).convert('RGB') for x in f];s=${phone ? 0.7 : 0.5};c=${phone ? 8 : 3}
w,h=int(im[0].width*s),int(im[0].height*s);r=-(-len(im)//c);S=Image.new('RGB',(c*(w+4),r*(h+4)),(60,60,60))
for i,x in enumerate(im):S.paste(x.resize((w,h)),(i%c*(w+4),i//c*(h+4)))
S.save('${o}-sheet.png')`], { stdio: 'inherit' });
