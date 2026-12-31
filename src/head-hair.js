// Her hair. dev/head-build/hair.py bakes some two hundred and seventy locks: a line, an outward direction, width, thickness, tone and number of strands each. The strands are grown here: gathered at the root, fuller, then drawn out to a point.
import * as THREE from 'three'; import { NOISE, FIELD, REVEAL, LIGHT } from './head-glsl.js';
const strandV = `attribute vec3 tan, nrm; attribute vec4 info; varying vec3 vT, vN, vW, vR; varying vec4 vI; uniform float uTime; uniform mat4 uUnpose, uLag; uniform vec3 uFit;
void main(){ vR=position; vI=info; float s=info.y; vec3 p=position; p=mix(p,(p-vec3(0.,4.6,.6))*uFit+vec3(0.,4.6,.6),smoothstep(-6.,4.,p.y)); float loose=smoothstep(3.,-12.,p.y);
  p.xz+=vec2(sin(uTime*.31+p.y*.22+info.w*2.),cos(uTime*.27+p.y*.2+info.w*3.))*.10*loose; vec3 lg=(uLag*vec4(p,1.)).xyz, un=(uUnpose*vec4(p,1.)).xyz; p=mix(p,lg,loose*.8); p=mix(p,un,smoothstep(-4.,-13.,position.y));
  vec4 w=modelMatrix*vec4(p,1.); vT=normalize(mat3(modelMatrix)*tan); vN=normalize(mat3(modelMatrix)*nrm); vec3 V=normalize(cameraPosition-w.xyz), side=normalize(cross(vT,V)); w.xyz+=side*info.x*info.z; vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`;
const strandF = `precision highp float; varying vec3 vT, vN, vW, vR; varying vec4 vI; ${NOISE} ${FIELD} ${LIGHT} ${REVEAL} uniform vec3 uHair;
void main(){ vec3 T=normalize(vT), N=normalize(vN), V=normalize(cameraPosition-vW), L=keyDir(vW), H=normalize(L+V); float s=vI.y, tn=vI.w; 
  float tl=dot(T,L), th=dot(T,H), wrap=clamp((dot(N,L)+.60)/1.60,0.,1.); float d=sqrt(max(0.,1.-tl*tl))*wrap; float sh=.16*(tn-.5); float sp1=pow(max(0.,1.-pow(th+.10-sh,2.)),190.), sp2=pow(max(0.,1.-pow(th-.14-sh*1.6,2.)),34.);
  // the hair shades itself: what lies further back, and behind the neck, is in the dark
  float deep=smoothstep(-7.,4.5,vR.z)*1.; deep=(.08+.92*deep)*mix(.35,1.,smoothstep(0.,.10,s));
  vec3 key=uKeyCol*keyFall(vW)*uLight*mix(1.,.55,smoothstep(-2.,-14.,vR.y)); float tq=tn*tn; vec3 hc=uHair*(.07+1.6*tq); vec3 c=hc*key*d*1.3; c+=key*(sp1*.10+sp2*uHair*2.6)*wrap*wrap*(.10+1.5*tq); c+=hc*(uFill+uFill2)*3.2;
  float nv=1.-abs(dot(N,V)); vec3 Rm=vec3(-uRimDir.x,uRimDir.yz); float rim=pow(nv,1.7)*(smoothstep(-.1,.75,dot(N,uRimDir))+uRimB*smoothstep(-.1,.75,dot(N,Rm))); c+=uRimCol*rim*(.05+.8*tq)*uLight*smoothstep(-19.,-7.,vR.y); c*=deep;
  float y=vR.y, hold=smoothstep(-19.,-8.,y); vec2 fc=gl_FragCoord.xy/uRes, cell=floor(fc*uCells); float t2=.08+.62*h21(cell*1.7+3.)+.3*fbm(vec3(cell*vec2(.09,.2),uTime*.12)); if(smoothstep(t2-.10,t2+.10,hold*1.12)<.5) discard;
  gR=vR; gl_FragColor=vec4(emerge(c*(.3+.7*hold),N,fc),1.); }`;
