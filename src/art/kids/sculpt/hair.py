"""Hair as one carved shape: a thick combed shell, plus strands laid on top."""
from shapes import *
def ang(a): return np.abs(np.arctan2(np.sin(a), np.cos(a)))
def tone(M, base, tip, lo, hi):
    k = sm(lo, hi, M.v[:, 1])[:, None]; M.c = base * (1 - k) + tip * k; return M
def shell(h, line, thick, grooves=26, deep=.018, swirl=0., wide=88, high=13, lump=None, crown=(0, 1.0, -.25), part=None):
    """line(a): how far down from the crown the hair comes (radians), a = 0 in front. thick(a, t): how full."""
    a = np.arange(wide) / wide * 2 * np.pi; K = norm(V(*crown)); Zf = norm(V(0, 0, 1) - K * K[2]); X = np.cross(K, Zf); rows = []; L = line(a)
    X = X if X[0] > 0 else -X
    base = hexc(h.d['hair']); cols = []
    for i in range(high + 3):
        t = min(1, i / high); T = np.maximum(.03, t * L); D = np.cos(T)[:, None] * K + np.sin(T)[:, None] * (np.sin(a)[:, None] * X + np.cos(a)[:, None] * Zf)
        p = h.hit(D); n = h.normal(p, .05); th = thick(a, t) if i <= high else thick(a, 1) * (.45 if i == high + 1 else -.25); g = np.abs(np.sin(a * grooves / 2 + swirl * t)) ** .6
        th = th - (1 - g) * deep * 1.9 * sm(.05, .3, t) * (i <= high + 1)
        if lump is not None and i <= high: th = th + lump(a, t)
        if part is not None and i <= high: th = th - .07 * np.exp(-(((np.sin(a - part) * np.sin(T))) / .045) ** 2) * (np.cos(a - part) > 0) * sm(.0, .1, t)
        rows.append(p + n * np.broadcast_to(th, a.shape)[:, None]); cols.append(base * (.62 + .62 * g[:, None]) * (1 if i <= high else .6))
    v = np.array(rows).reshape(-1, 3); c = np.array(cols).reshape(-1, 3); e = len(v); v = np.concatenate([v, v[:wide].mean(0)[None]]); c = np.concatenate([c, base[None]])
    return Mesh(v, grid(high + 3, wide, True, True)+[(e, i, (i + 1) % wide) for i in range(wide)], c, 'hair')
def fix(M):
    """Make every face look outward."""
    v = M.v; mid = v.mean(0); s = 0
    for f in M.f[::7]: n = np.cross(v[f[1]] - v[f[0]], v[f[2]] - v[f[0]]); s += n @ (v[f[0]] - mid)
    if s < 0: M.f = [f[::-1] for f in M.f]
    return M
def onhead(h, pts, lift):
    out = []
    for (x, y, z), l in zip(pts, lift): p = h.hit(V(x, y, z) - h.O); out.append(p + h.normal(p, .05) * l)
    return out
def strand(h, pts, lift, wide, thick, k=1., tag='hair', n=12, sides=8):
    P = onhead(h, pts, lift); U = [norm(p - V(0, .1, -.1)) for p in P]; base = hexc(h.d['hair']); M = sweep(P, wide, thick, np.array(U), base * k, n, sides, tag, .10)
    t = np.repeat(np.linspace(0, 1, n), sides); s = np.tile(np.abs(np.cos(np.arange(sides) / sides * 2 * np.pi)), n); M.c[:n * sides] = base * k * (.80 + .30 * (1 - s) + .12 * t)[:, None]; return fix(M)
def line(front, side, back, ear=1.35):
    return lambda a: (lambda t: np.where(t < 1.3, front + (side - front) * sm(.75, 1.25, t), side + (back - side) * sm(1.75, 2.5, t)))(ang(a))
