cd "$(dirname "$0")/.."
T='{"eval":"JSON.stringify(window.__result)"}'
node dev/shot.mjs dev/hand.js dev/out/hand-4idle --timeout 115000 --steps '[{"eval":"(async()=>{const o=[];let l=\"\";for(let i=0;i<420;i++){await ff(1);const p=__run.game.peek(),k=[p.phase,p.teach,p.mode,document.querySelector(\".hint.in\")?.textContent].join(\"/\");if(k!==l){l=k;o.push(i+\"s \"+k)}if(p.phase===\"over\")break}return o.join(\" | \")})()"},{"wait":1500},'$T',{"eval":"(async()=>{const o=[];for(let k=0;k<4;k++){__start();await new Promise(r=>setTimeout(r,600));__run.game.solve(k);await new Promise(r=>setTimeout(r,700));o.push(JSON.stringify(__result))}return o.join(\" \")})()"}]'
for b in open grip together; do node dev/shot.mjs dev/reach.js dev/out/reach-4$b --query "bot=$b&from=2&dpr=1" --timeout 115000 --steps '[{"wait":20000},{"shot":"a"},{"wait":20000},{"shot":"b"},{"wait":20000},{"eval":"__peek()"},'$T']'; done
node dev/hand-play.mjs dev/reach.js reach-4idle "" 1280x720 6500 15 | cut -c1-2500; python3 dev/bit-sheet.py dev/out/reach-4idle-sheet.png 5 460 dev/out/reach-4idle-[0-9][0-9].png
node dev/shot.mjs dev/reach.js dev/out/reach-4solve --steps '[{"eval":"(async()=>{const o=[];for(let k=0;k<4;k++){__start();await new Promise(r=>setTimeout(r,500));__run.game.solve(k);await new Promise(r=>setTimeout(r,300));o.push(JSON.stringify(__result))}return o.join(\" \")})()"}]'
echo ALLDONE
