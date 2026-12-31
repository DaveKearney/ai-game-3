import json
W=lambda c:{"eval":"new Promise(r=>{const i=setInterval(()=>{const g=__stage.gameNow&&__stage.gameNow.dbg;if(!g||(%s)){clearInterval(i);r(g?g.T:'over')}},50)})"%c}
def act(name,key,q,shots):
    s=[{"wait":1200},{"key":" "},{"wait":900},{"eval":"__stage.gameNow.dbg.used=[3,3,3];__stage.gameNow.dbg.reading()"},W("g.phase==='read'&&g.ready"),{"wait":2600}]
    if name=='lock': s+=[{"shot":"r"},{"key":"ArrowLeft","hold":700},{"wait":900},{"shot":"s"}]
    s+=[{"eval":"__stage.gameNow.dbg.orbit=0.6+Math.PI/2*%d"%q},{"wait":1500},{"shot":"0"},{"key":" "},W("g.phase==='act'&&g.acting>2"),{"shot":"1"}]
    if key: s+=[{"eval":"window.__fr=[];(function f(n){__fr.push(n);requestAnimationFrame(f)})(performance.now())"},{"key":str(key),"hold":60},{"wait":700},{"key":" ","hold":700,"keep":True},{"shot":"2"},W("g.phase==='after'")]
    for i,w in enumerate(shots): s+=[{"wait":w},{"shot":chr(97+i)}]
    if key: s+=[{"up":" "}]
    s+=[{"wait":2500},{"shot":"x"},{"wait":5000},{"shot":"y"},W("!g"),{"eval":"[__result,window.__fr&&(()=>{const d=__fr.slice(1).map((v,i)=>v-__fr[i]).sort((a,b)=>a-b);return [d.length,d[d.length>>1],d[Math.floor(d.length*.95)],d[d.length-1]]})()]"}]
    json.dump(s,open(f'dev/sonar-{name}.json','w'))
act('lock',1,0,[2500,2500,2500,2500,3500,4000,6000]); act('dark',2,1,[1200,2500,3500,3500,5000]); act('speak',3,3,[2500,3000,2500,3000,4000,4000]); act('still',0,2,[23000,4000,3500,3000,3000])
