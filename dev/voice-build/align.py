"""A tiny forced aligner. Kokoro knows its own phoneme lengths only in 25 ms steps, before pauses, treatment and encoding.
This listens to the finished audio: every phone gets a two-part spectral model learnt from these very lines, and the boundaries move to where the sound really changes."""
import numpy as np
from engine import SR
HOP = 120                                                        # 5 ms
def feats(x):
    w = 480; x = np.pad(np.asarray(x, dtype=np.float64), (w // 2, w)); x = np.append(x[0], x[1:] - .9 * x[:-1]); S = np.lib.stride_tricks.sliding_window_view(x, w)[::HOP]; P = np.abs(np.fft.rfft(S * np.hanning(w), 1024, axis=1)) ** 2
    mel = lambda f: 2595 * np.log10(1 + f / 700); f = np.fft.rfftfreq(1024, 1 / SR); c = np.linspace(mel(90), mel(11000), 24); m = mel(f); B = np.maximum(0, 1 - np.abs(m[None] - c[1:-1, None]) / (c[1] - c[0])); E = np.log(P @ B.T + 1e-6)
    k = np.arange(22); C = E @ np.cos(np.pi * (k[:, None] + .5) * np.arange(13)[None] / 22) / 11; d = np.gradient(C, axis=0); return np.hstack([C, d[:, :5] * 2])
def viterbi(X, phones, prior, model, sd=.034, scale=.32, edge=.012):
    """phones: symbols; prior: their expected start times (s). Returns start times."""
    T = len(X); st = [(p, h) for p in range(len(phones)) for h in (0, 1)]; S = len(st); LL = np.zeros((T, S))
    for s, (p, h) in enumerate(st): mu, iv, c = model[(phones[p], h)]; LL[:, s] = scale * (c - .5 * ((X - mu) ** 2 * iv).sum(1))
    t = np.arange(T) * HOP / SR; pen = np.zeros((T, S))
    for s, (p, h) in enumerate(st):
        if h == 0 and p:
            q = edge if '_' in (phones[p], phones[p - 1]) else sd                       # beside a silence the start was measured, not predicted
            pen[:, s] = -.5 * ((t - prior[p]) / q) ** 2 - .5 * np.minimum(3, np.abs(t - prior[p]) / q)
    V = np.full(S, -1e18); V[0] = LL[0, 0]; back = np.zeros((T, S), bool)
    for i in range(1, T): adv = np.r_[-1e18, V[:-1]] + pen[i]; back[i] = adv > V; V = np.maximum(V, adv) + LL[i]
    s = S - 1; start = np.zeros(S)
    for i in range(T - 1, 0, -1):
        if back[i, s]: start[s] = i; s -= 1
    return np.array([start[2 * p] for p in range(len(phones))]) * HOP / SR
def train(data, bounds):
    from collections import defaultdict
    acc = defaultdict(list)
    for (X, phones, _, dur), st in zip(data, bounds):
        e = np.r_[st, dur]
        for p, ph in enumerate(phones):
            a, b = int(round(e[p] * SR / HOP)), int(round(e[p + 1] * SR / HOP)); m = (a + b) // 2
            if m > a: acc[(ph, 0)].append(X[a:m])
            if b > m: acc[(ph, 1)].append(X[m:b])
    allv = np.vstack([np.vstack(v) for v in acc.values()]); g = allv.var(0); model = {}
    for k in {(p, h) for d in data for p in d[1] for h in (0, 1)}:
        v = np.vstack(acc[k]) if acc.get(k) else allv; n = len(v); var = (v.var(0) * n + g * 8) / (n + 8) + 1e-3; model[k] = (v.mean(0), 1 / var, -.5 * np.log(var).sum())
    return model
def align(data, rounds=5):
    """data: [(features, phones, prior starts, duration)] -> list of start time arrays"""
    b = [d[2] for d in data]
    for r in range(rounds): model = train(data, b); b = [viterbi(d[0], d[1], d[2], model, sd=.034 if r < rounds - 1 else .030) for d in data]
    return b
