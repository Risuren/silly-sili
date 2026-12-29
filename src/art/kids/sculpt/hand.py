"""The Taya's own right hand, as the Taya sees it: every finger with three joints. The left one is its mirror image.
Wrist at 0, fingers toward -z, back of the hand up, thumb to the left, forearm toward +z. blender -b --python hand.py -- out.bin"""
import bpy, sys, json, struct, math, numpy as np
from mathutils import Vector, Matrix; from mathutils.bvhtree import BVHTree
out = sys.argv[sys.argv.index('--') + 1]; V = lambda *a: np.array(a, float); norm = lambda v: v / np.linalg.norm(v)
sm = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
bones = [dict(up=-1, at=V(0, 0, 0), R=np.eye(3)), dict(up=-1, at=V(0, 0, 0), R=np.eye(3))]  # 0 forearm, 1 hand
# A child's hand: short soft fingers, thinner than the space between their joints, so that nothing grows together
K = [((-.0322, .0016, -.0765), (.0405, .0245, .0185), .0114, .30), ((-.0108, .0030, -.0795), (.0430, .0265, .0195), .0117, .085), ((.0108, .0020, -.0765), (.0405, .0248, .0188), .0113, -.135), ((.0312, -.0008, -.0700), (.0325, .0190, .0165), .0102, -.38)]
chains = []
def chain(base, R, lens, r):
    p, up, c = V(*base), 1, []
    for i, l in enumerate(lens):
        q = p + R @ V(0, 0, -l); bones.append(dict(up=up, at=p.copy(), R=R)); up = len(bones) - 1
        c.append((up, p.copy(), q.copy(), r * (1 - .045 * i), r * (1 - .045 * (i + 1)))); p = q
    chains.append((c, R))
for b, l, r, yaw in K: c, s = math.cos(yaw), math.sin(yaw); chain(b, V((c, 0, s), (0, 1, 0), (-s, 0, c)).reshape(3, 3), l, r)
d = norm(V(-.70, -.20, -.68)); f = V(.62, -.55, -.25); f = norm(f - d * (f @ d)); z, y = -d, -f; chain((-.024, -.010, -.018), np.stack([np.cross(y, z), y, z], 1), (.0420, .0290, .0205), .0142)
# --- the shape as a distance: how far a point is from the skin. Parts flow into each other over the width k
def smin(a, b, k): h = np.maximum(k - np.abs(a - b), 0) / k; return np.minimum(a, b) - h * h * h * k / 6
def cone(P, a, b, ra, rb):
    d = b - a; t = np.clip(((P - a) @ d) / (d @ d), 0, 1); return np.linalg.norm(P - a - t[:, None] * d, axis=1) - (ra + (rb - ra) * t)
curve = lambda z, xs, ys: np.interp(z, np.linspace(xs[0], xs[-1], 200), np.convolve(np.pad(np.interp(np.linspace(xs[0], xs[-1], 200), xs, ys), 12, mode='edge'), np.ones(25) / 25, 'valid'))
def arm(z): return curve(z, (.022, .06, .115, .20), (.0308, .0338, .0392, .0450)), curve(z, (.022, .06, .115, .20), (.0228, .0275, .0342, .0412))
def dist(P):
    x, y, z = P[:, 0], P[:, 1], P[:, 2]
    # palm, wrist and arm are one soft tube: flat and wide at the knuckles, round at the arm
    zs = (-.10, -.078, -.050, -.022, .004, .022, .06, .115, .20, .30, .44)
    w = curve(z, zs, (.0415, .0425, .0412, .0368, .0318, .0308, .0338, .0392, .0450, .0482, .0495)); h = curve(z, zs, (.0105, .0128, .0152, .0182, .0212, .0228, .0275, .0342, .0412, .0450, .0465)); p = curve(z, zs, (2.7, 2.7, 2.6, 2.4, 2.2, 2.1, 2, 2, 2, 2, 2))
    X, Y = np.abs(x) / w + 1e-6, np.abs(y - .0008) / h + 1e-6; k = (X ** p + Y ** p) ** (1 / p); gx = (X / k) ** (p - 1) / w; gy = (Y / k) ** (p - 1) / h; body = (k - 1) / np.hypot(gx, gy) * np.clip(k, .3, 1)
    front = -.0885 + .0040 * (np.abs(x + .008) / .03) ** 2; e = .010; qa, qb = body + e, front - z + e; d = np.hypot(np.maximum(qa, 0), np.maximum(qb, 0)) + np.minimum(np.maximum(qa, qb), 0) - e
    d = smin(d, cone(P, V(-.016, -.0070, -.012), V(-.0335, -.0085, -.0380), .0168, .0146), .022)  # ball of the thumb
    d = smin(d, cone(P, V(.021, -.0045, -.012), V(.0285, -.0030, -.054), .0145, .0128), .020)
    d = smin(d, cone(P, V(-.026, -.0050, -.0680), V(.026, -.0055, -.0640), .0100, .0094), .016)  # soft pad under the fingers
    fingers = None
    for i, (c, R) in enumerate(chains):
        one = None
        for j, (_, a, b, ra, rb) in enumerate(c):
            e = cone(P, a, b, ra, rb)
            pad = np.linalg.norm((P - (a + b) / 2 - R @ V(0, -ra * .14, 0)) @ R / V(1, 1, 1.5), axis=1) - ra * .92  # soft underside
            e = smin(e, pad, .007); one = e if one is None else smin(one, e, .005)
        if i == 4: d = smin(d, one, .017)
        else: fingers = one if fingers is None else smin(fingers, one, .0022)
    return smin(d, fingers, .0075)
