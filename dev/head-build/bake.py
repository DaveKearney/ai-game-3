# Packs the ICT face model into one small file: quantised rest mesh, sparse mirrored expression deltas (xyz + ambient occlusion), operator identities.
import numpy as np, json, sys, zlib, struct, os
from scipy.spatial import cKDTree
from scipy.sparse import coo_matrix, diags
import embreex.rtcore_scene as rtcs
from embreex.mesh_construction import TriangleMesh
src, idj, out = sys.argv[1:4]; fast = '--fast' in sys.argv
Z = np.load(src); n = Z['neutral'].astype(np.float64); tri = Z['tri']; e = Z['e'].astype(np.float64); ek = list(Z['ek']); I = Z['i'].astype(np.float64)
LM = [1225,1888,1052,367,1719,1722,2199,1447,966,3661,4390,3927,3924,2608,3272,4088,3443,268,493,1914,2044,1401,3615,4240,4114,2734,2509,978,4527,4942,4857,1140,2075,1147,4269,3360,1507,1542,1537,1528,1518,1511,3742,3751,3756,3721,3725,3732,5708,5695,2081,0,4275,6200,6213,6346,6461,5518,5957,5841,5702,5711,5533,6216,6207,6470,5517,5966]
# ---- vertices kept
keep = np.zeros(len(n), bool); keep[:11248] = True
sock = np.arange(11248, 13294); keep[sock[n[sock, 2] > 4.2]] = True
for a in (25351, 25465, 25693, 26035, 26149, 26377): keep[a:a+114] = True     # two upper and one lower lash layer per eye
S = np.where(keep)[0]; inv = -np.ones(len(n), int); inv[S] = np.arange(len(S)); nSkin = 11248; nSoft = int((S < 13294).sum())
t = tri[keep[tri].all(1)]; t = inv[t]; ts = t[t[:, 0] < nSoft]; ts = ts[~((n[S][ts][:, :, 2].max(1) < -5.5) & (n[S][ts][:, :, 1].min(1) > -4))]; ts = ts[~((ts.min(1) >= 11248) & (n[S][ts][:, :, 2].max(1) < 6))]; tl = t[t[:, 0] >= nSoft]
P = n[S]
# mirror map
mi = np.zeros(len(S), int)
for a, b in [(0, 11248), (11248, nSoft), (nSoft, len(S))]:
    d, i = cKDTree(P[a:b]).query(P[a:b] * [-1, 1, 1]); mi[a:b] = i + a
    if a == nSoft:   # lash cards overlap: match layer by layer
        h = (b - a) // 2
        for l in range(3):
            A, B = a + l*114, a + h + l*114; mi[A:A+114] = B + cKDTree(P[B:B+114]).query(P[A:A+114]*[-1,1,1])[1]; mi[B:B+114] = A + cKDTree(P[A:A+114]).query(P[B:B+114]*[-1,1,1])[1]
# ---- rigid parts
j = e[ek.index('jawOpen')]; gum = np.arange(14062, 17039); low = np.linalg.norm(j[gum], axis=1) > .5
teethU = np.arange(17607, 18679); teethL = np.arange(19814, 20884)
gU = gum[(~low) & (n[gum, 2] > 5)]; gLall = gum[low]
d, _ = cKDTree(n[19247:21451]).query(n[gLall]); isG = d < .42; gL = gLall[isG]; tongue = gLall[~isG]
def part(ids, tag):
    m = np.zeros(len(n), bool); m[ids] = True; q = tri[m[tri].all(1)]; iv = -np.ones(len(n), int); iv[ids] = np.arange(len(ids)); return ids, iv[q], tag
def merge(ps):
    v, f, g, o = [], [], [], 0
    for ids, q, tag in ps: v.append(ids); f.append(q + o); g.append(np.full(len(ids), tag)); o += len(ids)
    return np.concatenate(v), np.concatenate(f), np.concatenate(g)
