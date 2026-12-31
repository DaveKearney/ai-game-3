#!/bin/zsh
# endings with the player's rhythm logged: dev/polish-ends.sh <end> <out> <calm 0|1> <size> <seconds between shots> <shots>
cd ${0:A:h}/..
st=$(python3 - "$@" <<'P'
import json,sys
e,o,c,z,g,n=sys.argv[1:7]; g=float(g); n=int(n)
s=[{'eval':'window.__taps=[];const f=setInterval(()=>{const a=window.__epoch&&window.__epoch.api;if(a&&!a.__p){a.__p=1;const x=a.audio;a.audio={now:x.now,tone:x.tone,sfx:(k,q)=>{if(/^bit:/.test(k))__taps.push([k,Math.round(performance.now())])}}}__epoch.stage.calm=%s},100);void 0'%('true' if c=='1' else 'false')}]
for i in range(n): s+=[{'wait':int(g*1000)}]+([{'key':' ','hold':80}] if e=='alone' and 'press' in sys.argv and i>=n-9 and i%2==0 else [])+[{'shot':'%02d'%i}]
s+=[{'eval':'JSON.stringify([__taps.map((t,i)=>i?t[1]-__taps[i-1][1]:t[0]),__info(),window.__finished])'}]
print(json.dumps(s))
P
)
node dev/shot.mjs dev/endings.js dev/out/polish-$2 --size $4 --query "end=$1&fast=1&dpr=1&run=4118" --steps "$st" --timeout 260000 2>&1 | grep -v saved | cut -c1-900
