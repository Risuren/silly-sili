"""Soft clay in numbers: distance fields, plus meshes with a color per point. x right, y up, z front."""
import numpy as np
V = lambda *a: np.array(a, float)
def hexc(h): h = h.lstrip('#'); return np.array([int(h[i:i+2], 16) / 255 for i in (0, 2, 4)])
def sm(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def norm(v): return v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-9)
def rot(ax, a):
    c, s = np.cos(a), np.sin(a)
    return {'x': np.array([[1,0,0],[0,c,-s],[0,s,c]]), 'y': np.array([[c,0,s],[0,1,0],[-s,0,c]]), 'z': np.array([[c,-s,0],[s,c,0],[0,0,1]])}[ax]
def ell(p, c, r, R=None):
    q = p - V(*c)
    if R is not None: q = q @ R
    r = V(*r) if np.ndim(r) else V(r, r, r)
    a = np.linalg.norm(q / r, axis=-1); b = np.linalg.norm(q / (r * r), axis=-1)
    return a * (a - 1) / np.maximum(b, 1e-6)
def cap(p, a, b, ra, rb):
    a, b = V(*a), V(*b); ba = b - a; h = np.clip(((p - a) @ ba) / (ba @ ba), 0, 1)
    return np.linalg.norm(p - a - h[..., None] * ba, axis=-1) - (ra + (rb - ra) * h)
def box(p, c, r, e, R=None):
    q = p - V(*c)
    if R is not None: q = q @ R
    q = np.abs(q) - (V(*r) - e)
    return np.linalg.norm(np.maximum(q, 0), axis=-1) + np.minimum(q.max(-1), 0) - e
def add(a, b, k): h = np.maximum(k - np.abs(a - b), 0) / k; return np.minimum(a, b) - h * h * k / 4
def cut(a, b, k): h = np.maximum(k - np.abs(a + b), 0) / k; return np.maximum(a, -b) + h * h * k / 4

class Mesh:
    """Points, faces and colors. `tag` says what a part is, `uv` is spare room for each kind."""
    def __init__(s, v, f, c, tag='skin'):
        s.v = np.asarray(v, float); s.f = [tuple(x) for x in f]; c = np.asarray(c, float); s.c = np.tile(c, (len(s.v), 1)) if c.ndim == 1 else c; s.tag = tag; s.morph = {}
    def copy(s): m = Mesh(s.v.copy(), s.f, s.c.copy(), s.tag); m.morph = {k: d.copy() for k, d in s.morph.items()}; return m
    def turned(s, R): s.v = s.v @ R.T; s.morph = {k: d @ R.T for k, d in s.morph.items()}; return s
    def moved(s, d): s.v = s.v + V(*d); return s
    def scaled(s, k): s.v = s.v * k; s.morph = {n: d * k for n, d in s.morph.items()}; return s
    def mirrored(s): m = s.copy(); m.v[:, 0] *= -1; m.f = [t[::-1] for t in m.f]; [d.__setitem__((slice(None), 0), -d[:, 0]) for d in m.morph.values()]; return m
def grid(rows, cols, wrap=True, flip=False):
    f = []
    for r in range(rows - 1):
        for s in range(cols if wrap else cols - 1):
            a, b = r * cols + s, r * cols + (s + 1) % cols; q = (a, b, b + cols, a + cols); f.append(q[::-1] if flip else q)
    return f
def curve(P, n):
    """A smooth line through the points."""
    P = np.asarray(P, float); k = len(P); t = np.linspace(0, k - 1, n); i = np.clip(t.astype(int), 0, k - 2); u = (t - i)[:, None]
    g = lambda j: P[np.clip(j, 0, k - 1)] if True else 0
    a, b, c, d = g(i - 1), g(i), g(i + 1), g(i + 2)
    a = np.where((i == 0)[:, None], 2 * b - c, a); d = np.where((i == k - 2)[:, None], 2 * c - b, d)
    return .5 * (2 * b + (c - a) * u + (2 * a - 5 * b + 4 * c - d) * u ** 2 + (3 * b - a - 3 * c + d) * u ** 3)
def sweep(P, wide, thick, up, color, n=12, sides=10, tag='hair', ridge=0.0):
    """A flattened, tapering strand. `up` is the way its flat side faces."""
    C = curve(P, n); T = norm(np.gradient(C, axis=0)); U = np.asarray(up, float); U = np.tile(U, (n, 1)) if U.ndim == 1 else curve(U, n)
    B = norm(np.cross(T, U)); N = norm(np.cross(B, T)); t = np.linspace(0, 1, n)
    w = np.interp(t, np.linspace(0, 1, len(wide)), wide) if np.ndim(wide) else wide * np.sin(np.pi * np.clip(.12 + .88 * t, 0, 1)) ** .7
    h = np.interp(t, np.linspace(0, 1, len(thick)), thick) if np.ndim(thick) else thick * np.sin(np.pi * np.clip(.12 + .88 * t, 0, 1)) ** .7
    a = np.arange(sides) / sides * 2 * np.pi; ca, sa = np.cos(a), np.sin(a); bump = 1 + ridge * np.cos(3 * a)
    v = C[:, None] + B[:, None] * (w[:, None] * ca * bump)[..., None] + N[:, None] * (h[:, None] * sa * bump)[..., None]
    v = np.concatenate([v.reshape(-1, 3), C[:1], C[-1:]]); f = grid(n, sides); e = n * sides
    f += [(e, (s + 1) % sides, s) for s in range(sides)] + [(e + 1, (n - 1) * sides + s, (n - 1) * sides + (s + 1) % sides) for s in range(sides)]
    return Mesh(v, f, color, tag)
def ball(c, r, color, n=12, m=8, tag='skin'):
    r = V(*r) if np.ndim(r) else V(r, r, r); v = []
    for i in range(m + 1):
        for j in range(n): t, a = np.pi * i / m, 2 * np.pi * j / n; v.append(V(*c) + r * V(np.sin(t) * np.cos(a), np.cos(t), np.sin(t) * np.sin(a)))
    return Mesh(v, grid(m + 1, n), color, tag)