upV, upF, upG = merge([part(teethU, 0), part(gU, 1)]); loV, loF, loG = merge([part(teethL, 0), part(gL, 1)]); toV, toF, toG = merge([part(gLall, 2)])
# the tongue shares a sheet with the lower gum: keep the whole sheet, tag gum vertices
toG = np.where(isG, 1, 2); loV, loF, loG = merge([part(teethL, 0)]); loF = np.r_[loF, toF + len(loV)]; loG = np.r_[loG, toG]; loV = np.r_[loV, toV]
aff = lambda ids, dl: np.linalg.lstsq(np.c_[n[ids], np.ones(len(ids))], dl[ids], rcond=None)[0].T.ravel()  # 3x4 row major
# what can never be seen from the front is left out
upF = upF[n[upV][upF][:, :, 2].max(1) > 7.2]; loF = loF[(n[loV][loF][:, :, 2].max(1) > 6.6) & (n[loV][loF][:, :, 1].mean(1) > -5.35)]
allU = np.r_[np.arange(17039, 19247), gU]; allL = np.r_[np.arange(19247, 21451), gLall]
# ---- normals and AO
def normals(v, f):
    c = np.cross(v[f[:, 1]] - v[f[:, 0]], v[f[:, 2]] - v[f[:, 0]]); N = np.zeros_like(v)
    for k in range(3): np.add.at(N, f[:, k], c)
    return N / np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-9)
rays = 64 if fast else 220
u = (np.arange(rays) + .5) / rays; ph = np.arange(rays) * 2.399963; r = np.sqrt(u); D = np.c_[r*np.cos(ph), r*np.sin(ph), np.sqrt(1 - u)]
occT = tri[(tri[:, 0] < 24591)]
W = coo_matrix((np.ones(len(ts)*6), (np.r_[ts[:,0],ts[:,1],ts[:,2],ts[:,1],ts[:,2],ts[:,0]], np.r_[ts[:,1],ts[:,2],ts[:,0],ts[:,0],ts[:,1],ts[:,2]])), shape=(nSoft, nSoft)).tocsr(); W.data[:] = 1; W = diags(1/np.maximum(np.asarray(W.sum(1)).ravel(), 1)) @ W
def ao(dl):
    if '--noao' in sys.argv and dl.any(): return A0
    v = n + dl; N = normals(v, tri[tri[:, 0] < 14062])[S[:nSoft]]; p = v[S[:nSoft]]
    s = rtcs.EmbreeScene(); TriangleMesh(s, v[occT].astype(np.float32))
    a = np.where(np.abs(N[:, 2:3]) < .8, [[0, 0, 1.]], [[0, 1., 0]]); T = np.cross(a, N); T /= np.linalg.norm(T, axis=1, keepdims=True); B = np.cross(N, T)
    o = np.repeat(p + N*.012, rays, 0).astype(np.float32); d = (D[None, :, 0:1]*T[:, None] + D[None, :, 1:2]*B[:, None] + D[None, :, 2:3]*N[:, None]).reshape(-1, 3).astype(np.float32)
    h = s.run(o, d, query='DISTANCE').reshape(-1, rays); far = 9.; vis = np.clip(h / far, 0, 1)**.7; a = vis.mean(1)
    return .5*a + .5*(W @ a)
A0 = ao(np.zeros_like(n)); print('ao', A0.min().round(3), A0.mean().round(3), A0.max().round(3))
# ---- planes: heavily smoothed normals, so that light can find the big forms of the face before the features
Q = P[:nSoft].copy()
for _ in range(260): Q = .4*Q + .6*(W @ Q)
NS = normals(Q, ts); 
# ---- masks
def spline(pts, closed, m=12):
    pts = np.asarray(pts); k = len(pts); o = []
    for i in range(k if closed else k-1):
        g = lambda q: pts[q % k] if closed else pts[min(max(q, 0), k-1)]
        a, b, c, d = g(i-1), g(i), g(i+1), g(i+2)
        for s in np.arange(m)/m: o.append(.5*((2*b)+(-a+c)*s+(2*a-5*b+4*c-d)*s*s+(-a+3*b-3*c+d)*s**3))
    return np.array(o)
def sdf(poly, q):
    a, b = poly, np.roll(poly, -1, 0); best = np.full(len(q), 1e9); ins = np.zeros(len(q), bool)
    for s, w in zip(a, b):
        ab = w - s; tt = np.clip(((q - s) @ ab) / (ab @ ab + 1e-12), 0, 1); best = np.minimum(best, np.linalg.norm(q - s - tt[:, None]*ab, axis=1))
        c = (s[1] > q[:, 1]) != (w[1] > q[:, 1]); ins ^= c & (q[:, 0] < (w[0]-s[0])*(q[:, 1]-s[1])/(w[1]-s[1]+1e-12) + s[0])
    return np.where(ins, best, -best)
