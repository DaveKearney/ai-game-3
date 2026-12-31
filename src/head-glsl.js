// Shaders for the face. One warm key light, a cool rim, almost no fill. Everything works in head centimetres.
export const NOISE = `
float h11(float p){ p=fract(p*.1031); p*=p+33.33; p*=p+p; return fract(p); }
float h21(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float h31(vec3 p){ p=fract(p*.1031); p+=dot(p,p.zyx+31.32); return fract((p.x+p.y)*p.z); }
float vn(vec3 p){ vec3 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x),mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y),f.z); }
float fbm(vec3 p){ return vn(p)*.55+vn(p*2.1+7.)*.3+vn(p*4.3+3.)*.15; }`;
// The dark is full of writing: rows of dim words that drift, laid exactly on the character grid. warp bends the rows round whatever is standing in them.
export const FIELD = `
uniform vec2 uCells; uniform float uTime, uPresence, uField, uText;
float writing(vec2 g){ float r=floor(g.y), sp=(h11(r*1.7+3.)-.35)*1.3; float x=floor(g.x+uTime*sp+h11(r)*400.);
  float w=floor(x/9.), k=mod(x,9.), len=2.+floor(h21(vec2(w,r))*7.); float on=step(k,len-.5)*step(.18,h21(vec2(w+9.,r*3.1)));
  return on*(.35+.65*h21(vec2(x,r)+floor(uTime*.35+h21(vec2(x,r))*7.))); }
float field(vec2 frag, vec2 warp){ vec2 c=floor(frag*uCells), g=c+warp; float big=fbm(vec3(c*vec2(.011,.026)+vec2(uTime*.06,uTime*.013),uTime*.05)), cl=smoothstep(.34,.72,big);
  float lit=.22+.78*h21(vec2(floor((g.x+uTime*(h11(floor(g.y))-.5)*1.6)/6.),floor(g.y))); return mix(writing(g)*cl,lit*lit*(.10+.90*cl),uText); }`;
