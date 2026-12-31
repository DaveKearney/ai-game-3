// GLSL for the ASCII renderer. (ASCII agent) All cell buffers have row 0 at the TOP of the picture.
export const VERT = `in vec3 position; void main(){ gl_Position = vec4(position.xy, 0., 1.); }`;
const HEAD = `precision highp float; precision highp int; precision highp sampler2D; layout(location=0) out vec4 o;
#define F(s,p) texelFetch(s, p, 0)
float sq(float x){ return x*x; }
float mx(vec3 c){ return max(c.r, max(c.g, c.b)); }
float Y(vec3 c){ return dot(c, vec3(.2126,.7152,.0722)); }
float V(vec3 c){ return mix(Y(c), mx(c), .22); }                 // luminance, a little kinder to pure reds and blues
float hash(vec2 p){ vec3 q = fract(vec3(p.xyx)*.1031); q += dot(q, q.yzx+33.33); return fract((q.x+q.y)*q.z); }
// Every read of a scene buffer goes through here: NaN, infinity and negatives become 0 and fireflies are capped, so one bad pixel stays one bad pixel.
// The test looks at the bits because isnan() may be optimised away by fast-math shader compilers.
vec3 safe(vec3 c){ uvec3 e = floatBitsToUint(c) & 0x7f800000u; return vec3(e.x==0x7f800000u ? 0. : clamp(c.x, 0., 200.), e.y==0x7f800000u ? 0. : clamp(c.y, 0., 200.), e.z==0x7f800000u ? 0. : clamp(c.z, 0., 200.)); }
float vn(vec2 p){ vec2 i = floor(p), f = p-i; f = f*f*(3.-2.*f); return mix(mix(hash(i),hash(i+vec2(1,0)),f.x), mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x), f.y); }
`;
// AgX (Troy Sobotka; polynomial fit by Benjamin Wrensch) with a slightly punchy look. Scene-linear in, display-linear out. The same curve serves the characters and the real picture.
const TONE = `uniform float exposure;
vec3 tone(vec3 c){
  c = c*exposure*1.55;
  c = mat3(.6274,.0691,.0164, .3293,.9195,.0880, .0433,.0113,.8956)*c;
  c = mat3(.856627153315983,.137318972929847,.11189821299995, .0951212405381588,.761241990602591,.0767994186031903, .0482516061458583,.101439036467562,.811302368396859)*c;
  c = clamp((log2(max(c, vec3(1e-10)))+12.47393)/16.500001, 0., 1.);
  vec3 a = c*c, b = a*a; c = 15.5*b*a - 40.14*b*c + 31.96*b - 6.868*a*c + .4298*a + .1191*c - .00232;
  c = pow(max(c, 0.), vec3(1.25)); float l = dot(c, vec3(.2627,.6780,.0593)); c = max(l + (c-l)*1.30, 0.);
  c = mat3(1.1271005818144368,-.1413297634984383,-.14132976349843826, -.11060664309660323,1.157823702216272,-.11060664309660294, -.016493938717834573,-.016493938717834257,1.2519364065950405)*c;
  c = pow(max(c, 0.), vec3(2.2));
  return clamp(mat3(1.6605,-.1246,-.0182, -.5876,1.1329,-.1006, -.0728,-.0083,1.1187)*c, 0., 1.);
}
`;
const LOCAL = `uniform sampler2D avg, blurT; uniform float contrast;
float lift(float T, float B){ return clamp(T + contrast*(T-B), T*.5, T*1.3+.05); }
`;
// Full-size render -> scene buffer (only while the characters are giving way to the real picture)
export const CROP = HEAD + `uniform sampler2D full; uniform vec2 px, res; uniform float off; void main(){ vec2 p = gl_FragCoord.xy*px; p.y += off; vec2 d = px*.25; o = vec4(0.);
  for(int i=0;i<4;i++) o += vec4(safe(texture(full, (p + d*vec2(float(i&1)*2.-1., float(i>>1)*2.-1.))/res).rgb), 1.)*.25; }`;