ss = lambda a, b, x: (lambda t: t*t*(3-2*t))(np.clip((x-a)/(b-a), 0, 1))
xy = P[:nSoft, :2]; z = P[:nSoft, 2]; soc = np.arange(nSoft) >= nSkin
lip = ss(-.10, .07, sdf(spline(n[[LM[i] for i in range(48, 60)]][:, :2], True), xy)) * ss(8.6, 9.6, z); lip[soc] = ss(8.6, 9.8, z[soc])
lidm = np.zeros(nSoft)
for R0 in (range(36, 42), range(42, 48)):
    ds = sdf(spline(n[[LM[i] for i in R0]][:, :2], True), xy); lidm = np.maximum(lidm, np.exp(-(ds/.11)**2) * (z > 7.8) * (~soc))
inner = np.where(soc, 1 - ss(9.2, 10.4, z), 0)
masks = np.stack([lip, lidm, inner])
# ---- identities
cfg = json.load(open(idj)); ops = [k for k in cfg if not k.startswith('_')]
tree = P
def warp(c):
    dl = np.zeros_like(n)
    for w in c.get('warp', []):   # {at:[x,y,z], r:cm, d:[dx,dy,dz], s:scale about the point, sym:1}
        for sg in ((1, -1) if w.get('sym') else (1,)):
            at = np.array(w['at'], float) * [sg, 1, 1]; dv = np.array(w.get('d', [0, 0, 0]), float) * [sg, 1, 1]; q = (n - at) / (np.array(w['r'], float) if isinstance(w['r'], list) else w['r']); g = np.exp(-(q**2).sum(1))[:, None]
            dl += g * (dv + (n - at) * np.array(w.get('s', 0), float))
    return dl
# folds: soft creases sculpted along a line on the face. Each is [depth cm, width cm, bulge cm above/outside, [x,y] ...]; both sides.
Nn = normals(n, tri[tri[:, 0] < 14062]); frontV = np.where((np.arange(len(n)) < 11248) & (n[:, 2] > 0) & (Nn[:len(n), 2] > -.2) if len(Nn) == len(n) else (np.arange(len(n)) < 11248) & (n[:, 2] > 0))[0]
F2 = cKDTree(n[frontV][:, :2])
def onface(p):
    p = np.asarray(p, float); d, i = F2.query(p, k=6); return np.c_[p, n[frontV][i][:, :, 2].max(1)]
def folds(c):
    dl = np.zeros_like(n); g = np.arange(9409)
    for f in c.get('folds', []):
        depth, width, bulge = f[:3]; ln = onface(spline(np.array(f[3:], float), False, 10))
        for sg in (1, -1):
            L = ln * [sg, 1, 1]; k = cKDTree(L).query(n[g])[1]; d3 = n[g] - L[k]; dist = np.linalg.norm(d3, axis=1); tt = np.linspace(0, 1, len(L))[k]; taper = np.clip(np.minimum(tt, 1 - tt) * 5 + .15, 0, 1)
            side = d3[:, 1] - d3[:, 0]*sg*-.6   # up and outwards carries the soft tissue
            a = -depth*np.exp(-(dist/width)**2) + bulge*np.exp(-((dist - width*1.7)/(width*1.5))**2) * (side > 0)
            dl[g] += (a*taper)[:, None] * Nn[g]
    return dl
def ident(c):
    w = np.zeros(len(I)); q = c.get('pca', []); w[:len(q)] = q; dl = np.tensordot(w, I, 1) + warp(c) + folds(c)
    if c.get('sym'): dl = .5*(dl + dl[MI]*[-1, 1, 1])
    return dl
# every vertex and its twin on the other side, part by part so that teeth do not pair with gums
MI = np.arange(len(n))
for a, b in [(0, 9409), (9409, 11248), (11248, 13294), (13294, 14062), (14062, 17039), (17039, 19247), (19247, 21451), (21451, 24591), (24591, 26719)]:
    q = n[a:b]; MI[a:b] = cKDTree(q).query(q * [-1, 1, 1])[1] + a
MI[S[nSoft:]] = S[mi[nSoft:]]
idD = [ident(cfg[k]) for k in ops]
eyeSets = [np.arange(21451, 22221), np.arange(23021, 23791)]; C0 = np.array([[3.108, 3.604, 7.93], [-3.108, 3.604, 7.93]]); R0 = 1.53
def eyefit(dl):
    o = []
    for q, c in zip(eyeSets, C0):
        a = n[q] - c; X = np.linalg.lstsq(np.c_[a, np.ones(len(a))], dl[q], rcond=None)[0]; o += [*X[3], np.trace(X[:3]) / 3]
    return o