export const LIGHT = `
uniform vec3 uKeyPos, uKeyCol, uRimDir, uRimCol, uFill, uFill2, uFillDir; uniform float uRimB; uniform sampler2D uShadow; uniform mat4 uShadowM; uniform vec2 uRes; uniform float uSoft, uLight;
float shade(vec3 wp, vec3 N, float soft){ vec4 q=uShadowM*vec4(wp+N*.18,1.); vec3 p=q.xyz/q.w*.5+.5; if(p.x<.0||p.x>1.||p.y<.0||p.y>1.) return 1.; float s=0., a=h21(gl_FragCoord.xy)*6.283;
  for(int i=0;i<14;i++){ float r=sqrt((float(i)+.5)/14.)*soft, t=float(i)*2.39996+a; s+=step(p.z-.0022,texture2D(uShadow,p.xy+vec2(cos(t),sin(t))*r).r); } return s/14.; }
vec3 keyDir(vec3 wp){ return normalize(uKeyPos-wp); }
uniform vec4 uFlag; float keyFall(vec3 wp){ float d=distance(uKeyPos,wp)/length(uKeyPos); return 1./(d*d*d); }
float flag(vec3 r){ vec2 q=(r.xy-uFlag.xy)/vec2(8.2,9.); return mix(uFlag.z,1.,exp(-dot(q,q)*.9))*mix(uFlag.w,1.,smoothstep(-2.,8.5,r.z)); }`;
export const BEND = `
uniform mat4 uUnpose; uniform float uNeck;
float neckW(vec3 r){ return smoothstep(-15.5,-6.5,r.y+max(0.,-r.z)*.35); }
vec3 bend(vec3 p, vec3 rest){ return mix((uUnpose*vec4(p,1.)).xyz,p,neckW(rest)); }
vec3 bendN(vec3 p, vec3 rest){ return mix((uUnpose*vec4(p,0.)).xyz,p,neckW(rest)); }`;
export const skinV = `
attribute vec3 rest, nsm; attribute float aAo; attribute vec4 mask; varying vec3 vR, vN, vS, vW; varying float vAo; varying vec3 vM; ${BEND}
void main(){ vR=rest; vAo=aAo; vM=mask.xyz; vec3 p=bend(position,rest); vN=normalize(mat3(modelMatrix)*bendN(normal,rest)); vS=normalize(mat3(modelMatrix)*bendN(nsm,rest)); vec4 w=modelMatrix*vec4(p,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`;
export const depthV = `attribute vec3 rest; ${BEND} void main(){ gl_Position=projectionMatrix*viewMatrix*modelMatrix*vec4(bend(position,rest),1.); }`;
export const depthF = `void main(){ gl_FragColor=vec4(1.); }`;
// Out of the dark: first the writing itself brightens where the big planes of the face catch light, then the light wins, brightest places first.
export const REVEAL = `
uniform vec3 uInk; uniform vec4 uHole[8]; uniform float uLost; float gP=-1.; vec3 gR=vec3(0.,0.,-99.);
// What was lost: small places, fixed on the face, where the characters have gone or no longer know where they belong.
vec3 lost(vec3 lit, vec2 cell){ if(uLost<.5||gR.z<-50.) return lit; float m=0., w=0.; for(int i=0;i<8;i++){ if(float(i)>=uLost) break; vec4 q=uHole[i]; vec2 d=(gR.xy-q.xy)*vec2(1.,.92); float r=length(d)/abs(q.w), n=.34*(fbm(vec3(cell*vec2(.23,.4),float(i)*5.+uTime*.03))-.5)*2.; float k=step(r+n,1.)*step(0.,gR.z-q.z); m=max(m,k); w=max(w,k*step(q.w,0.)); 
    float stray=step(r,1.9)*step(1.-.16*exp(-(r-1.)*2.5),h21(cell+floor(uTime*.31+h21(cell*3.)*7.)*3.7))*step(0.,gR.z-q.z); m=max(m,stray*.9); }
  if(m<.05) return lit; float l=dot(lit,vec3(.3,.59,.11)); vec2 g=cell+vec2(floor(uTime*1.3+h11(cell.y)*9.)*(step(.5,h11(cell.y*3.))*2.-1.),0.); float on=step(.80-.18*w,h21(g*1.31+3.)); return mix(lit,vec3(l)*(.02+on*(.35+.5*w)),m); }
vec3 emerge(vec3 lit, vec3 N, vec2 frag){ float pr=gP<0.?uPresence:gP; lit=max(lit,vec3(0.)); float sl=sqrt(max(dot(lit,vec3(.3,.59,.11)),0.)); vec2 cell=floor(frag*uCells); lit=lost(lit,cell);
  float bell=smoothstep(.02,.35,pr)*(1.-smoothstep(.6,1.,pr)); float f=field(frag,N.xy*vec2(9.,-4.)*bell);
  float n=h21(cell+17.)*.10+fbm(vec3(cell*vec2(.06,.12),uTime*.2))*.30; float need=1.06-.75*smoothstep(0.,.6,sl)+n-.18; float k=smoothstep(need-.15,need+.15,pr*1.28);
  vec3 page=uInk*f*uField*(1.+9.*sl*smoothstep(.03,.5,pr))+uInk*sl*sl*.55*smoothstep(.05,.55,pr)*(.35+.65*f); return mix(page,lit,k); }`;
