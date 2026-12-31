#!/bin/zsh
# An ending through the real game and the real director: dev/endings-real.sh alone 2 '{will:14,care:-14}' | both 4 '{will:9,care:9,open:14}' | one 3 '{bond:14}' | off 1 '{will:-14}'
cd ${0:A:h}/..
st=$(python3 - "$1" "$2" "$3" <<'P'
import json,sys
e,n,fx=sys.argv[1:]
W=lambda c,ms:'new Promise(r=>{const t=Date.now(),i=setInterval(()=>{if(%s||Date.now()-t>%d){clearInterval(i);r([Date.now()-t,window.__epoch.director.store?.ending,window.__epoch.stage.updaters.size])}},50)})'%(c,ms)
print(json.dumps([{'eval':'void window.__epoch.director.onStep(s=>{if(s.t==="last"){window.__last=1;window.__epoch.director.store.fxlog.push({chapter:9,label:"test",fx:%s})}})'%fx},{'eval':W('window.__last',15000)},{'wait':1500},{'key':n,'wait':600},{'key':'Enter'},{'eval':W('window.__epoch.director.store?.ending',4000)},{'wait':7000},{'shot':e+'-mid'},{'eval':W('/You (ended|both|became one|let them)/.test(document.body.innerText)',60000)},{'wait':1500},{'shot':e+'-end'}]))
P
)
node dev/shot.mjs src/main.js dev/out/end-F --query "dev&fast=6&chapter=10&skipto=last&dpr=1" --steps "$st" --timeout 100000