// Scene buffer -> tone-mapped sub-cells. rgb display-linear, a = perceptual brightness
export const SUB = HEAD + TONE + `uniform sampler2D src; uniform ivec2 used; uniform int k; uniform float gamma;   // k texels each way per sub-cell, cleaned one by one before they are averaged
void main(){ ivec2 q = ivec2(gl_FragCoord.xy)*k; vec3 c = vec3(0.); for(int j=0;j<k;j++) for(int i=0;i<k;i++) c += safe(F(src, ivec2(q.x+i, used.y-1-q.y-j)).rgb); c = tone(c/float(k*k)); o = vec4(c, pow(V(c), gamma)); }`;
// Sub-cells -> one average per cell. a = perceptual brightness of the average
export const AVG = HEAD + `uniform sampler2D sub; uniform vec2 subCap; uniform float gamma;
void main(){ vec2 b = floor(gl_FragCoord.xy)*vec2(4.,8.); vec3 c = vec3(0.); for(int j=0;j<4;j++) for(int i=0;i<2;i++) c += texture(sub, (b+vec2(float(i)*2.+1., float(j)*2.+1.))/subCap).rgb; c /= 8.; o = vec4(c, pow(V(c), gamma)); }`;
export const BLUR = HEAD + `uniform sampler2D tex; uniform ivec2 dir, lim; uniform int ch; void main(){ ivec2 p = ivec2(gl_FragCoord.xy); float s = 0., w = 0.; int R = dir.x>0 ? 6 : 4; float k = dir.x>0 ? .06 : .17;
  for(int i=-R;i<=R;i++){ float g = exp(-float(i*i)*k); s += g*F(tex, clamp(p+dir*i, ivec2(0), lim))[ch]; w += g; } o = vec4(s/w); }`;
// Chooses one glyph per cell: tone (dithered with blue noise) + shape (correlation of 32 sub-cells) + calm preference on flat areas + loyalty to last frame's glyph.
export const pick = (N) => HEAD + LOCAL + `uniform sampler2D sub, shp, noise, prev; uniform float keep, covMax; uniform vec4 tune;   // tune: dither, jitter, calm, shape
void main(){
  ivec2 c = ivec2(gl_FragCoord.xy); float T = F(avg, c).a, Te = lift(T, F(blurT, c).r); vec4 s[8]; float m = 0.;
  for(int y=0;y<8;y++){ for(int x=0;x<4;x++) s[y][x] = F(sub, c*ivec2(4,8)+ivec2(x,y)).a; m += dot(s[y], vec4(.03125)); }
  float v = 0.; for(int y=0;y<8;y++){ s[y] = (s[y]-m)/(m+.02); v += dot(s[y], s[y]); } float sig = sqrt(v/32.), edge = smoothstep(.07,.42,sig); float inv = 1./max(sqrt(v), 1e-4);
  float bn = F(noise, c&63).r-.5; int was = int(F(prev, c).b*255.+.5); bool stay = keep>.5;
  float t0 = Te + bn*.02 + ((stay && was==0) ? -.004 : .004); if(t0 < .035){ o = vec4(0.); return; }
  float aim = Te + bn*tune.x*(.35+.65*smoothstep(.1,.45,Te))*(1.-edge), best = 1e9; int bi = 1; vec2 fc = vec2(c);
  for(int g=1; g<${N}; g++){
    vec4 M = F(shp, ivec2(g,8)); float d = (pow(M.y/covMax, .87)-aim)/.055, e = d*d*(1.-(d > 0. ? .88 : .6)*edge); if(e > best+1.) continue;
    if(edge > .01){ float r = 0.; for(int y=0;y<8;y++) r += dot(s[y], F(shp, ivec2(g,y))); e += edge*(tune.w*(1.-r*inv) - M.w); }
    e += (1.-edge)*(tune.z*(1.-M.z)) + tune.y*hash(fc+float(g)*vec2(7.13,3.71)); if(stay && g==was) e -= 1.2;
    if(e < best){ best = e; bi = g; } }
  vec4 M = F(shp, ivec2(bi,8)); o = vec4(M.x/255., M.y, float(bi)/255., 1.); }`;
