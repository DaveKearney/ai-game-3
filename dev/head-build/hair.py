# EPOCH's hair: loose locks, parted a little to one side. The bones of her face are exactly symmetrical; this is what is not.
# Each lock is one line in space with an outward direction, a width, a thickness, a tone and a number of strands. head-hair.js grows the strands and tapers them.
import numpy as np
from scipy.spatial import cKDTree
def smooth(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t*t*(3 - 2*t)
C = np.array([0., 4.6, .6]); PART = 1.5
# x, y, z of the lines the hair follows, from the parting outwards; x is measured towards that side. u = 0 beside the face .. 1 at the back of the head
LIGHT = {0.00: [[1.5, 10.4, 9.6], [2.7, 10.3, 9.9], [4.6, 8.7, 9.3], [6.1, 5.9, 8.2], [6.6, 2.4, 7.4], [6.2, -1.8, 7.3], [5.3, -5.8, 7.0], [5.3, -9.8, 7.0], [6.2, -14., 7.6], [6.3, -18.5, 7.6]],
         0.30: [[1.5, 13.4, 7.2], [3.1, 14.1, 7.4], [6.3, 12.2, 6.4], [8.0, 7.6, 5.1], [8.4, 2.4, 4.6], [8.6, -2.8, 4.2], [7.8, -7.4, 4.6], [8.1, -12., 5.2], [8.6, -16.5, 5.8], [7.9, -21., 6.0]],
         0.62: [[1.4, 15.2, 2.4], [3.6, 15.0, 2.3], [6.8, 12.4, 1.4], [8.7, 7.4, .4], [9.2, 1.8, -.2], [9.5, -3.6, -.2], [9.1, -8.4, .4], [9.6, -13., 1.4], [9.9, -17.5, 2.2], [9.0, -22., 2.6]],
         1.00: [[1.0, 14.2, -4.4], [2.9, 13.6, -6.0], [5.4, 9.8, -7.8], [6.6, 4.4, -8.2], [6.8, -1.0, -7.4], [6.4, -6.0, -6.2], [6.0, -10.5, -5.4], [6.4, -15., -4.8], [6.8, -19., -4.4], [6.4, -23., -4.2]]}
SWEEP = {0.00: [[-1.4, 10.5, 9.7], [.2, 10.7, 10.4], [2.7, 9.7, 10.4], [4.9, 7.3, 9.5], [6.2, 3.8, 8.4], [6.3, -.4, 7.8], [5.4, -4.8, 7.6], [5.0, -9.0, 7.6], [6.3, -13.6, 8.2], [5.9, -18.5, 8.2]],
         0.30: [[-1.4, 13.5, 7.3], [.8, 14.6, 7.9], [5.0, 13.6, 7.3], [7.6, 9.4, 5.9], [8.6, 3.8, 5.0], [8.6, -1.8, 4.6], [8.1, -6.8, 4.8], [7.9, -11.4, 5.4], [8.7, -16., 6.0], [8.0, -21., 6.2]],
         0.62: [[-1.3, 15.4, 2.4], [1.4, 15.8, 2.4], [5.7, 14.0, 1.6], [8.4, 9.0, .5], [9.2, 3.2, -.2], [9.7, -2.6, -.2], [9.3, -7.8, .4], [9.5, -12.4, 1.4], [10.1, -17., 2.2], [9.2, -22., 2.6]],
         1.00: LIGHT[1.00]}
def make(n, tri, rng):
    v = n[:11248]; keep = ~((np.abs(v[:, 0]) > 7.4) & (v[:, 1] > -1.8) & (v[:, 1] < 6.6) & (v[:, 2] > -2.2) & (v[:, 2] < 4.5)) & (v[:, 1] > -7)
    q = v[keep] - C; r = np.linalg.norm(q, axis=1); T = cKDTree(q / r[:, None])
    def rad(u): d, i = T.query(u, k=14); w = np.exp(-(d / .09)**2) + 1e-9; return (r[i]*w).sum(1) / w.sum(1)
    SEG = 26; P_, N_, I_ = [], [], []
    def lock(side, u, h, wd, th, tone, cnt, length, wave, drift=0., kick=0.):
        K = LIGHT if side > 0 else SWEEP; us = np.array(sorted(K)); A = np.array([K[a] for a in us], float); k = np.stack([[np.interp(u, us, A[:, a, b]) for b in range(3)] for a in range(A.shape[1])]); w = np.linspace(0, 1, len(k))
        k[:, 0] += h*np.array([0, .10, .4, .6, .7, .7, .7, .8, .9, .9]) + drift*smooth(.1, .5, w); k[:, 1] += h*np.array([.55, .65, .5, .25, .1, 0, 0, 0, 0, 0]); k[:, 2] += drift*.4*w + kick*smooth(.35, .7, w)
        Q = np.r_[[2*k[0] - k[1]], k, [2*k[-1] - k[-2]]]; m = 220; t = np.linspace(0, len(k) - 1 - 1e-6, m); g = t.astype(int); f = (t - g)[:, None]; a, b, d, e = Q[g], Q[g+1], Q[g+2], Q[g+3]
        c = .5*(2*b + (-a + d)*f + (2*a - 5*b + 4*d - e)*f*f + (-a + 3*b - 3*d + e)*f**3); s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(c, axis=0), axis=1))]
        # waves run through neighbouring locks together, and loosen towards the ends
        W = wave*smooth(7, 22, s); ph = u*5.2 + side*.9 + rng.normal()*.28; c[:, 0] += W*np.sin(s*.44 + ph); c[:, 2] += .7*W*np.cos(s*.44 + ph + .5)
        L = min(s[-1], length); z = np.linspace(0, 1, SEG)**1.12*L; c = np.c_[[np.interp(z, s, c[:, j]) for j in range(3)]].T
        c[:, 0] = side*c[:, 0] if True else 0
        o = c - C; d = np.linalg.norm(o, axis=1); e = o / d[:, None]; on = smooth(-6.5, -3.5, c[:, 1]); near = rad(e) + .10 + (.30 + .55*h)*np.minimum(1, .5 + z/4.); c = C + e*np.where(on > 0, d*(1 - on) + np.maximum(near, d)*on, d)[:, None]
        for _ in range(3): c[1:-1] = .5*c[1:-1] + .25*(c[:-2] + c[2:])
        tn = np.gradient(c, axis=0); tn /= np.linalg.norm(tn, axis=1, keepdims=True); o = c - np.array([0, 2.5, -1.]); o[:, 1] *= smooth(2, 9, c[:, 1]); o -= tn*(o*tn).sum(1, keepdims=True); o /= np.linalg.norm(o, axis=1, keepdims=True)
        P_.append(c); N_.append(o); I_.append([np.clip(tone, 0, 1)*255, wd*150, th*250, cnt])
    for side in (1, -1):
        for i in range(44): u = .07 + .93*((i + rng.random())/44)**1.1; lock(side, u, .05 + .25*rng.random(), .75 + .3*rng.random(), .16, .10 + .16*rng.random(), 13, 40, .5)                       # the dark underneath
        for i in range(58): u = ((i + rng.random())/58)**1.5; lock(side, u, .40 + 1.0*rng.random(), .40 + .45*rng.random()**1.5, .22 + .16*rng.random(), (.80 + .2*rng.random() if i % 3 == 0 else .12 + .42*rng.random()), 17, 26 + 10*rng.random(), .75 + .45*rng.random(), .40*rng.normal())
        # what has come loose: thin locks over the temple and the cheekbone, and single hairs outside the outline
        for dr, h, L, wv, W, c in ([(-.9, .5, 26, .6, .34, 13), (-1.75, .45, 21, .9, .24, 9), (-1.3, .6, 17.5, .8, .13, 5), (-.4, .8, 28, .6, .3, 11)] if side > 0 else [(-.9, .6, 28, .7, .36, 13), (-1.9, .55, 23.5, 1.0, .27, 10), (-2.5, .5, 18.5, .9, .13, 5), (-.3, .9, 29, .5, .3, 11)]): lock(side, .012 + .02*rng.random(), h, W, .14, .70 + .28*rng.random(), c, L, wv, dr, .35)
        for i in range(26): u = rng.random()**1.2; lock(side, u, .9 + .7*rng.random()**1.6, .5, .3, .5 + .5*rng.random(), 2, 16 + 18*rng.random(), .6 + .4*rng.random(), .4*rng.normal())
    I = np.round(np.array(I_)).clip(0, 255).astype(int)
    return dict(p=np.array(P_), n=np.array(N_), tone=I, NS=len(P_), SEG=SEG)
