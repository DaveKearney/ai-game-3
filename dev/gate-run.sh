#!/bin/sh
# dev/gate-run.sh out bot rate secs [touch] : a whole GATE, sped up, with everything that was written on the screen
node dev/shot.mjs ${PAGE:-dev/gate-page.js} dev/out/gate-run-$1 --query "bot=$2&dpr=1&opts={\"rate\":$3}${5:+&touch=1}" ${5:+--size 390x844 --touch} --timeout 115000 --steps '[{"eval":"new Promise(r=>{const t=Date.now(),i=setInterval(()=>{if(window.__result||Date.now()-t>'$4'000){clearInterval(i);r()}},50)})"},{"shot":"end"},{"eval":"[__c,__result,JSON.stringify(__log),JSON.stringify(__dec)]"}]' | grep -v '^saved\|dev. blocked'