def field(P): return np.concatenate([dist(p) for p in np.array_split(P, max(1, len(P) // 400000))])
def surface(lo, hi, s):  # one point in every cell the skin passes through, joined to its neighbours
    ax = [np.arange(l, h, s) for l, h in zip(lo, hi)]; n = [len(a) for a in ax]; G = field(np.stack(np.meshgrid(*ax, indexing='ij'), -1).reshape(-1, 3)).reshape(n); inside = G < 0
    cell = np.zeros([k - 1 for k in n], int); acc = np.zeros([k - 1 for k in n] + [3]); cnt = np.zeros([k - 1 for k in n]); quads = []
    for axis in range(3):
        o = [i for i in range(3) if i != axis]; A = np.moveaxis(G, axis, 0); I = np.moveaxis(inside, axis, 0); hit = np.argwhere(I[:-1] != I[1:]); u, v, w_ = hit.T; keep = (v > 0) & (w_ > 0) & (v < n[o[0]] - 1) & (w_ < n[o[1]] - 1); hit = hit[keep]; u, v, w_ = hit.T
        g0, g1 = A[u, v, w_], A[u + 1, v, w_]; t = g0 / (g0 - g1); at = np.zeros((len(hit), 3)); at[:, axis] = u + t; at[:, o[0]] = v; at[:, o[1]] = w_; four = []
        for dv, dw in ((0, 0), (-1, 0), (-1, -1), (0, -1)):
            c = np.zeros((len(hit), 3), int); c[:, axis] = u; c[:, o[0]] = v + dv; c[:, o[1]] = w_ + dw; np.add.at(acc, tuple(c.T), at); np.add.at(cnt, tuple(c.T), 1); four.append(c)
        flip = (g0 < 0) ^ (axis == 1); quads.append((np.stack(four, 1), flip))
    ids = np.argwhere(cnt > 0); num = -np.ones(cnt.shape, int); num[tuple(ids.T)] = np.arange(len(ids)); pts = acc[tuple(ids.T)] / cnt[tuple(ids.T)][:, None] * s + V(*lo); F = []
    for q, flip in quads: f = num[q[..., 0], q[..., 1], q[..., 2]]; F.append(np.where(flip[:, None], f, f[:, ::-1]))
    return pts, np.concatenate(F)
vs, fs = surface((-.118, -.062, -.20), (.075, .062, .424), .00125)
bm = bpy.data.meshes.new('m'); bm.from_pydata(vs.tolist(), [], fs.tolist()); o = bpy.data.objects.new('hand', bm); bpy.context.collection.objects.link(o); bpy.context.view_layer.objects.active = o; o.select_set(True)
m = o.modifiers.new('s', 'SMOOTH'); m.factor = .5; m.iterations = 2
bpy.ops.object.modifier_apply(modifier='s')
fine = len(o.data.polygons); m = o.modifiers.new('d', 'DECIMATE'); m.ratio = 7000 / (2 * fine); bpy.ops.object.modifier_apply(modifier='d')
def slope(P): e = .0006; g = np.stack([field(P + V(*ax) * e) - field(P - V(*ax) * e) for ax in np.eye(3)], 1); return g / (np.linalg.norm(g, axis=1)[:, None] + 1e-12)
bm = o.data; bm.calc_loop_triangles(); P = np.array([v.co[:] for v in bm.vertices]); T = np.array([t.vertices[:] for t in bm.loop_triangles]); N = slope(P)
if (np.cross(P[T[:, 1]] - P[T[:, 0]], P[T[:, 2]] - P[T[:, 0]]) * N[T[:, 0]]).sum() < 0: T = T[:, ::-1]
# --- which joint moves which skin
segs = [(i, a, b, r) for c, _ in chains for i, a, b, r, _ in c]
def weights(P):
    W = np.zeros((len(P), len(bones))); best = np.full(len(P), 1e9); who = np.zeros(len(P), int); along = np.zeros(len(P))
    for k, (c, R) in enumerate(chains):
        a, b = c[0][1], c[-1][2]; d = norm(b - a); L = np.linalg.norm(b - a); t = (P - a) @ d; far = np.linalg.norm(P - a - np.clip(t, 0, L)[:, None] * d, axis=1) / c[0][3]; hit = far < best; best[hit] = far[hit]; who[hit] = k; along[hit] = t[hit]
    fore = sm(-.004, .030, P[:, 2])
    for k, (c, R) in enumerate(chains):
        me = who == k; l1 = np.linalg.norm(c[0][2] - c[0][1]); l2 = np.linalg.norm(c[1][2] - c[1][1]); w = .0085; thumb = k == 4
        s0 = sm(-.012, .012, along) if not thumb else sm(-.004, .024, along); s1 = sm(l1 - w, l1 + w, along); s2 = sm(l1 + l2 - w, l1 + l2 + w, along)
        s0 = s0 * (sm(2.6, 1.7, best) if thumb else 1)
        for j, x in enumerate((s0 * (1 - s1), s0 * s1 * (1 - s2), s0 * s2)): W[me, c[j][0]] = x[me]
    W[:, 1] = 1 - W.sum(1); W[:, 0] = fore; W[:, 1:] *= (1 - fore)[:, None]; return W, who, along
W, who, along = weights(P)
pairs = np.unique(np.sort(np.concatenate([T[:, [0, 1]], T[:, [1, 2]], T[:, [2, 0]]]), 1), axis=0); deg = np.bincount(pairs.ravel(), minlength=len(P))[:, None]
for _ in range(2): S = np.zeros_like(W); np.add.at(S, pairs[:, 0], W[pairs[:, 1]]); np.add.at(S, pairs[:, 1], W[pairs[:, 0]]); W = W * .5 + S / deg * .5
# --- soft shade, warm knuckles and fingertips
tree = BVHTree.FromPolygons([tuple(p) for p in P], [tuple(t) for t in T]); rng = np.random.default_rng(3); rays = rng.normal(size=(70, 3)); rays /= np.linalg.norm(rays, axis=1)[:, None]
ao = np.array([np.mean([0 if tree.ray_cast(Vector(p + n * .0012), Vector(r if r @ n > 0 else -r), .07)[0] is not None else 1 for r in rays]) for p, n in zip(P, N)])
col = np.tile(V(.5, .5, .5), (len(P), 1))
def blush(at, r, c):
    k = np.exp(-(np.linalg.norm(P - at, axis=1) / r) ** 2)[:, None]; col[:] = col * (1 - k) + V(*c) * k
for c, R in chains:
    blush(c[0][1] + R @ V(0, c[0][3], 0), .010, (.525, .470, .460)); blush(c[-1][2], .013, (.535, .480, .475))
palm = sm(-.2, -.8, N[:, 1])[:, None] * (1 - W[:, :1]); col[:] = col * (1 - palm) + col * V(1.10, 1.02, 1.0) * palm
part = np.ones(len(P))
def add(p, t, n, c, a, k, w):
    global P, T, N, col, ao, part, W
    T = np.vstack([T, np.array(t) + len(P)]); P = np.vstack([P, p]); N = np.vstack([N, n]); col = np.vstack([col, np.tile(V(*c), (len(p), 1)) if np.ndim(c) == 1 else c]); ao = np.append(ao, a if np.ndim(a) else np.full(len(p), a)); part = np.append(part, np.full(len(p), k)); W = np.vstack([W, w])
def grid(nu, nv, wrap): return [t for i in range(nu - 1) for j in range(nv - (0 if wrap else 1)) for a, b, c, d in [(i * nv + j, i * nv + (j + 1) % nv, (i + 1) * nv + (j + 1) % nv, (i + 1) * nv + j)] for t in ((a, b, c), (a, c, d))]
def normals(p, t):
    n = np.zeros_like(p); t = np.array(t); f = np.cross(p[t[:, 1]] - p[t[:, 0]], p[t[:, 2]] - p[t[:, 0]]); [np.add.at(n, t[:, i], f) for i in range(3)]; return n / (np.linalg.norm(n, axis=1)[:, None] + 1e-12)
# nails, lying on the skin
base = BVHTree.FromPolygons([tuple(p) for p in P], [tuple(t) for t in T])
for c, R in chains:
    i, a, b, ra, rb = c[-1]; long, wide = ra * .50, ra * .60; q, tilt = [], []
    for u in np.linspace(0, 1, 6):
        for x in np.linspace(-1, 1, 7):
            r = 1 - .28 * (2 * u - 1) ** 4; at = b + R @ V(x * wide * r, .03, ra * .62 - long * 2 * u + .0045 * (1 - x * x) * (1 if u < .2 else -1 if u > .8 else 0) * .5); h = base.ray_cast(Vector(at), Vector(-R[:, 1]))[0]; q.append(np.array(h) + R[:, 1] * (.0009 - .0009 * abs(x) ** 4) if h is not None else b + R @ V(x * wide * r, rb * .55, -rb * .7))
    q = np.array(q); t = grid(6, 7, False); n = normals(q, t); 
    if (n @ R[:, 1]).mean() < 0: t = [(x, z, y) for x, y, z in t]; n = -n
    w = np.zeros((len(q), len(bones))); w[:, i] = 1; add(q, t, n, (.62, .70, .86), 1.0, 1, w)
# the red bandana, tied round the wrist side of the forearm, with its knot and two tails
nu, nv = 9, 40; q, sh = [], []
for i in range(nu):
    for j in range(nv):
        x = 2 * math.pi * j / nv; k = i / (nu - 1); zed = .066 + .044 * k * (1 - .16 * math.cos(x - 1)) + .0025 * math.sin(2 * x + 1); puff = .0022 + .0042 * math.sin(math.pi * k) ** .5 + .0010 * math.sin(k * 13 + math.sin(x + .5)); aw, ah = [float(v[0]) for v in arm(np.array([zed]))]; q.append((math.cos(x) * (aw + puff), math.sin(x) * (ah + puff), zed)); sh.append(.80 + .20 * (.5 + .5 * math.sin(k * 13 + 1.0 * math.sin(x + .5))))
q = np.array(q); t = grid(nu, nv, True); n = normals(q, t); out_ = q * V(1, 1, 0)
if (n * out_).sum() < 0: t = [(x, z, y) for x, y, z in t]; n = -n
F = lambda k: np.eye(len(bones))[np.zeros(k, int)]; add(q, t, n, np.array(sh)[:, None] * V(1, 1, 1), .85, 13, F(len(q)))
def blob(c, s, nu=8, nv=12):
    q = np.array([V(math.sin(a) * math.cos(b), math.cos(a), math.sin(a) * math.sin(b)) * V(*s) + V(*c) for a in np.linspace(.001, math.pi - .001, nu) for b in np.linspace(0, 2 * math.pi, nv, endpoint=False)]); t = grid(nu, nv, True); n = normals(q, t)
    if (n * (q - V(*c))).sum() < 0: t = [(x, z, y) for x, y, z in t]; n = -n
    add(q, t, n, (.92, .92, .92), .9, 13, F(len(q)))
ang = 1.0; kn = V(math.cos(ang) * .0470, math.sin(ang) * .0420, .088); blob(kn, (.0085, .0075, .0095))
for s in (-1, 1):
    q = []
    for i in range(7):
        k = i / 6; c = kn + V(.012 * k + .010 * k * k, .012 * k - .020 * k * k, s * (.004 + .036 * k)); wd = .0045 + .0105 * k ** .7 * (1 if k < .95 else .6)
        for x in (-1, -.33, .33, 1): q.append(c + V(-.35 * x * wd, x * wd * .5, x * wd * .9 * s) + V(0, .0018 * math.sin(k * 7 + x * 2), 0))
    q = np.array(q); t = grid(7, 4, False); n = normals(q, t); add(q, t, n, (.86, .86, .86), .85, 13, F(len(q)))
# --- pack
idx = np.argsort(-W, 1)[:, :4]; w = np.take_along_axis(W, idx, 1); w = np.round(w / w.sum(1)[:, None] * 255).astype(int); w[:, 0] += 255 - w.sum(1)
blob_, head = b'', dict(bones=[], mesh=dict(count=len(P)))
def put(name, a, t):
    global blob_
    while len(blob_) % 4: blob_ += b'\0'
    a = np.asarray(a).ravel().astype(t); head['mesh'][name] = [len(blob_), len(a)]; blob_ += a.tobytes()
i16 = lambda x, s: np.clip(np.round(x / s * 32767), -32767, 32767)
put('pos', i16(P, 2.2), '<i2'); put('nor', np.clip(np.round(N * 127), -127, 127), 'i1'); put('col', np.clip(np.round(np.c_[col, ao] * 255), 0, 255), 'u1'); put('part', part, 'u1'); put('rest', i16(P, 1.5), '<i2'); put('skin', idx, 'u1'); put('weight', w, 'u1'); put('index', T, '<u2')
for b in bones: q = Matrix(b['R'].tolist()).to_quaternion(); head['bones'].append(dict(up=b['up'], at=[round(float(x), 5) for x in b['at']], turn=[q.x, q.y, q.z, q.w]))
j = json.dumps(head, separators=(',', ':')).encode(); j += b' ' * (-len(j) % 4); open(out, 'wb').write(b'KID1' + struct.pack('<I', len(j)) + j + blob_); print('hand', len(P), 'points', len(T), 'triangles', len(blob_) + len(j), 'bytes')

if len(sys.argv) > sys.argv.index('--') + 2:  # a picture from four sides
    scene = bpy.context.scene; me = bpy.data.meshes.new('p'); me.from_pydata(P.tolist(), [], T.tolist()); o2 = bpy.data.objects.new('p', me); o.hide_render = True; bpy.context.collection.objects.link(o2); me.normals_split_custom_set_from_vertices(N.tolist()); ca = me.color_attributes.new('c', 'FLOAT_COLOR', 'POINT')
    for i in range(len(P)): k = col[i] * 1.5 * (V(1, .72, .58) if part[i] < 10 else V(.9, .12, .1)); ca.data[i].color = (*k, 1)
    me.color_attributes.active_color = ca
    for x in list(bpy.data.objects):
        if x.type in ('LIGHT',) or x.name == 'Cube': bpy.data.objects.remove(x)
    scene.render.engine = 'BLENDER_WORKBENCH'; sh_ = scene.display.shading; sh_.light = 'STUDIO'; sh_.color_type = 'VERTEX'; sh_.show_cavity = False; scene.render.resolution_x, scene.render.resolution_y = 560, 760
    cam = bpy.data.objects.new('c', bpy.data.cameras.new('c')); cam.data.clip_start = .01; bpy.context.collection.objects.link(cam); scene.camera = cam; cam.data.type = 'ORTHO'; cam.data.ortho_scale = .34
    for i, d_ in enumerate((V(0, 1, .001), V(0, -1, .001), V(-1, .25, 0), V(-.4, .7, -.6))):
        d_ = norm(d_); c_ = V(-.008, 0, -.02); back = Vector(d_); up_ = Vector((0, 0, -1)); r_ = up_.cross(back).normalized(); u_ = back.cross(r_); cam.matrix_world = Matrix.Translation(Vector(c_ + d_)) @ Matrix((r_, u_, back)).transposed().to_4x4(); scene.render.filepath = sys.argv[-1] + f'{i}.png'; bpy.ops.render.render(write_still=True)
