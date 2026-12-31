import numpy as np, glob, os, sys, re
D, O = sys.argv[1], sys.argv[2]
def verts(p):
    with open(p,'rb') as f: b=f.read()
    L=[l[2:] for l in b.split(b'\n') if l[:2]==b'v ']
    return np.array(b' '.join(L).split(),dtype=np.float32).reshape(-1,3)
n=verts(D+'/generic_neutral_mesh.obj')
faces=[];uvf=[];mat=[];cur='';vt=[]
for l in open(D+'/generic_neutral_mesh.obj'):
    if l.startswith('usemtl'): cur=l.split()[1]
    elif l.startswith('vt '): vt.append([float(x) for x in l.split()[1:3]])
    elif l.startswith('f '):
        a=[x.split('/') for x in l.split()[1:]]; faces.append([int(x[0])-1 for x in a]); uvf.append([int(x[1])-1 for x in a]); mat.append(cur)
print('faces',len(faces),{k:sum(len(f)==k for f in faces) for k in (3,4,5,6)})
out={'neutral':n}
tri=[];tm=[]
mats=sorted(set(mat)); 
for f,m in zip(faces,mat):
    for i in range(1,len(f)-1): tri.append([f[0],f[i],f[i+1]]); tm.append(mats.index(m))
uv=np.zeros((len(n),2),np.float32)
for f,u in zip(faces,uvf):
    for a,b in zip(f,u): uv[a]=vt[b]
quads=np.array([f if len(f)==4 else f+[-1]*(4-len(f)) for f in faces if len(f)<=4])
ex={};idn={}
for p in sorted(glob.glob(D+'/*.obj')):
    k=os.path.basename(p)[:-4]
    if k=='generic_neutral_mesh': continue
    v=verts(p)
    if v.shape!=n.shape: print('BAD',k,v.shape); continue
    (idn if k.startswith('identity') else ex)[k]=v-n
np.savez(O,neutral=n,tri=np.array(tri,np.int32),tm=np.array(tm),mats=mats,uv=uv,quads=quads,ek=sorted(ex),e=np.stack([ex[k] for k in sorted(ex)]),ik=sorted(idn),i=np.stack([idn[k] for k in sorted(idn)]))
print(n.min(0),n.max(0),mats)
R=[('face',0,9409),('narrow',0,6706),('head',9409,11248),('socket',11248,13294),('eyesock',13294,14062),('gums',14062,17039),('teeth',17039,21451),('eyeL',21451,23021),('eyeR',23021,24591),('lac',24591,24999),('blend',24999,25047),('occ',25047,25351),('lash',25351,26719)]
for r,a,b in R: print(r,b-a,n[a:b].min(0).round(2),n[a:b].max(0).round(2),'tris',int(((np.array(tri)[:,0]>=a)&(np.array(tri)[:,0]<b)).sum()))
print('--- expressions: verts moved >0.01 / >0.05, max')
for k in sorted(ex):
    d=np.linalg.norm(ex[k],axis=1); print(k,(d>.005).sum(),(d>.02).sum(),(d>.1).sum(),round(float(d.max()),2),' head:',(d[9409:11248]>.02).sum(),' eyes:',round(float(d[21451:24591].max()),3))
print('--- identity rms per mode (face)', [round(float(np.sqrt((idn[k][:11248]**2).sum(1).mean())),3) for k in sorted(idn)])