def hair(h, name):
    if name == 'totoy':  # a bowl cut from Nanay, with a gap in the fringe and a tuft that never lies down
        L = lambda a: line(1.02, 1.42, 1.95)(a) - .16 * np.exp(-((np.arctan2(np.sin(a - .28), np.cos(a - .28)) / .10) ** 2)) + .04 * np.sin(a * 5 + 1)
        out = [fix(shell(h, L, lambda a, t: .11 + .10 * np.sin(t * 2.2), 30, .022, .5))]
        for x, z, w, dx in ((.02, -.35, .085, .16), (-.10, -.42, .07, -.10), (.12, -.45, .06, .30)):
            P = h.hit(V(x, 1, z) - h.O); out.append(fix(sweep([P - V(0, .02, 0), P + V(dx * .3, .22, -.03), P + V(dx, .36, -.12)], [w, w * .9, .008], [w * .7, w * .5, .006], (0, .3, 1), hexc(h.d['hair']) * 1.05, 7, 7, 'tuft')))
        return out
    if name == 'buboy':  # cut short by an uncle: tight at the sides, stubby on top
        out = [fix(shell(h, line(.90, 1.34, 1.78), lambda a, t: .035 + .13 * (1 - sm(.35, .85, t)), 34, .012, 0))]; rs = np.random.RandomState(4)
        for i in range(17):
            r = .12 + .62 * np.sqrt((i + .5) / 17); a = i * 2.399; x, z = r * np.sin(a) * .85, r * np.cos(a) * .95 - .02; P = h.hit(V(x, 1.0, z) - h.O); d = norm(V(x * .7, 1, z * .5 + .35)); w = .135
            out.append(fix(sweep([P + d * .02, P + d * .17, P + d * (.27 + .05 * rs.rand())], [w, w * .8, .015], [w, w * .7, .015], (.2, 0, 1), hexc(h.d['hair']) * (.95 + .2 * rs.rand()), 5, 6, 'hair')))
        return out
    if name == 'kulas':  # the big hair of the block: all of it combed over to one side, long in the neck
        L = lambda a: line(.92, 1.62, 2.35)(a) - .05 * np.cos(a * 2 + .8)
        out = [fix(shell(h, L, lambda a, t: .07 + .10 * np.sin(t * 2.4) + .05 * np.sin(a) * np.sin(t * 3), 26, .020, 1.2, crown=(-.25, 1.0, -.2)))]
        for i, (y, l, w) in enumerate(((.98, .20, .24), (.90, .32, .27), (.80, .30, .22))):
            out.append(strand(h, [(-.52 + i * .05, .95 - i * .06, .28 + i * .14), (-.12, 1.05, .52 + i * .13), (.42, .92 - i * .05, .56 + i * .10), (.86, .52 - i * .08, .42 + i * .08)], [.06, l, l * 1.05, .10 + .05 * i], [w * .55, w, w * .95, .02], [.08, .19, .17, .02], .95 + .07 * i))
        for x in (-.42, 0, .42): out.append(strand(h, [(x * .9, .1, -1), (x, -.5, -1), (x * 1.15, -1.0, -.95)], [.06, .10, .24], [.2, .2, .02], [.08, .09, .015], .85, 'tuft'))
        return out
    if name == 'inday':  # a cloud of curls that no comb has ever won against
        from body import field_mesh, outward
        rs = np.random.RandomState(7); C, R = [], []
        for i in range(150):
            y = 1 - 2 * (i + .5) / 150; a = i * 2.39996; d = V(np.sin(a) * np.sqrt(1 - y * y), y, np.cos(a) * np.sqrt(1 - y * y)); az = ang(np.arctan2(d[0], d[2]))
            if d[2] > .25 and y < (.62 if az < .75 else .30) or y < -.62: continue
            P = h.hit(d + V(0, 0, 0)); w = .20 + .07 * rs.rand(); side = sm(.3, .95, abs(d[0])) * sm(.85, .2, y); C.append(P + h.normal(P, .05) * (.10 + .24 * side) + V(0, -.05 * side, 0)); R.append(w + .05 * side)
        C, R = np.array(C), np.array(R)
        def f(p):
            out = []
            for q in np.array_split(p, max(1, len(p) // 40000)):
                d = np.linalg.norm(q[:, None] - C[None], axis=2) - R; g = -np.log(np.exp(-np.clip(d, -1, 2) * 34).sum(1)) / 34; out.append(add(g, h.field(q) - .05 - .2 * (q[:, 2] > .55) * -1, .02) if False else g)
            return np.concatenate(out)
        P, F = field_mesh(f, (-1.75, -1.3, -1.6), (1.75, 1.8, 1.5), .055, 2600); F = outward(P, F, f)
        d = np.linalg.norm(P[:, None] - C[None], axis=2); near = (d - R).argmin(1); up = (P - C[near]); k = np.clip(np.linalg.norm(up, axis=1) / R[near], 0, 1); far = norm(C[near] - V(0, .1, -.1)); k = np.clip((norm(up) * far).sum(1) * .5 + .5, 0, 1)
        base = hexc(h.d['hair']); return [Mesh(P, F, base * (.55 + .65 * k)[:, None], 'hair')]
    if name == 'maya':  # pulled up high, with two loose strands in front
        out = [fix(shell(h, lambda a: line(1.36, 1.50, 1.72)(a) - .10 * np.exp(-(np.arctan2(np.sin(a), np.cos(a)) / .16) ** 2), lambda a, t: .05 + .045 * np.sin(t * 2.6), 30, .016, 0, crown=(0, .85, -.62)))]
        P = h.hit(V(0, .85, -.62) - h.O); n = norm(V(0, .8, -.75)); T = hexc(h.d.get('tie', '#5cc4b4')); base = hexc(h.d['hair'])
        out.append(fix(sweep([P + n * .02, P + n * .10, P + n * .18], [.20, .23, .20], [.20, .23, .20], (1, 0, 0), T, 5, 12, 'tie')))
        for dx, k, w, dn in ((0, 1.08, .25, 0), (.15, .95, .19, -.18), (-.15, 1.0, .19, -.08)):
            q = P + n * .16; m = sweep([q, q + V(dx * .8, .24, -.30), q + V(dx * 1.5, -.18, -.66), q + V(dx * 1.2, -.75 + dn, -.62), q + V(dx * .8 + .06, -1.06 + dn, -.42)], [w * .55, w, w * 1.15, w * .85, .012], [w * .5, w * .85, w * .9, w * .6, .01], (0, 1, -.3), base * k, 14, 9, 'tail', .10); out.append(fix(m))
        for s in (1, -1): out.append(strand(h, [(s * .10, .86, .66), (s * .50, .62, .84), (s * .82, .10, .60), (s * .78, -.40, .50)], [.07, .13, .13, .10], [.09, .15, .10, .012], [.05, .075, .05, .01], 1.04))
        return out
    return []
