#!/bin/sh
for p in gate-page hold; do node dev/shot.mjs dev/$p.js dev/out/solve-$p --timeout 60000 --query dpr=1 --steps '[{"eval":"(async()=>{const o=[];for(let k=0;k<4;k++){if(k)__start();await new Promise(r=>setTimeout(r,300));__run.game.solve(k);await new Promise(r=>setTimeout(r,300));o.push(__result)}return o})()"}]'; done