export const skinF = `
precision highp float; varying vec3 vR, vN, vS, vW, vM; varying float vAo; ${NOISE} ${FIELD} ${LIGHT} ${REVEAL}
uniform vec3 uTone, uLip, uBrow; uniform float uDetail, uPop, uAge, uBrowH, uBrowD, uFreck, uScalp, uFlush, uOpen;
float brow(vec3 r, out float edge){ float x=abs(r.x), t=clamp((x-1.25)/4.75,0.,1.); float yc=5.40+.80*sin(pow(t,.95)*2.2)-.58*t*t*t; float h=mix(.40,.10,smoothstep(.30,1.,t))*mix(.80,1.,smoothstep(0.,.25,t))*uBrowH; float d=(r.y-yc)/h; edge=d;
  float hair=vn(vec3(x*7.-r.y*6.,r.y*2.2,1.)*vec3(1.6,1.,1.)); float m=smoothstep(1.25,.45,abs(d)+(hair-.5)*.40); return m*smoothstep(1.05,1.85,x)*smoothstep(6.15,5.6,x)*step(4.,r.z)*(.86+.24*hair); }
// where the forehead turns into hair: a soft irregular line, lower at the temples, with fine strands growing out of it
float hairline(vec3 r){ float x=r.x-.3, y=r.y-(10.25-.030*x*x-.0016*x*x*x*x*.6); float st=vn(vec3(atan(r.x-1.5,r.y-2.)*90.,r.y*.8,2.)); return smoothstep(-1.3,.45,y+(st-.5)*.9); }
void main(){
  vec3 N0=normalize(vS+(vN-vS)*uDetail*(1.+uPop*(1.-.6*vM.y))), V=normalize(cameraPosition-vW), N=N0; vec3 r=vR; gR=vR; float soc=vM.z;
  // fine relief: pores, and lines that come with age
  N=normalize(N+(vec3(vn(r*9.),vn(r*9.+31.),vn(r*9.+57.))-.5)*.10*uDetail);
  float ln=0.; if(uAge>0.){ float fh=smoothstep(7.2,8.2,r.y)*smoothstep(11.2,9.6,r.y)*smoothstep(5.5,3.,abs(r.x))*step(4.,r.z); float w=r.y*4.6+sin(r.x*.8)*.5+vn(vec3(r.x*.7,r.y,2.))*1.4; ln=fh*sin(w*2.);
    vec2 e=vec2(abs(r.x)-4.5,r.y-3.4); float cr=smoothstep(.2,.5,e.x)*smoothstep(2.2,.9,length(e))*step(3.,r.z); ln+=cr*.8*sin(atan(e.y,e.x)*11.); N=normalize(N+vec3(0.,ln*.22*uAge,0.)); }
  float edge; float br=brow(r,edge)*uBrowD; float lip=vM.x, lid=vM.y;
  vec3 alb=uTone; float cheek=exp(-pow(length((vec3(abs(r.x),r.y,0.)-vec3(4.6,.2,0.))/vec3(2.4,2.,1.)),2.))+exp(-pow(length((r-vec3(0.,.6,12.6))/vec3(1.1,1.,2.)),2.))*.6; alb*=mix(vec3(1.),vec3(1.08,.86,.82),cheek*uFlush);
  float sock=exp(-pow(length((vec2(abs(r.x),r.y)-vec2(3.1,3.55))/vec2(2.3,1.35)),4.)); alb*=1.-.22*sock;
  float ml=-3.36-.012*r.x*r.x; alb=mix(alb,uLip*mix(1.,1.22,smoothstep(ml-.1,ml+.25,r.y)),lip*.9); alb*=1.-.22*exp(-pow((r.y-ml)/.08,2.))*smoothstep(2.9,2.2,abs(r.x))*step(9.5,r.z)*(1.-smoothstep(.1,.5,uOpen)); { float ax=abs(r.x), up=smoothstep(3.2,3.7,r.y); alb*=1.-lid*mix(.42,.95,up); alb*=1.-.30*exp(-pow((r.y-4.62-.10*sin((ax-1.7)*1.1))/.13,2.))*smoothstep(1.9,2.6,ax)*smoothstep(5.0,4.2,ax)*step(4.,r.z); } alb=mix(alb,uBrow,clamp(br,0.,.93)); alb*=1.-.35*uFreck*smoothstep(.55,.75,vn(r*3.7))*smoothstep(4.5,1.,abs(r.y-1.));
  { float ax=abs(r.x), fr=smoothstep(2.,6.,r.z); float con=.34*smoothstep(6.6,10.2,r.y+ax*ax*.045)+.12*exp(-pow((r.y-(-3.6+ax*.62))/1.3,2.))*smoothstep(2.9,4.9,ax)+.18*smoothstep(-5.2,-7.6,r.y+.3*ax)*smoothstep(1.4,3.6,ax)+.07*exp(-pow((ax-1.05)/.34,2.))*smoothstep(-.6,.6,r.y)*smoothstep(5.,3.6,r.y)*step(8.5,r.z);
    float hi=.10*exp(-pow(length(vec2((ax-4.4)/1.5,(r.y-1.5-.12*ax)/.75)),2.))+.04*exp(-pow(r.x/.42,2.))*smoothstep(.0,1.,r.y)*smoothstep(5.,3.8,r.y)+.09*exp(-pow(length(vec2(r.x/.9,(r.y+6.2)/.8)),2.)); alb*=1.-con*fr*(1.-lip); alb*=1.+hi*fr; }
  alb=mix(alb,vec3(.22,.05,.04)*.8,soc); 
  vec3 L=keyDir(vW); float nl=dot(N,L), sh=shade(vW,N0,uSoft), ao=clamp(vAo,0.,1.); ao=pow(ao,1.35); { float ns=exp(-pow(length((vec2(abs(r.x),r.y)-vec2(.95,-1.0))/vec2(.8,.6)),4.))*step(9.,r.z); ao=max(ao,.75*ns); sh=max(sh,.72*ns); float so=exp(-pow(length((vec2(abs(r.x),r.y)-vec2(2.4,4.5))/vec2(2.0,1.1)),4.))*step(6.,r.z); ao=max(ao,.60*so); sh=max(sh,.60*so); ao=max(ao,.62*lip); float nb=exp(-pow(length(vec2((abs(r.x)-.9)/1.1,(r.y-1.7)/2.9)),4.))*step(8.,r.z); sh=max(sh,.62*nb); ao=max(ao,.70*nb); } float ao2=ao*ao;
  vec3 wrap=vec3(.34,.17,.11); vec3 d=clamp((nl+wrap)/(1.+wrap),0.,1.); d*=d*.35+.65; vec3 s3=vec3(pow(sh,.78),sh,sh*sh*.3+sh*.7);
  vec3 key=uKeyCol*keyFall(vW)*uLight*flag(r); vec3 c=alb*key*d*s3*mix(ao,1.,.25);
  { float nb=exp(-pow(length(vec2((abs(r.x)-.9)/1.1,(r.y-1.2)/2.9)),4.))*step(8.,r.z); c+=alb*uKeyCol*uLight*nb*.16*smoothstep(.5,-.1,nl); }
  c+=alb*(uFill*(.6+.4*N.y)+uFill2*clamp(dot(N,uFillDir)*.6+.4,0.,1.))*ao2;
  // light that comes back through ears and nostrils
  c+=uKeyCol*vec3(.5,.10,.04)*pow(clamp(-nl,0.,1.),1.5)*smoothstep(7.2,8.6,abs(r.x))*.5*uLight;
  // oil and water
  vec3 Hh=normalize(L+V); float nh=max(dot(N,Hh),0.), nv=max(dot(N,V),.02); float oil=.55+.75*exp(-pow(length((r-vec3(0.,1.6,12.4))/vec3(1.3,2.4,3.)),2.))+.35*smoothstep(6.5,8.5,r.y)*smoothstep(5.,1.,abs(r.x)); oil=mix(oil,1.9,lip); oil*=1.-br*.8;
  float gl=mix(26.,60.,lip); float F=.035+.965*pow(1.-max(dot(V,Hh),0.),5.); float spec=(pow(nh,gl)*(gl+8.)/25.*.75+pow(nh,150.)*158./25.*.18*(1.+lip*2.))*F*oil;
  c+=key*spec*sh*smoothstep(-.02,.25,nl)*ao*1.15*(1.-soc*.5);
  // cool rim from behind
  float rim=pow(1.-nv,2.6)*(smoothstep(-.1,.65,dot(N,uRimDir))+uRimB*smoothstep(-.1,.65,dot(N,vec3(-uRimDir.x,uRimDir.yz)))); rim*=max(smoothstep(4.8,6.6,abs(r.x)),smoothstep(-5.5,-8.,r.y))*mix(1.,.55,smoothstep(-3.,-7.,r.y)); c+=uRimCol*rim*ao2*(.25+.75*alb/max(uTone,vec3(.05)))*uLight;
  { float ns=exp(-pow(length((vec2(abs(r.x),r.y)-vec2(.8,-.95))/vec2(.85,.55)),2.))*step(8.5,r.z)*(1.-soc); c=max(c,ns*uTone*vec3(.27,.17,.135)*uLight); float sm=max(lip,soc*step(9.3,r.z)*smoothstep(2.1,1.5,abs(r.x))*.8)*(1.-smoothstep(.04,.35,uOpen)); c=max(c,sm*uLip*vec3(.20,.17,.17)*uLight); }
  { float hl=hairline(r)*uScalp*step(0.,r.z); c=mix(c,c*vec3(.13,.105,.09),hl); }
  c*=1.-.93*soc*smoothstep(10.6,8.2,r.z)*smoothstep(0.,.12,uOpen); 
  // neck sinks into the dark; the scalp is under the hair
  float body=smoothstep(-17.,-6.,r.y+max(0.,-r.z)*.2); c*=body*(.45+.55*smoothstep(-15.,-6.,r.y+max(0.,r.z-4.)*.6)); 
  c=mix(c,c*.12,uScalp*smoothstep(-.2,.9,(r.y-11.2-1.1*vn(vec3(r.x*1.3,1.,r.z*1.3)))*.7+smoothstep(6.6,8.,abs(r.x))*2.*smoothstep(4.,8.,r.y)+smoothstep(4.,1.,r.z)*3.*smoothstep(-6.,1.,r.y)));
  c*=1.-.88*smoothstep(7.15,7.7,abs(r.x))*smoothstep(-2.4,-1.4,r.y)*smoothstep(5.2,4.2,r.z);   // the ears are in the shade of the hair
  c=max(c,vec3(0.)); vec2 fc=gl_FragCoord.xy/uRes, cell=floor(fc*uCells); vec3 o=emerge(c,N0,fc);
  // below the collar the skin crumbles, a character at a time, into the writing
  float y=r.y+max(0.,-r.z)*.3+max(0.,r.z)*.12, hold=smoothstep(-16.5,-8.5,y); float th=.08+.62*h21(cell*1.7+3.)+.3*fbm(vec3(cell*vec2(.09,.2),uTime*.12)); float kp=smoothstep(th-.10,th+.10,hold*1.12);
  o=mix(uInk*field(fc,N0.xy*vec2(6.,-3.))*uField*mix(1.,2.5,hold),o,kp); gl_FragColor=vec4(o,1.); }`;