// Colours the chosen glyph so that ink x coverage gives exactly the brightness the scene asks for; also text mode, ripple, glitch and phosphor afterglow.
export const INK = HEAD.replace('out vec4 o;', 'out vec4 o; layout(location=1) out vec4 em;') + LOCAL + `uniform sampler2D pick, before, page, cover; uniform vec3 ink, hi; uniform vec2 grid, cs, res, origin; uniform float mono, covMax, textMix, textFloor, glitch, time, decay;
void main(){
  vec2 c = floor(gl_FragCoord.xy); ivec2 ic = ivec2(c);
  if(glitch > 0.){ float band = floor(c.y/(1.+floor(hash(vec2(floor(c.y/7.), 3.))*3.))), k = floor(time*3.+hash(vec2(band,9.))*7.);
    if(hash(vec2(band,k)) < glitch*.16) ic.x = int(mod(c.x + floor((hash(vec2(k,band))-.5)*(6.+18.*glitch)+.5), grid.x)); }
  vec4 A = F(avg, ic), P = F(pick, ic); float T = lift(A.a, F(blurT, ic).r), cov = P.y; int id = int(P.x*255.+.5); float lit = 0.;
  float Yt = pow(T, 2.2), need = Yt*covMax/max(cov, 1e-3);
  if(textMix > 0.){
    vec2 a = (c+.5)*cs, og = origin*res; float far = length(max(og, res-og)), d = length(a-og)/far; float x = textMix*1.3 - d - .16*vn(c*vec2(.09,.16)) - .05*hash(c);
    if(textMix >= 1.) x = 1.; if(x > 0.){ int ch = int(F(page, ic).r*255.+.5); float live = step(textMix, .9999); lit = live*exp(-sq((x-.035)/.05));
      if(x < .05*hash(c+5.) && live > 0.) ch = 1+int(hash(c+floor(time*12.+hash(c)*9.)*1.7)*93.); id = 190+ch; cov = ch==0 ? 0. : .17; need = mix(textFloor, 1., pow(T, 2.1)) + lit*.35*T; T = max(T, textFloor); } }
  if(glitch > 0.){ float k = floor(time*1.7+hash(c)*13.), h = hash(c+k*3.1); if(h < glitch*.05 && cov > 0.) id = h < glitch*.008 ? 0 : 1+int(hash(c.yx+k)*93.); }
  float yh = V(hi); need = min(need, 1.3)*mix(1., yh, mono); vec3 pal = mix(ink, hi, smoothstep(.22, 1., T)), own = A.rgb/max(V(A.rgb), 1e-4); own = mix(vec3(1.), own, smoothstep(0., .004, V(A.rgb))*.88);
  vec3 h = mix(own, pal/max(V(pal), 1e-4), mono); h /= max(V(h), 1e-4); vec3 q = h*need, w = mix(vec3(1.), hi/max(yh, 1e-4), mono)*need; float m = mx(q), mw = mx(w); if(m > 1.) q = mix(q, w, clamp((m-1.)/max(m-min(mw, 1.), 1e-3), 0., 1.)); q = min(q, 1.);
  if(id==0 || cov==0.) q = vec3(0.);
  if(decay > 0.){ vec4 b = F(before, ivec2(c)); b.rgb = safe(b.rgb)*decay; if(Y(b.rgb) > Y(q)*1.02+.002){ q = b.rgb; id = int(b.a+.5); } }
  o = vec4(q, float(id)); em = vec4(q*max(cov, .1)*pow(T, 3.)*2.4 + h*yh*lit*(.006+.11*T), A.a); }`;
// Glow: a small pyramid, down then up
export const DOWN = HEAD + `uniform sampler2D tex; uniform vec2 size, use; uniform float r; vec3 S(vec2 u){ return safe(texture(tex, min(u, use)).rgb); }
void main(){ vec2 u = gl_FragCoord.xy/size*use, d = r*use/size, a = d*.9, b = d*.7; o = vec4(S(u)*.25 + (S(u+vec2(a.x,0.))+S(u-vec2(a.x,0.))+S(u+vec2(0.,a.y))+S(u-vec2(0.,a.y)))*.1075 + (S(u+b)+S(u-b)+S(u+vec2(b.x,-b.y))+S(u+vec2(-b.x,b.y)))*.08, 1.); }`;
export const UP = HEAD + `uniform sampler2D tex, add; uniform vec2 size; uniform float gain; void main(){ vec2 u = gl_FragCoord.xy/size, d = 2./size; vec3 s = vec3(0.);
  for(int j=-1;j<=1;j++) for(int i=-1;i<=1;i++) s += texture(tex, u+vec2(i,j)*d).rgb*float((2-abs(i))*(2-abs(j)))/16.; o = vec4(texture(add, u).rgb + s*gain, 1.); }`;