export function makeHair(D, mat, U) {
  const { ns, seg, p, n, tone } = D.hair, uH = { uLag: { value: new THREE.Matrix4() }, uHair: { value: new THREE.Color(0.06, 0.044, 0.036) }, uFit: { value: new THREE.Vector3(1, 1, 1) } };
  let a = 4117; const rnd = () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }, sst = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
  let M = 0; for (let i = 0; i < ns; i++) M += tone[i * 4 + 3];
  const V = M * seg * 2, pos = new Float32Array(V * 3), tan = new Int8Array(V * 3), nrm = new Int8Array(V * 3), info = new Float32Array(V * 4), idx = new Uint32Array(M * (seg - 1) * 6), S = new Float32Array(seg * 3), Q = new Float32Array(seg * 3); let q = 0, w = 0;
  for (let i = 0; i < ns; i++) { const T0 = tone[i * 4] / 255, wd = tone[i * 4 + 1] / 150, th = tone[i * 4 + 2] / 250, cnt = tone[i * 4 + 3], loose = cnt < 4, tw = (rnd() - .5) * 2.4;
    for (let k = 0; k < cnt; k++) { const an = rnd() * 6.283, rr = Math.sqrt(rnd()), end = loose ? 1 : .70 + .30 * Math.sqrt(rnd()), t0 = Math.min(1, Math.max(0, T0 + (rnd() - .5) * .22)), sw = loose ? .022 + .014 * rnd() : .034 + .050 * rnd(), wob = rnd() * 6.283;
      for (let s = 0; s < seg; s++) { const f = s / (seg - 1) * end * (seg - 1), j = Math.min(seg - 2, Math.floor(f)), g = f - j, o = (i * seg + j) * 3, L = (c, A) => A[o + c] + (A[o + 3 + c] - A[o + c]) * g, t = f / (seg - 1), nx = L(0, n) / 127, ny = L(1, n) / 127, nz = L(2, n) / 127; let tx = p[o + 3] - p[o], ty = p[o + 4] - p[o + 1], tz = p[o + 5] - p[o + 2]; const l = Math.hypot(tx, ty, tz) || 1; tx /= l; ty /= l; tz /= l;
        const bx = ny * tz - nz * ty, by = nz * tx - nx * tz, bz = nx * ty - ny * tx, ang = an + tw * t, prof = loose ? .3 + 1.2 * t : (.42 + .58 * sst(0, .22, t)) * (1 - .90 * sst(.52, 1, t)), ca = Math.cos(ang) * rr, sa = Math.sin(ang) * rr, u = (ca + .10 * Math.sin(t * 9 + wob)) * prof * wd, v = sa * prof * th;
        S[s * 3] = L(0, p) + bx * u + nx * v; S[s * 3 + 1] = L(1, p) + by * u + ny * v; S[s * 3 + 2] = L(2, p) + bz * u + nz * v; const e = loose ? 0 : ca * .95, c = .75 + sa * .35, ql = 127 / Math.hypot(nx * c + bx * e, ny * c + by * e, nz * c + bz * e); Q[s * 3] = (nx * c + bx * e) * ql; Q[s * 3 + 1] = (ny * c + by * e) * ql; Q[s * 3 + 2] = (nz * c + bz * e) * ql; }
      const deep = loose ? 1 : .55 + .45 * Math.min(1, .5 + Math.sin(an) * rr);           // strands inside a lock are in its shade
      for (let s = 0; s < seg; s++) { const e = Math.min(seg - 1, s + 1) * 3, b = Math.max(0, s - 1) * 3, l = 127 / (Math.hypot(S[e] - S[b], S[e + 1] - S[b + 1], S[e + 2] - S[b + 2]) || 1), t = s / (seg - 1);
        for (const sd of [-1, 1]) { for (let c = 0; c < 3; c++) { pos[q * 3 + c] = S[s * 3 + c]; tan[q * 3 + c] = (S[e + c] - S[b + c]) * l; nrm[q * 3 + c] = Q[s * 3 + c]; } info[q * 4] = sd; info[q * 4 + 1] = t; info[q * 4 + 2] = sw * (.5 + .5 * Math.min(1, t * 6)) * (1 - .8 * Math.max(0, t - .6) / .4); info[q * 4 + 3] = t0 * deep;
          if (sd < 0 && s < seg - 1) { idx[w++] = q; idx[w++] = q + 1; idx[w++] = q + 2; idx[w++] = q + 1; idx[w++] = q + 3; idx[w++] = q + 2; } q++; } } } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)).setAttribute('tan', new THREE.BufferAttribute(tan, 3, true)).setAttribute('nrm', new THREE.BufferAttribute(nrm, 3, true)).setAttribute('info', new THREE.BufferAttribute(info, 4)).setIndex(new THREE.BufferAttribute(idx, 1));
  const strands = new THREE.Mesh(g, mat(strandV, strandF, uH, { side: THREE.DoubleSide })); strands.frustumCulled = false;
  // other people's heads are other sizes: the hair is stretched to fit the skull
  const P = D.pos, best = (f, ok) => { let b = 0, m = -1e9; for (let i = 0; i < D.nSkin; i++) if (ok(i * 3)) { const v = f(i * 3); if (v > m) { m = v; b = i * 3; } } return b; }, sideV = best((i) => P[i], (i) => P[i + 1] > 5.5 && P[i + 1] < 9), topV = best((i) => P[i + 1], () => true), backV = best((i) => -P[i + 2], (i) => P[i + 1] > 3); let ref = null;
  const size = (b) => [b[sideV], b[topV + 1] - 4.6, .6 - b[backV + 2]];
  return { strands, uniforms: uH, fitTo(base, own) { ref ||= size(own); const s = size(base); uH.uFit.value.set(s[0] / ref[0], s[1] / ref[1], s[2] / ref[2]); }, dispose() { g.dispose(); } };
}