// Teeth, gums and tongue. tag 0 = tooth, 1 = gum, 2 = tongue
export const mouthV = `attribute float tag; varying vec3 vR, vN, vW; varying float vT; uniform mat4 uUnpose; uniform float uTongueOut, uTongueUp;
void main(){ vec3 p=position; vR=p; vT=tag; if(tag>1.5){ float s=smoothstep(4.5,9.4,p.z); p+=vec3(0.,.55*uTongueUp*s*s+uTongueOut*s*.25,uTongueOut*s*2.4); p.y+=uTongueUp*s*s*.55; p.x*=1.-.18*uTongueOut*s; }
  vN=normalize(mat3(modelMatrix)*normal); vec4 w=modelMatrix*vec4(p,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`;
export const mouthF = `precision highp float; varying vec3 vR, vN, vW; varying float vT; ${NOISE} ${FIELD} ${LIGHT} ${REVEAL} uniform float uOpen, uTongueOut;
void main(){ vec3 N=normalize(vN), V=normalize(cameraPosition-vW), L=keyDir(vW); if(dot(N,V)<0.) N=-N; float sh=shade(vW,N,.004); vec3 alb=vT<.5?vec3(.74,.69,.60):vT<1.5?vec3(.42,.13,.12):vec3(.46,.16,.15);
  float deep=vT>1.5?smoothstep(6.5,10.2,vR.z):smoothstep(8.2,10.6,vR.z); float in_=mix(deep*deep,1.,.04); float nl=clamp((dot(N,L)+.25)/1.25,0.,1.);
  vec3 c=alb*(uKeyCol*keyFall(vW)*uLight*(nl*sh*.9+.10)+uFill*2.)*in_*smoothstep(.06,.55,uOpen); vec3 H=normalize(L+V); c+=uKeyCol*uLight*pow(max(dot(N,H),0.),60.)*.5*sh*deep*smoothstep(.15,.6,uOpen); gl_FragColor=vec4(emerge(c,N,gl_FragCoord.xy/uRes),1.); }`;