// The page: glyph masks x ink, glow, CRT, and the way out to the real picture. PLAIN = no characters at all.
export const out = HEAD + TONE + `uniform sampler2D full, glow; uniform vec2 res; uniform vec3 bg; uniform float fade, dpr, time, glowGain, lin;
#ifndef PLAIN
uniform sampler2D cells, atlas, field, sub, avg; uniform vec2 cs, as, atlasSize, subCap; uniform float crt, real, fine;
vec2 at(vec2 c, vec2 f, int id){ return (vec2(float(id%32), float(id/32))*(as+2.)+1.+clamp(f*as, vec2(.0), as))/atlasSize; }
#endif
vec3 enc(vec3 c){ c = clamp(c, 0., 1.); if(lin > .5) return c; return mix(c*12.92, 1.055*pow(c, vec3(1./2.4))-.055, step(.0031308, c)); }
vec3 photo(vec2 p){ return safe(F(full, ivec2(clamp(vec2(p.x, res.y-p.y), vec2(0.), res-1.))).rgb); }
void main(){
  vec2 p = vec2(gl_FragCoord.x, res.y-gl_FragCoord.y), n = p/res*2.-1.; float grain = hash(gl_FragCoord.xy+fract(time)*61.)-.5; vec3 k;
#ifdef PLAIN
  vec3 g = texture(glow, gl_FragCoord.xy/res).rgb; k = tone(photo(p)+g*glowGain); k *= 1.-.10*dot(n*n, vec2(.5)); k = enc(k) + grain*.011;
#else
  float edge = 1.; if(crt > 0.){ vec2 w = n*(1.+crt*.022*(n.yx*n.yx)); vec2 q = (1.-abs(w))*res*.5/dpr; edge = smoothstep(-.5, 1.5, min(q.x, q.y)); p = (w*.5+.5)*res; n = w; }
  vec2 g = p/cs, c = floor(g), f = g-c; vec4 cell = F(cells, ivec2(c)); int id = int(cell.a+.5); vec2 uv = at(c, f, id); float a = texture(atlas, uv).r; vec3 halo = texture(glow, p/res).rgb;
  if(crt > 0.){ float s = .55*dpr; float b = texture(atlas, at(c, f-vec2(s/cs.x,0.), id)).r + texture(atlas, at(c, f+vec2(s/cs.x,0.), id)).r; a = mix(a, a*.5+b*.36, crt*.8); }
  vec3 inkc = cell.rgb; if(fine > 0.){ float T = F(avg, ivec2(c)).a, S = texture(sub, g*vec2(4.,8.)/subCap).a; inkc *= mix(1., clamp(pow(S/max(T,.02), 2.), .25, 1.9), fine*smoothstep(.03,.1,T)); }
  k = bg + inkc*a + halo*glowGain;
  if(real > 0.){ vec4 A = F(avg, ivec2(c)); float th = clamp((.62*vn(c*vec2(.032,.056)+vec2(time*.05,0.))+.38*vn(c*vec2(.11,.19)-vec2(time*.07,3.))-.5)*1.5+.5, 0., 1.)*.56 + (1.-sqrt(A.a))*.28 + hash(c)*.16; th = 1./(1.+exp((.42-th)*13.));
    float q = clamp((real*1.3-th)/.3, 0., 1.), thr = 1.05-1.2*smoothstep(.12, .95, q), m = max(a, smoothstep(thr-.1, thr+.1, texture(field, uv).r));
    vec3 ph = tone(photo(p)); ph *= 1.-.10*dot(n*n, vec2(.5)); k = mix(mix(bg+halo*glowGain, ph, smoothstep(.3,1.,q)*.7), mix(inkc, ph, smoothstep(0.,.6,q)), m); k = mix(k, ph, smoothstep(.92,1.,q)); }
  if(crt > 0.){ float py = p.y/dpr, l = Y(k), s = .5+.5*cos(6.28318*py/3.); k *= 1.-crt*(.42-.25*l)*s; k *= 1.+crt*.035*sin(py*.011-time*.7); k += crt*bg*.6; k *= 1.-crt*.42*pow(dot(n*n, vec2(.5)), 1.5); k *= edge; k += crt*grain*.012*(l+.05); }
  k *= 1.-(1.-crt)*(1.-real)*.16*dot(n*n, vec2(.5)); k = enc(k) + grain*(1./255.);
#endif
  o = vec4(k*(1.-fade), 1.); }`;
export const DUMP = HEAD + `uniform sampler2D cells; void main(){ float id = F(cells, ivec2(gl_FragCoord.xy)).a; o = vec4(mod(id, 256.)/255., floor(id/256.)/255., 0., 1.); }`;
