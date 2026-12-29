"""A head: skull from soft clay, a mouth with real lips, lids that close, brows that move."""
from shapes import *
SPOKES, RINGS = 44, 26
FACES = ['smile', 'laugh', 'grit', 'oh', 'frown', 'smirk', 'angry', 'worry']

class Head:
    def __init__(s, d):
        s.d = d; s.O = V(0, -.1, -.05)
        s.skin = hexc(d['skin'])
    # ---- the shape
    def field(s, p):
        d = s.d; q = p.copy(); q[..., 0] = np.abs(q[..., 0])
        f = None
        for it in d['clay']:
            kind, c, r, k = it[:4]; R = it[4] if len(it) > 4 else None
            g = ell(q, c, r, R) if kind in ('e', '-') else box(q, c, r[:3], r[3], R) if kind == 'b' else cap(q, c, r[0], r[1], r[2])
            f = g if f is None else cut(f, g, k) if kind == '-' else add(f, g, k)
        return f
    def hit(s, dirs):
        dirs = norm(dirs); t = np.full(dirs.shape[:-1], 2.6)
        for _ in range(110): t = t - np.clip(s.field(s.O + dirs * t[..., None]) * .55, -.05, .2)
        return s.O + dirs * t[..., None]
    def normal(s, p, e=.012):
        return norm(np.stack([s.field(p + V(*a) * e) - s.field(p - V(*a) * e) for a in ((1,0,0),(0,1,0),(0,0,1))], -1))
    def at(s, x, y):
        """The point of the face straight in front of (x, y)."""
        x, y = np.broadcast_arrays(np.asarray(x, float), np.asarray(y, float)); p = np.stack([x, y, np.full(x.shape, 2.4)], -1)
        for _ in range(110): p[..., 2] -= np.clip(s.field(p) * .6, -.05, .2)
        return p
    # ---- the mouth
    def lips(s, e):
        """Upper and lower lip line for an expression: arrays by spoke, as (x, y) around the middle of the mouth, and jaw drop."""
        a = np.arange(SPOKES) / SPOKES * 2 * np.pi; c, sn = np.cos(a), np.sin(a); w = s.d['mouth'][2]; b = s.d.get('bow', .0)
        wide, up, low, lift, skew, jaw = dict(rest=(1, .0, .0, b, s.d.get('skew', 0), 0), smile=(1.32, .015, .03, .115, 0, .0), laugh=(1.42, .06, .30, .13, 0, .16), grit=(1.45, .085, .10, .02, 0, .03),
            oh=(.62, .10, .19, -.0, 0, .12), frown=(1.02, .0, .0, -.085, 0, 0), smirk=(1.2, .01, .02, .05, .12, 0)).get(e, (1, 0, 0, b, s.d.get('skew', 0), 0))
        x = np.sign(c) * np.abs(c) ** .8 * w * wide; k = np.abs(c) ** 2.0
        y = lift * k + skew * np.sign(c) * k * .5 + np.where(sn > 0, up * np.abs(sn) ** .6, -low * np.abs(sn) ** .6)
        y += np.where(sn > 0, .004, -.004)
        return x, y, jaw, a
    def face(s):
        d = s.d; mx, my, mw = 0, d['mouth'][1], d['mouth'][2]; a = np.arange(SPOKES) / SPOKES * 2 * np.pi
        x0, y0, _, _ = s.lips('rest'); lipT = d.get('lip', .045)
        # rows: 3 inside the mouth, the lip, then out over the whole head
        P = []; kinds = []
        def on(x, y): return s.at(x, my + y)
        edge = on(x0, y0); n0 = s.normal(edge)
        full = np.abs(np.sin(a)) ** .5
        P += [edge - n0 * .30 + 0, edge - n0 * .16, edge - n0 * .045]; kinds += ['in', 'in', 'lipin']
        up = np.sin(a) > 0; tl = np.where(up, lipT, lipT * 1.35) * (.25 + .75 * full)
        for k, h in ((.0, .004), (.45, .020), (1.0, .016), (1.55, .0)):
            q = on(x0 * (1 + .05 * k), y0 + np.sign(np.sin(a) + 1e-9) * tl * k); P.append(q + s.normal(q) * (h * (.35 + .65 * full))[:, None]); kinds.append('lip%d' % len(kinds))
        last = P[-1]; m = norm(on(np.array(0.), np.array(0.)) - s.O); X = V(1, 0, 0); Y = norm(np.cross(m, X)); Y = Y if Y[1] > 0 else -Y; X = np.cross(Y, m); X = X if X[0] > 0 else -X
        dl = norm(last - s.O); th = np.arccos(np.clip(dl @ m, -1, 1)); ph = np.arctan2(dl @ Y, dl @ X)
        ph = np.unwrap(ph); full_ph = a + (ph[0] - a[0]) * 0
        for r in range(1, RINGS):
            t = r / (RINGS - 1); e = t ** 1.28; g = sm(0, .22, t)
            T = th + (np.pi - .02 - th) * e; F = ph + ((full_ph - ph + np.pi) % (2 * np.pi) - np.pi) * g
            D = np.cos(T)[:, None] * m + np.sin(T)[:, None] * (np.cos(F)[:, None] * X + np.sin(F)[:, None] * Y); P.append(s.hit(D)); kinds.append('face')
        P = np.array(P); rows = len(P); v = P.reshape(-1, 3); s.rows = rows; s.kinds = kinds
        # colors: warm cheeks, nose and ears, soft shade around the eyes, lips a little darker
        c = np.tile(s.skin, (len(v), 1)); q = v.copy(); q[:, 0] = np.abs(q[:, 0]); warm = hexc(d.get('blush', '#d4553c'))
        def tint(center, r, col, k): nonlocal c; w = np.exp(-(((q - V(*center)) / V(*r)) ** 2).sum(1))[:, None] * k; c = c * (1 - w) + col * w
        ex, ey, er = d['eye'][:3]; ch = d.get('cheek', (.55, -.32, .7))
        tint(ch, (.3, .24, .5), warm, .26); tint(d['nose'], (.17, .15, .22), warm, .24); tint((ex, ey, 1), (er * 1.35, er * 1.2, .9), s.skin * V(.62, .45, .42), .34); tint((0, -1.3, 0), (.9, .45, .9), s.skin * V(.7, .55, .52), .3)
        if d.get('freckles'):
            for i, (fx, fy) in enumerate([(.36, -.26), (.47, -.33), (.42, -.18), (.55, -.24), (.3, -.35)]): pass
        c = c.reshape(rows, SPOKES, 3); lipc = s.skin * V(.80, .52, .50) + V(.03, 0, .01)
        for i, k in enumerate(kinds):
            if k == 'in': c[i] = hexc('#4a1218') * (.55 if i == 0 else 1)
            elif k == 'lipin': c[i] = hexc('#7a2a28')
            elif k in ('lip3', 'lip4'): c[i] = c[i] * .35 + lipc * .65
            elif k == 'lip5': c[i] = c[i] * .72 + lipc * .28
        v = np.concatenate([v, v[:SPOKES].mean(0)[None], v[-SPOKES:].mean(0)[None]]); c = np.concatenate([c.reshape(-1, 3), c[0, :1], c[-1, :1]])
        e = rows * SPOKES; f = grid(rows, SPOKES) + [(e, (i + 1) % SPOKES, i) for i in range(SPOKES)] + [(e + 1, e - SPOKES + i, e - SPOKES + (i + 1) % SPOKES) for i in range(SPOKES)]
        M = Mesh(v, f, c, 'skin'); M.kinds = kinds
        for name in FACES: M.morph[name] = s.pull(name, v)
        return M
    def jawed(s, p, jaw, my):
        """How far the jaw carries points down and back."""
        w = sm(my + .12, my - .22, p[:, 1]) * sm(-.55, .25, p[:, 2]); return np.stack([0 * w, -jaw * w, -jaw * .22 * w], 1)
    def pull(s, name, v):
        d = s.d; my = d['mouth'][1]; out = np.zeros_like(v); n = SPOKES; rows = s.rows; q = np.abs(v[:, 0])
        if name in ('angry', 'worry'):
            ex, ey, er = d['eye'][:3]; w = np.exp(-(((q - ex * .55) / .28) ** 2 + ((v[:, 1] - ey - er * 1.1) / .2) ** 2)) * (v[:, 2] > 0); out[:, 1] = w * (-.075 if name == 'angry' else .07)
            if name == 'angry': nz = np.exp(-(((q - .12) / .1) ** 2 + ((v[:, 1] - d['nose'][1] - .12) / .12) ** 2)) * (v[:, 2] > .3); out[:, 1] += nz * .035; out[:, 2] += nz * .02
            return out
        x0, y0, _, a = s.lips('rest'); x1, y1, jaw, _ = s.lips(name)
        A, B = s.at(x0, my + y0), s.at(x1, my + y1); D = B - A
        if name == 'oh': D[:, 2] += .05
        J = s.jawed(v, jaw, my); jl = s.jawed(B, jaw, my)
        lim = v[:rows * n].reshape(rows, n, 3); far = np.linalg.norm(lim - A[None], axis=-1)
        for i in range(rows):
            k = 1. if i < 7 else np.exp(-(far[i] / (.34 if name != 'laugh' else .42)) ** 1.6); k = np.broadcast_to(k, (n,))
            out[i * n:(i + 1) * n] = D * k[:, None]
        out[rows * n] = D.mean(0)
        if name == 'laugh' or name == 'oh' or name == 'grit':  # the inside of an open mouth goes deep
            for i, z in ((0, -.22), (1, -.1)): out[i * n:(i + 1) * n, 2] += z
            out[rows * n, 2] -= .22
        out += J
        # cheeks bunch up beside a smile
        lift = dict(smile=.055, laugh=.085, grit=.06, smirk=.03, frown=-.025).get(name, 0); ch = d.get('cheek', (.55, -.32, .7))
        side = 1 if name != 'smirk' else sm(-.2, .3, v[:, 0]) * 1.8
        w = np.exp(-(((q - ch[0] * .92) / .2) ** 2 + ((v[:, 1] - ch[1] - .04) / .17) ** 2)) * (v[:, 2] > .1) * side; nrm = norm(v - s.O); out += nrm * (w * lift)[:, None]; out[:, 1] += w * lift * .8
        # skin slides over the skull, never into it (outer rows only)
        o = np.arange(7 * n, rows * n); w2 = v[o] + out[o] - J[o]; near = np.linalg.norm(out[o], axis=1) > 1e-4; fix = w2 - s.normal(w2) * s.field(w2)[:, None]; keep = np.maximum(((out[o] - (fix - v[o])) * s.normal(fix)).sum(1), 0) * 0
        base = s.field(w2) < 0; out[o] = np.where((near & base)[:, None], fix - v[o] + J[o], out[o]) + keep[:, None]
        return out
    def teeth(s):
        d = s.d; my = d['mouth'][1]; w = d['mouth'][2]; out = []
        white = hexc('#f4ecdc'); n = 17; u = np.linspace(-1, 1, n)
        for up in (True, False):
            x = u * w * (1.24 if up else 1.02); front = s.at(x, np.full(n, my)); z = front[:, 2] - .085 - .05 * np.abs(u) ** 2; hgt = .115 if up else .10; rows = []
            top = my + (.105 if up else -.035); bump = .010 * np.abs(np.sin(u * np.pi * 3.5))
            if d.get('gap') and up: bump = bump
            for y, dz in ((top, -.03), (top - .01, 0), (top - hgt * .5, .012), (top - hgt + bump * (1 if up else 0), .004), (top - hgt + bump * (1 if up else 0), -.05)): rows.append(np.stack([x, y if np.ndim(y) else np.full(n, y), z + dz], 1))
            rows = rows; v = np.array(rows).reshape(-1, 3); c = np.tile(white, (len(v), 1)); g = np.abs(np.sin(u * np.pi * 3.5)); c = (c.reshape(5, n, 3) * (.86 + .14 * np.clip(g * 3, 0, 1))[None, :, None]).reshape(-1, 3)
            M = Mesh(v, grid(5, n, False, True), c, 'teeth')
            for name in FACES:
                jaw = s.lips(name)[2] if name not in ('angry', 'worry') else 0
                M.morph[name] = np.zeros_like(v) if up else np.tile(V(0, -jaw - dict(laugh=.05, oh=.05).get(name, 0), -jaw * .22), (len(v), 1))
                if name in ('grit',): M.morph[name] = M.morph[name] + V(0, .0 if up else .035 + jaw, 0)
            out.append(M)
        f = s.at(np.array(0.), np.array(my)); T = ball((0, my - .10, f[2] - .27), (w * .72, .065, .2), hexc('#d8636a'), 14, 8, 'tongue')
        for name in FACES: jaw = s.lips(name)[2] if name not in ('angry', 'worry') else 0; T.morph[name] = np.tile(V(0, -jaw * 1.05 - (.02 if name == 'laugh' else 0), 0), (len(T.v), 1))
        return out + [T]
    # ---- eyes
    def eyes(s):
        d = s.d; ex, ey, er = d['eye'][:3]; out = []; f = s.at(np.array(ex), np.array(ey)); sink = d.get('sink', .62); cz = f[2] - er * sink + d.get('pop', 0); s.eyeAt = V(ex, ey, cz)
        iris = hexc(d.get('iris', '#4a2c1c')); ir = d.get('irisR', .46)
        for sgn in (1, -1):
            C = V(sgn * ex, ey, cz)
            rings = [(0, '#120b0c'), (ir * .46, '#120b0c'), (ir * .47, None), (ir * .88, None), (ir * .9, 'rim'), (ir, 'rim'), (ir * 1.03, '#f3efe8'), (.9, '#f3efe8'), (1.35, '#e6ded6'), (1.9, '#d2c4bd'), (2.5, '#b8a59f')]
            v, c = [], []
            for t, k in rings:
                for j in range(16):
                    a = 2 * np.pi * j / 16; v.append(C + er * V(np.sin(t) * np.cos(a), np.sin(t) * np.sin(a), np.cos(t))); c.append(iris * (1.25 if np.sin(a) < 0 else .85) if k is None else iris * .4 if k == 'rim' else hexc(k))
            E = Mesh(v, grid(len(rings), 16), c, 'eye'); E.side = sgn; out.append(E)
            gl = ball(C + er * V(-.17 + .02 * sgn, .2, 1.0), (er * .085, er * .1, er * .03), V(1, 1, 1), 8, 6, 'glint'); gl.side = sgn; out.append(gl)
        return out
    def lids(s):
        """Two shells around each eye. They turn around the eye to close."""
        d = s.d; er = d['eye'][2]; up, low = d.get('open', (.42, .38)); tilt = d.get('tilt', .05); out = []; n, m = 13, 7
        for sgn in (1, -1):
            C = s.eyeAt * V(sgn, 1, 1); Rz = rot('z', sgn * tilt)
            for top in (True, False):
                edge = up if top else -low; back = 1.95 if top else -1.75; v, c = [], []
                prof = [(0, 1.015), (0, 1.075), (.035, 1.105), (.1, 1.105)] + [(q, 1.10) for q in np.linspace(.2, 1, m - 4) ** 1.0]
                for i, (q, rr) in enumerate(prof):
                    for j in range(n):
                        u = -1 + 2 * j / (n - 1); lon = u * 1.5; al = edge + (back - edge) * q
                        # the opening is an almond: lids meet nearer to the middle line at the corners
                        cen = d.get('corner', .0); al = al * (1 - (np.abs(u) ** 3) * .55 * (1 - q)) + cen * 0
                        p = V(np.sin(lon), np.cos(lon) * np.sin(al), np.cos(lon) * np.cos(al)) * er * rr; v.append(C + Rz @ p)
                        base = s.skin * V(.90, .84, .82) if q > .08 else s.skin * V(.80, .64, .60); lash = hexc('#2a1716')
                        c.append(lash if top and i < 2 else lash * .35 + base * .65 if top and i == 2 else base)
                M = Mesh(v, grid(len(prof), n, False, not top), c, 'lidU' if top else 'lidL'); M.side = sgn; M.pivot = C; M.axis = Rz @ V(1, 0, 0); out.append(M)
                if top and d.get('lash'):
                    for u, L in ((.72, .10), (.86, .13)):
                        lon = u * 1.5 * sgn; al = edge * (1 - abs(u) ** 3 * .55); p = V(np.sin(lon), np.cos(lon) * np.sin(al), np.cos(lon) * np.cos(al)) * er * 1.09; o = C + Rz @ p; w = sweep([o - V(0, 0, .02), o + V(sgn * L * .7, L * .35, .02), o + V(sgn * L * 1.2, L * 1.0, 0)], [.022, .016, .002], [.014, .012, .002], (0, 0, 1), hexc('#2a1716'), 5, 5, 'lidU'); w.side = sgn; w.pivot = C; w.axis = M.axis; out.append(w)
        return out
    def brows(s):
        d = s.d; ex, ey, er = d['eye'][:3]; b = d['brow']; col = hexc(d['hair']) * .62; out = []
        def line(sgn, dy, turn):
            pts = []
            for u in (0, .3, .65, 1):
                x = b['in'] + (b['out'] - b['in']) * u; y = b['y'] + b['arch'] * np.sin(np.pi * min(1, u * .9 + .05)) + b.get('slant', 0) * (u - .5) + dy + turn * (.5 - u) + (b.get('lop', 0) if sgn > 0 else 0)
                p = s.at(np.array(x), np.array(y)); pts.append((p + s.normal(p) * .028) * V(sgn, 1, 1))
            return pts
        T = b['thick']
        for sgn in (1, -1):
            mk = lambda dy, tn: sweep(line(sgn, dy, tn), [T * .55, T, T * .92, T * .25] if not b.get('block') else [T * .95, T, T, T * .8], [.05, .06, .055, .02], np.array([(p - s.O * V(1, 1, 1)) for p in line(sgn, dy, tn)]), col, 12, 8, 'brow')
            M = mk(0, 0); M.side = sgn
            for name, (dy, tn) in dict(smile=(.03, 0), laugh=(.07, 0), grit=(-.02, -.04), oh=(.13, .02), frown=(-.01, .06), smirk=(.09 if sgn > 0 else -.03, 0), angry=(-.055, -.17), worry=(.06, .19)).items(): M.morph[name] = mk(dy, tn).v - M.v
            out.append(M)
        return out
    def ears(s):
        d = s.d; e = d['ear']; R0 = e['size']; n, out = 28, []
        a = np.arange(n) / n * 2 * np.pi; egg = R0 * (1 + .16 * np.sin(a) - .1 * np.cos(2 * a)); tall = e.get('tall', 1.25)
        # from the back, around the rim, into the bowl
        prof = [(.3, -.20), (.62, -.17), (.90, -.09), (1.0, .0), (.97, .07), (.86, .085), (.74, .035), (.60, -.0), (.42, -.05), (.2, -.08), (.02, -.085)]
        v, c = [], []; deep = s.skin * V(.72, .46, .42); warm = s.skin * V(1.02, .84, .78)
        for r, h in prof:
            for i in range(n):
                ridge = .035 * np.exp(-(((r - .52) / .1) ** 2)) * (np.cos(a[i]) < .5); v.append(V(np.cos(a[i]) * egg[i] * r * .82, np.sin(a[i]) * egg[i] * r * tall, (h + ridge) * R0 * 1.5)); k = sm(.0, -.07, h) if r < .8 else 0; c.append(warm * (1 - k) + deep * k)
        E = Mesh(v, grid(len(prof), n, True, False), c, 'ear')
        # x of the ear points backward, its bowl looks out to the side and a little forward
        M = E.turned(np.array([[0, 0, 1], [0, 1, 0], [-1, 0, 0]], float).T.T).turned(rot('z', e.get('tip', .12))).turned(rot('y', -e.get('flare', .45)))
        p = s.hit(np.array([1., e['y'] , e.get('z', -.1)]) - s.O); M.moved(p + V(e.get('out', .05), 0, -.05)); return [M, M.mirrored()]
    def build(s):
        parts = [s.face()] + s.teeth() + s.eyes() + s.lids() + s.brows() + s.ears()
        return parts