export const lashV = `attribute vec3 rest; attribute vec2 luv; varying vec2 vU; varying float vLow; ${BEND} void main(){ vU=luv; vLow=step(rest.y,3.25); gl_Position=projectionMatrix*viewMatrix*modelMatrix*vec4(bend(position,rest),1.); }`;
export const lashF = `precision highp float; varying vec2 vU; varying float vLow; ${NOISE} ${FIELD} uniform vec2 uRes; ${REVEAL} uniform vec3 uBrow; uniform float uLash;
void main(){ float k=vU.x*46.; float t=1.-vU.y; if(vLow>.5) discard; float c=abs(fract(k+t*.8*(vU.x-.5)*6.)-.5)*2.; if(c>1.05-t*.95*(1.4-uLash*.5)) discard; gl_FragColor=vec4(emerge(uBrow*.03,vec3(0.,0.,1.),gl_FragCoord.xy/uRes),1.); }`;
// Eye. Local +Z is the line of sight. uLid holds the lid margins in head space so that the lids can shade and wet the ball.
export const eyeV = `varying vec3 vL, vW, vN, vH; uniform mat4 uHeadInv; void main(){ vL=position; vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; vH=(uHeadInv*w).xyz; vN=normalize(mat3(modelMatrix)*normal); gl_Position=projectionMatrix*viewMatrix*w; }`;
export const eyeF = `precision highp float; varying vec3 vL, vW, vN, vH; ${NOISE} ${FIELD} ${LIGHT} ${REVEAL}
uniform vec3 uIris, uCatch; uniform vec4 uLidU, uLidL; uniform float uPupil, uWet, uCatchA;
void main(){ vec3 N=normalize(vN), V=normalize(cameraPosition-vW), L=keyDir(vW);
  float x=clamp((vH.x-uLidU.x)/(uLidU.y-uLidU.x),0.,1.); float arch=pow(4.*x*(1.-x),.62); float yU=mix(uLidU.z,uLidU.w,arch), yL=mix(uLidL.z,uLidL.w,arch); float dU=yU-vH.y, dL=vH.y-yL;
  float rr=length(vL.xy); float R=.605; float sh=shade(vW,N,.005);
  // sclera
  float nl=clamp((dot(N,L)+.35)/1.35,0.,1.); vec3 scl=mix(vec3(.64,.62,.60),vec3(.52,.36,.32),smoothstep(.85,1.45,rr)*.6);
  // iris: seen through the cornea, so it lights up on the side away from the lamp
  vec2 q=vL.xy/R; float a=atan(q.y,q.x), rad=length(q); float fib=vn(vec3(cos(a)*9.,sin(a)*9.,rad*2.2))*.6+vn(vec3(cos(a)*23.,sin(a)*23.,rad*3.))*.4;
  float pu=uPupil; float caust=clamp(.55-dot(q,normalize(L.xy+1e-4))*.75,0.,1.6); vec3 ir=uIris*(.4+.8*fib)*(.30+1.5*caust*caust); ir=mix(ir,ir*vec3(1.25,.95,.65),smoothstep(pu+.28,pu,rad)*.6); ir*=1.-.95*smoothstep(.66,.93,rad); ir*=smoothstep(pu-.02,pu+.09,rad); 
  float edge=smoothstep(1.06,.93,rad); scl*=1.-.35*smoothstep(1.3,1.02,rad); vec3 alb=mix(scl,ir,edge);
  float occ=smoothstep(-.08,.34,dU)*.8+.2; occ*=smoothstep(-.10,.22,dL)*.35+.65; float side=smoothstep(0.,.16,x)*smoothstep(1.,.86,x)*.6+.4; occ*=side;
  vec3 key=uKeyCol*keyFall(vW)*uLight; vec3 c=alb*(key*mix(nl,.75,edge*.6)*mix(sh,1.,.42)+uFill*2.2+uFill2)*occ;
  // the wet line on the lower lid, and the window in the eye, which never goes out while the eye is open
  c+=key*uWet*.35*exp(-pow((dL-.035)/.035,2.))*side*mix(.3,1.,clamp(dot(N,L)+.4,0.,1.));
  vec2 g=(vH.xy-uCatch.xy); float ct=smoothstep(.17,.09,max(abs(g.x)*1.15,abs(g.y)*.95)); float ct2=smoothstep(.16,.03,length(vH.xy-uCatch.xy-vec2(.36,-.42)))*.10; c+=(vec3(1.,.95,.88)*ct*3.4+vec3(.6,.75,1.)*ct2)*uCatchA*max(uLight,.35)*smoothstep(-.02,.05,dU);
  gl_FragColor=vec4(emerge(c,N,gl_FragCoord.xy/uRes),1.); }`;
export const fieldF = `precision highp float; ${NOISE} ${FIELD} uniform vec2 uRes; uniform vec3 uInk; void main(){ gl_FragColor=vec4(uInk*field(gl_FragCoord.xy/uRes,vec2(0.))*uField,1.); }`;