# ---- packing: int16 arrays are delta coded, zigzagged and split into byte planes, then the lot is deflated
chunks, head = [], {}; off = 0
def put(name, a, kind):
    global off
    a = np.asarray(a)
    if kind == 'd16':
        q = a.astype(np.int64); c = 1 if q.ndim == 1 else q.shape[1]; q = q.reshape(-1, c).T; dd = np.diff(q, axis=1, prepend=0).ravel(); zz = np.where(dd >= 0, dd*2, -dd*2-1); assert zz.max() < 65536, (name, zz.max()); zz = zz.astype(np.uint16); b = (zz & 255).astype(np.uint8).tobytes() + (zz >> 8).astype(np.uint8).tobytes(); head[name] = ['d16', off, a.size, c]
    elif kind == 'f32': b = a.astype('<f4').tobytes(); head[name] = ['f32', off, a.size, 1]
    else: b = a.astype(np.uint8 if kind == 'u8' else np.int8).tobytes(); head[name] = [kind, off, a.size, 1]
    chunks.append(b); off += len(b); return zlib.compress(b, 9).__len__()
STEP = .0015; sz = {}
sz['pos'] = put('pos', np.round(P / STEP), 'd16'); sz['tri'] = put('tri', ts, 'd16'); sz['lash'] = put('lash', tl, 'd16'); sz['mir'] = put('mir', mi, 'd16')
luv = Z['uv'][S[nSoft:]].copy()
for l in range(6): q = luv[l*114:l*114+114]; q -= q.min(0); q /= q.max(0)
put('lashUV', np.round(luv*255), 'u8'); put('ao', np.round(A0*255), 'u8'); put('ns', np.round(NS*127), 'i8'); put('masks', np.round(masks*255), 'u8')
put('upPos', np.round(n[upV] / STEP), 'd16'); put('upTri', upF, 'd16'); put('upTag', upG, 'u8'); put('loPos', np.round(n[loV] / STEP), 'd16'); put('loTri', loF, 'd16'); put('loTag', loG, 'u8')
names, tot = [], 0; EST = .002; cf = src + '.ao.npz'; cache = dict(np.load(cf)) if os.path.exists(cf) and not fast else {}; fresh = {}
for i, k in enumerate(ek):
    if k.endswith('_R') or k == 'jawRight' or k == 'mouthRight': continue
    dl = e[i]; q = np.round(dl[S] / EST).astype(int); da = np.zeros(len(S)); dd = cache[k] if k in cache else np.clip(ao(dl) - A0, -1, 1); fresh[k] = dd
    qa = np.zeros(len(S), int); qa[:nSoft] = np.round(dd * 127); qa[np.abs(qa) < 3] = 0
    m = (np.abs(q).max(1) >= 2) | (np.abs(qa) > 0); ids = np.where(m)[0]; nm = k[:-2] if k.endswith('_L') else k
    s = put('x:'+nm, ids, 'd16') + put('d:'+nm, q[ids], 'd16') + put('a:'+nm, qa[ids], 'i8'); tot += s; names.append([nm, 1 if k.endswith('_L') else 0]); 
if not cache and not fast: np.savez(cf, **fresh)
put('jaw', np.stack([aff(allL, e[ek.index(k)]) for k in ('jawOpen', 'jawForward', 'jawLeft')]), 'f32')
sz['expr'] = tot; sz['id'] = 0
for k, dl in zip(ops, idD):
    sz['id'] += put('i:'+k, np.round(dl[S] / EST), 'd16'); da = np.zeros(len(S)); da[:nSoft] = np.clip(ao(dl) - A0, -1, 1); put('o:'+k, np.round(da*127), 'i8')
put('idAff', np.stack([np.r_[aff(allU, d), aff(allL, d), eyefit(d)] for d in idD]), 'f32')
ns = {}; exec(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'hair.py')).read(), ns); hr = ns['make'](n + idD[ops.index('epoch')], tri, np.random.default_rng(4117))
sz['hair'] = put('hP', np.round(hr['p'].reshape(-1, 3) / .004), 'd16'); put('hN', np.round(hr['n'].reshape(-1, 3)*127), 'i8'); put('hT', hr['tone'], 'u8')
meta = dict(hair=[hr['NS'], hr['SEG'], .004], step=STEP, estep=EST, nSkin=nSkin, nSoft=nSoft, n=len(S), shapes=names, ops=ops, eye=[*C0[0], R0], params={k: cfg[k].get('look', {}) for k in ops}, arr=head)
mj = json.dumps(meta, separators=(',', ':')).encode(); raw = struct.pack('<I', len(mj)) + mj + b''.join(chunks); z9 = zlib.compress(raw, 9); open(out, 'wb').write(z9)
print(sz, 'raw', len(raw), 'packed', len(z9), 'verts', len(S), 'tris', len(ts), len(tl), len(upF), len(loF))
