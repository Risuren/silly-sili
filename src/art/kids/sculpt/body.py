"""Bodies in meters: thin arms, big hands, bare toes in tsinelas, and clothes that are cut, hung on the kid and left to fall."""
import bpy, openvdb
from shapes import *
HEADK = .205
# hip: height of the hips; tor: hips to neck; sh: half the shoulders; arm: upper and lower arm; hand/foot: size; belly; limb: thickness
BUILD = {
 'totoy': dict(hip=.545, tor=.40, sh=.125, arm=(.175, .165), hand=1.25, foot=1.14, belly=0, limb=.90, head=.98, shoe='#3f8fc4', strap='#f1ece0'),
 'buboy': dict(hip=.500, tor=.43, sh=.165, arm=(.180, .165), hand=1.22, foot=1.12, belly=1, limb=1.42, head=1.0, shoe='#6a5a4c', strap='#d8c8a8'),
 'kulas': dict(hip=.680, tor=.45, sh=.150, arm=(.225, .215), hand=1.45, foot=1.32, belly=0, limb=.92, head=.97, shoe='#33405e', strap='#e4e8ee'),
 'inday': dict(hip=.560, tor=.40, sh=.140, arm=(.180, .170), hand=1.24, foot=1.12, belly=.15, limb=1.08, head=.98, shoe='#8f7ac0', strap='#efe8f4'),
 'maya': dict(hip=.600, tor=.40, sh=.122, arm=(.190, .180), hand=1.16, foot=1.05, belly=0, limb=.84, head=.99, shoe='#4fb3a4', strap='#f3ecf4'),
}
A = .84  # the arms stand out this much while the clothes are fitted
def joints(b):
    J = {}; hy, t = b['hip'], b['tor']; J['Hips'] = V(0, hy, 0); J['Chest'] = V(0, hy + t * .45, 0); J['Neck'] = V(0, hy + t, -.012); J['Head'] = V(0, hy + t + .055, -.006)
    for s, n in ((1, 'R'), (-1, 'L')):
        d = V(s * np.sin(A), -np.cos(A), 0); J['Arm' + n] = V(s * b['sh'], hy + t - .045, -.01); J['Fore' + n] = J['Arm' + n] + d * b['arm'][0]; J['Hand' + n] = J['Fore' + n] + d * b['arm'][1]
        lx = .080 + .022 * b['belly']; J['Thigh' + n] = V(s * lx, hy - .02, 0); J['Shin' + n] = V(s * (lx + .008), (hy - .02 + .07) / 2 + .01, .008); J['Foot' + n] = V(s * (lx + .014), .07, -.012)
    return J
def field_mesh(f, lo, hi, vox, tris=None):
    lo, hi = V(*lo), V(*hi); n = np.ceil((hi - lo) / vox).astype(int) + 1
    g = np.stack(np.meshgrid(*[lo[i] + np.arange(n[i]) * vox for i in range(3)], indexing='ij'), -1); d = f(g.reshape(-1, 3)).reshape(n).astype('f4')
    G = openvdb.FloatGrid(1.0); G.copyFromArray(np.clip(d / vox, -4, 4)); P, T, Q = G.convertToPolygons(0.0, 0.0); P = lo + np.asarray(P, float) * vox
    F = [tuple(int(i) for i in t) for t in T] + [tuple(int(i) for i in q) for q in Q]
    return tidy(P, F, tris)
def to_obj(P, F):
    me = bpy.data.meshes.new('t'); me.from_pydata(np.asarray(P).tolist(), [], [list(f) for f in F]); me.update(); o = bpy.data.objects.new('t', me); bpy.context.scene.collection.objects.link(o); return o
def from_obj(o):
    dg = bpy.context.evaluated_depsgraph_get(); e = o.evaluated_get(dg); me = e.to_mesh(); P = np.zeros(len(me.vertices) * 3, 'f'); me.vertices.foreach_get('co', P); F = [tuple(p.vertices) for p in me.polygons]; e.to_mesh_clear(); return P.reshape(-1, 3).astype(float), F
def drop(o): me = o.data; bpy.data.objects.remove(o); bpy.data.meshes.remove(me)
def outward(P, F, f):
    i = len(F) // 3; s = 0
    for q in F[::max(1, len(F) // 60)]: c = P[list(q)].mean(0); n = np.cross(P[q[1]] - P[q[0]], P[q[2]] - P[q[0]]); n = n / (np.linalg.norm(n) + 1e-12); s += np.sign(f((c + n * .002)[None])[0] - f((c - n * .002)[None])[0])
    return F if s > 0 else [q[::-1] for q in F]
def tidy(P, F, tris=None):
    if tris:
        o = to_obj(P, F); m = o.modifiers.new('d', 'DECIMATE'); m.ratio = min(1, tris / sum(len(f) - 2 for f in F)); P, F = from_obj(o); drop(o)
    return P, F
# ---- hands and feet
def hand_field(p, k, s):
    """A relaxed hand, hanging along -y, palm facing the body (towards -x for the right hand, s = 1), thumb in front."""
    q = p / k; q = q * V(s, 1, 1); f = box(q, (0, -.052, .004), (.0165, .040, .036), .016); f = add(f, cap(q, (0, .02, 0), (0, -.02, 0), .0165, .021), .02)
    for i, (z, L, sp) in enumerate(((.031, .058, .10), (.0095, .066, .02), (-.0125, .060, -.05), (-.0325, .046, -.14))):
        a = V(.001, -.084 + .004 * abs(i - 1), z); m = a + V(-.006, -L * .55, sp * L * .5); e = m + V(-.018, -L * .45, sp * L * .25); g = add(cap(q, a, m, .0118, .0112), cap(q, m, e, .0112, .0098), .004); f = add(f, g, .0075)
    a, m, e = V(-.006, -.028, .030), V(-.014, -.058, .060), V(-.020, -.090, .070); f = add(f, add(cap(q, a, m, .0165, .0135), cap(q, m, e, .0135, .0112), .006), .014)
    return f * k
def foot_field(p, k, s):
    """Right foot, toes along +z, the sole at y = 0: heel, a round instep and five toes, the big one on the inside."""
    q = p / k * V(s, 1, 1)
    d = add(ell(q, V(0, .024, -.028), V(.030, .028, .034)), cap(q, V(.000, .040, -.012), V(.003, .021, .072), .0285, .0275), .020)
    d = add(d, ell(q, V(.003, .015, .078), V(.044, .0165, .032)), .016)
    for x, z, r, l in ((-.027, .112, .0148, .022), (-.0045, .115, .0108, .020), (.0125, .110, .0100, .018), (.0275, .103, .0093, .016), (.0405, .094, .0088, .013)): d = add(d, cap(q, V(x * .92, .0125, z - l - .012), V(x, .0115, z), r * .96, r), .0045)
    return np.maximum(d, -q[:, 1] - .001) * k
def torso_field(p, b, J, fat=0.0):
    hy, t, B = b['hip'], b['tor'], b['belly']; q = p.copy(); q[..., 0] = np.abs(q[..., 0])
    f = ell(p, (0, hy + .02, 0), (.108 + .055 * B, .085, .080 + .035 * B)); f = add(f, ell(p, (0, hy + t * .42, .004 + .035 * B), (.092 + .085 * B, t * .36, .072 + .085 * B)), .08); f = add(f, ell(p, (0, hy + t * .72, -.005), (.100 + .05 * B, t * .27, .070 + .035 * B)), .06)
    f = add(f, cap(q, (.02, hy + t - .04, -.012), (b['sh'], hy + t - .05, -.012), .038, .034 + .01 * B), .05); f = add(f, cap(p, (0, hy + t - .05, -.012), (0, hy + t + .10, 0), .040 + .02 * B, .036 + .02 * B), .03); return f - fat
def limb_r(b): L = b['limb']; return dict(arm=(.029 * L, .025 * L, .0215 * L), leg=(.047 * L, .036 * L, .026 * L))
def arm_field(p, b, J, n):
    r = limb_r(b)['arm']; return add(cap(p, J['Arm' + n], J['Fore' + n], r[0], r[1]), cap(p, J['Fore' + n], J['Hand' + n], r[1], r[2]), .01)
def leg_field(p, b, J, n):
    r = limb_r(b)['leg']; f = add(cap(p, J['Thigh' + n], J['Shin' + n], r[0], r[1]), cap(p, J['Shin' + n], J['Foot' + n], r[1], r[2]), .012); c = (J['Shin' + n] * .62 + J['Foot' + n] * .38) + V(0, 0, -.014); return add(f, ell(p, c, (r[1] * .95, .075, r[1] * .98)), .03)
def along(p, a, b): d = b - a; return ((p - a) @ d) / (d @ d)
def limbs(b, J, skin):
    """Arms with hands, legs with feet, neck."""
    out = []; hk = b['hand']; fk = b['foot']
    for s, n in ((1, 'R'), (-1, 'L')):
        R = rot('z', s * A); H = J['Hand' + n]
        def f(p, n=n, s=s): return add(arm_field(p, b, J, n), hand_field((p - H) @ R, hk, s), .012)
        ends = np.array([J['Arm' + n], H + R @ V(0, -.17 * hk, 0)]); lo, hi = ends.min(0) - .10, ends.max(0) + .10; P, F = field_mesh(f, lo, hi, .0055, 1150); F = outward(P, F, f)
        M = Mesh(P, F, skin, 'arm' + n); u = (P - H) @ R; k = np.exp(-((u[:, 1] / hk + .150) / .022) ** 2)[:, None] * .3; warm = hexc('#d4553c'); M.c = M.c * (1 - k) + warm * k
        palm = sm(.2, -.2, 0 * u[:, 0] + (u[:, 0] * s) / .02)[:, None] * sm(-.01, -.04, u[:, 1])[:, None]; M.c = M.c * (1 + .12 * palm); out.append(M)
        Ff = J['Foot' + n]; at = V(Ff[0], .030, Ff[2]); Y = rot('y', s * .16)
        def g(p, n=n, s=s): return add(leg_field(p, b, J, n), foot_field((p - at) @ Y, fk, s), .02)
        lo, hi = V(J['Thigh' + n][0] - .13, -.01, -.13), V(J['Thigh' + n][0] + .13, J['Thigh' + n][1] + .04, .22); P, F = field_mesh(g, lo, hi, .0042, 1500); F = outward(P, F, g); M = Mesh(P, F, skin, 'leg' + n)
        k = (np.exp(-(((P - J['Shin' + n]) / V(.05, .035, .06)) ** 2).sum(1)) * (P[:, 2] > 0) * .28 + sm(.14, .17, ((P - at) @ Y)[:, 2] / fk + .035) * .25)[:, None]; M.c = M.c * (1 - k) + warm * k; out.append(M)
        # tsinelas: a foam sole and a strap
        zs = np.linspace(0, 1, 15); half = np.interp(zs, [0, .08, .3, .55, .8, .93, 1], [.018, .032, .034, .038, .049, .038, .014]); zz = -.062 + zs * .215; lo_, up_ = [], []
        ring = [(half[i] + .002, zz[i]) for i in range(15)] + [(-half[i], zz[i]) for i in range(14, -1, -1)]; v, c = [], []; sole = hexc(b['shoe']); rim = hexc(b['strap'])
        for y, k2, col in ((-.028, .97, sole * .5), (-.026, 1.03, sole * .8), (-.013, 1.05, sole * .95), (-.012, 1.05, rim), (-.0045, 1.05, rim), (-.003, 1.0, sole)): v += [V(x * k2, y, z) for x, z in ring]; c += [col] * 30
        v, c = np.array(v), np.array(c); S = Mesh(v[:90], grid(3, 30, True, True), c[:90], 'foot' + n + 'a'); S3 = Mesh(v[90:], grid(3, 30, True, True) + [tuple(range(60, 90))], c[90:], 'foot' + n + 'b')
        
        st = [sweep([(-.0150, .004, .101), (-.0140, .034, .092), (.022 * q + .000, .0515, .058), (.0355 * q + .002, .028, .020), (.041 * q + .002, .000, -.004)], [.0045, .0075, .0115, .0105, .0085], [.004, .0045, .0045, .0045, .004], (0, 1, .2), rim, 12, 6, 'foot' + n + 'b') for q in (1, -1)]
        for m in [S, S3] + st: m.v = (m.v * V(s, 1, 1) * fk) @ Y.T + at; m.v[:, 1] = np.maximum(m.v[:, 1], 0); m.f = m.f if s > 0 else [x[::-1] for x in m.f]; out.append(m)
    top = b['hip'] + b['tor']; nk = lambda p: np.maximum(add(cap(p, J['Chest'] + V(0, .06, -.01), J['Head'] + V(0, .06, 0), .042 + .02 * b['belly'], .035 + .022 * b['belly']), torso_field(p, b, J, -.012), .02), (top - .115) - p[:, 1])
    P, F = field_mesh(nk, V(-.26, top - .14, -.16), V(.26, J['Head'][1] + .09, .20), .014, 300); M = Mesh(P, outward(P, F, nk), skin, 'neck'); k = sm(top + .0, top + .07, P[:, 1])[:, None]; M.c = M.c * (1 - .16 * k); out.append(M)
    return out
def collider(b, J, over=None):
    def f(p):
        g = torso_field(p, b, J)
        if over is not None: g = np.minimum(g, over(p) - .006)
        for n in 'RL': g = add(g, arm_field(p, b, J, n), .03); g = add(g, leg_field(p, b, J, n), .03)
        return g
    P, F = field_mesh(f, V(-.62, -.01, -.24), V(.62, J['Head'][1] + .05, .28), .013); return P, outward(P, F, f)
# ---- clothes
def loops(F):
    nxt = {}; E = {(a, b) for f in F for a, b in zip(f, f[1:] + f[:1])}
    for a, b in E:
        if (b, a) not in E: nxt[a] = b
    out, left = [], set(nxt)
    while left:
        i = left.pop(); L = [i]; j = nxt[i]
        while j != i and j in left: left.discard(j); L.append(j); j = nxt[j]
        out.append(L)
    return out
def clip(P, F, rim):
    """Keep the squares inside every rim, then pull the cut edge exactly onto its line."""
    g = rim(P).min(0); F = [f for f in F if np.mean(g[list(f)]) > 0]
    for _ in range(4):  # no loose corners
        cnt = {}
        for f in F:
            for a, b in zip(f, f[1:] + f[:1]): cnt[(a, b)] = 1
        F = [f for f in F if sum((b, a) not in cnt for a, b in zip(f, f[1:] + f[:1])) < 2 or len(f) == 3 and 0]
    used = sorted({i for f in F for i in f}); m = {o: i for i, o in enumerate(used)}; P = P[used].copy(); F = [tuple(m[i] for i in f) for f in F]; e = 1e-3
    big = [L for L in loops(F) if len(L) > 8]
    for L in big:
        L = np.array(L); which = np.bincount(np.abs(rim(P[L])).argmin(0)).argmax()
        for _ in range(14):
            q = P[L]; q = q * .4 + .3 * (np.roll(q, 1, 0) + np.roll(q, -1, 0)); G = np.stack([(rim(q + V(*d) * e)[which] - rim(q - V(*d) * e)[which]) / (2 * e) for d in ((1,0,0),(0,1,0),(0,0,1))], 1)
            P[L] = q - G * (rim(q)[which] / np.maximum((G ** 2).sum(1), 1e-3))[:, None]
    nb = [set() for _ in P]; edge = {i for L in big for i in L}
    for f in F:
        for a, b in zip(f, f[1:] + f[:1]): nb[a].add(b); nb[b].add(a)
    close = {j for i in edge for j in nb[i]} - edge; close |= {j for i in close for j in nb[i]} - edge
    for _ in range(8):
        for i in close: P[i] = P[i] * .4 + .6 * P[list(nb[i])].mean(0)
    return P, F
def sew(P, F, pin, body, frames=34, shrink=0., stiff=(12, .35), air=1.):
    """Let the cloth fall on the kid."""
    s = bpy.context.scene; s.gravity = (0, -9.81, 0); o = to_obj(P, F); vg = o.vertex_groups.new(name='pin')
    for i, w in enumerate(pin):
        if w > .01: vg.add([i], float(min(1, w)), 'REPLACE')
    B = to_obj(*body); c = B.modifiers.new('c', 'COLLISION'); B.collision.thickness_outer = .006; B.collision.cloth_friction = 12
    m = o.modifiers.new('cloth', 'CLOTH'); q = m.settings; q.quality = 7; q.mass = .25; q.tension_stiffness = q.compression_stiffness = stiff[0]; q.shear_stiffness = stiff[0] * .6; q.bending_stiffness = stiff[1]; q.air_damping = air; q.vertex_group_mass = 'pin'; q.pin_stiffness = 1.; q.shrink_min = shrink
    m.collision_settings.distance_min = .006; m.collision_settings.collision_quality = 3; m.collision_settings.use_self_collision = True; m.collision_settings.self_distance_min = .005; m.point_cache.frame_start = 1; m.point_cache.frame_end = frames; s.frame_start = 1; s.frame_end = frames
    for f in range(1, frames + 1): s.frame_set(f)
    sm_ = o.modifiers.new('s', 'SMOOTH'); sm_.factor = .5; sm_.iterations = 3; P2, F2 = from_obj(o); drop(o); drop(B); s.frame_set(1); return P2, F2

# hem: how far the shirt hangs below the hips; wide: how loose; sleeve: 0 for a sando, else how far down the upper arm; leg: how far down the shorts go (0 hip, 1 ankle)
WEAR = {
 'totoy': dict(shirt='#efe9dc', trim='#3f8fc4', hem=.050, wide=.034, flare=.040, sleeve=0, scoop=.075, short='#3f7a68', cuff='#e9efe4', leg=.56, slack=.040),
 'buboy': dict(shirt='#4f9fae', trim='#2f6d80', hem=.040, wide=.026, flare=.022, sleeve=.80, scoop=.03, short='#8f8068', cuff='#76684f', leg=.60, slack=.042),
 'kulas': dict(shirt='#4a68b0', trim='#eef0f4', hem=.095, wide=.050, flare=.050, sleeve=0, scoop=.085, short='#3b4058', cuff='#eef0f4', leg=.72, slack=.058, stripe=True),
 'inday': dict(shirt='#a98bd0', trim='#f3ecf4', hem=.020, wide=.036, flare=.045, sleeve=.80, scoop=.03, short='#5b7eb4', cuff='#a9c2e4', leg=.55, slack=.050, bands='#f3ecf4'),
 'maya': dict(shirt='#e79ab4', trim='#fbeff0', hem=.015, wide=.026, flare=.055, sleeve=.62, scoop=.045, short='#6a5f96', cuff='#8a80b8', leg=.44, slack=.040),
}
def shirt(b, w, J, body, sleeves=True):
    hy, t, B = b['hip'], b['tor'], b['belly']; lo_y = hy - w['hem']; top = hy + t
    def f(p, sleeves=True):
        q = p.copy(); down = sm(top - .12, lo_y, p[:, 1]); g = torso_field(q, b, J) - .014 - w['wide'] * (.35 + .65 * down) - w['flare'] * down ** 2 * .7
        rx = b['sh'] * .80 + .03 + w['wide'] + w['flare'] * down * .8 + .055 * B; rz = .085 + w['wide'] + w['flare'] * down * .7 + .095 * B; tube = (np.sqrt((p[:, 0] / rx) ** 2 + ((p[:, 2] - .03 * B * down) / rz) ** 2) - 1) * np.minimum(rx, rz); g = add(g, np.maximum(tube, p[:, 1] - (top - .13)), .05)
        if w['sleeve'] and sleeves:
            for n in 'RL': d = J['Fore' + n] - J['Arm' + n]; g = add(g, cap(p, J['Arm' + n] - d * .1, J['Arm' + n] + d * 1.25, .050 + .012 * B, .066 + w['wide'] * .5 + .012 * B), .045)
        return g
    P, F = field_mesh(f, V(-.42, lo_y - .06, -.30), V(.42, top + .06, .34), .0185); F = outward(P, F, f)
    def rim(P):
        ax = np.abs(P[:, 0]); neck = np.linalg.norm((P - V(0, top + .012, .020)) / V(.078 + .02 * B, .030 + w['scoop'], .085 + .02 * B), axis=1) - 1; g = [P[:, 1] - lo_y - .010 * np.cos(P[:, 0] * 9), neck * .07]
        if w['sleeve']:
            flat = f(P, False)
            for n in 'RL': d = J['Fore' + n] - J['Arm' + n]; u = along(P, J['Arm' + n], J['Fore' + n]); g.append(np.where(np.sign(P[:, 0]) == np.sign(d[0]), np.maximum((w['sleeve'] - u) * np.linalg.norm(d), .018 + .034 * (B > .5) - flat), 1.))
        else: g.append((np.linalg.norm((np.stack([ax, P[:, 1], P[:, 2]], 1) - V(b['sh'] + .045, top - .095, -.01)) / V(.062, .105, .20), axis=1) - 1) * .07)
        return np.array(g)
    P, F = clip(P, F, rim); R0 = rim(P); pin = sm(top - .075, top - .035, P[:, 1]) * (np.abs(P[:, 0]) < b['sh'] + .02); P2, F2 = sew(P, F, pin, body, 46, -.055, (14, w.get('stiff', .8)))
    return P2, F2, R0, P
def shorts(b, w, J, body):
    hy = b['hip']; B = b['belly']; Y = lambda u: J['ThighR'][1] * (1 - u) + J['FootR'][1] * u; low = Y(w['leg']); ws = hy + .055
    def f(p):
        g = ell(p, (0, hy - .01, .01 * B), (.118 + .062 * B + w['slack'] * .15, .125, .088 + .05 * B + w['slack'] * .15))
        for s, n in ((1, 'R'), (-1, 'L')): r = limb_r(b)['leg'][0]; a = J['Thigh' + n]; g = add(g, cap(p, a, V(a[0] + s * (.012 + w['slack'] * .45), low - .05, .004), r + w['slack'] * .7, r + w['slack'] * 1.12), .025)
        return cut(g, box(p, (0, low - .1, 0), (.007, J['ThighR'][1] - low + .035, .4), .006), .018)
    P, F = field_mesh(f, V(-.32, low - .09, -.24), V(.32, ws + .05, .26), .0185); F = outward(P, F, f); rim = lambda P: np.array([P[:, 1] - low, ws - P[:, 1]]); P, F = clip(P, F, rim); R0 = rim(P)
    P2, F2 = sew(P, F, sm(ws - .055, ws - .02, P[:, 1]), body, 36, -.045, (16, 1.2)); return P2, F2, R0, P, f
def finish(P, F, R0, rest, base, trim, wide, tris, tag, paint=None, skip=()):
    """Cloth, plus a rolled hem of its own along every cut edge."""
    base, trim = hexc(base), hexc(trim); N = np.zeros_like(P); nb = [set() for _ in P]
    for f in F:
        n = np.cross(P[f[1]] - P[f[0]], P[f[2]] - P[f[0]]); N[list(f)] += n
        for a, b in zip(f, f[1:] + f[:1]): nb[a].add(b); nb[b].add(a)
    N = norm(N); c = np.tile(base, (len(P), 1)); M = Mesh(P, F, c, tag); M.rest = rest; out = [M]
    for L in loops(F):
        if len(L) < 9: continue
        L = np.array(L); which = np.bincount(np.abs(R0[:, L]).argmin(0)).argmax()
        if which in skip: continue
        q, n = P[L], N[L]; n = norm(n + np.roll(n, 1, 0) + np.roll(n, -1, 0)); T = norm(np.roll(q, -1, 0) - np.roll(q, 1, 0)); A_ = norm(np.cross(n, T)); inn = np.array([P[list(nb[i])].mean(0) - P[i] for i in L]); A_ = A_ * np.sign((A_ * inn).sum() + 1e-9)
        prof = [(1.0, .0005), (.96, .0045), (.5, .0065), (.08, .005), (-.10, .0), (.0, -.005), (.6, -.007), (1.6, -.009)]; v = np.concatenate([q + A_ * a * wide + n * h for a, h in prof]); k = len(L); fc = grid(len(prof), k, True, False)
        cc = np.concatenate([np.tile(trim * x, (k, 1)) for x in (.72, .95, 1, 1, .9, .6, .45, .35)]); H = Mesh(v, fc, cc, tag + 'Trim'); H.rest = np.tile(rest[L], (len(prof), 1)); f0 = fc[k * 2]; nn = np.cross(v[f0[1]] - v[f0[0]], v[f0[2]] - v[f0[0]])
        if nn @ n[0] < 0: H.f = [f[::-1] for f in H.f]
        out.append(H)
    return out
def thin(M, tris):
    """Fewer triangles, colors and extras taken from the nearest old point."""
    n = sum(len(f) - 2 for f in M.f)
    if n <= tris: return M
    P, F = tidy(M.v, M.f, tris); from mathutils.kdtree import KDTree
    T = KDTree(len(M.v)); [T.insert(p, i) for i, p in enumerate(M.v)]; T.balance(); idx = np.array([T.find(p)[1] for p in P]); R = Mesh(P, F, M.c[idx], M.tag); R.src = idx
    if hasattr(M, 'rest'):  # exact spots on the cloth, so that prints have straight edges
        from mathutils.bvhtree import BVHTree; from mathutils.interpolate import poly_3d_calc; from mathutils import Vector
        vs = [Vector(p) for p in M.v]; B_ = BVHTree.FromPolygons(vs, [list(f) for f in M.f]); R.rest = np.zeros_like(P)
        for i, p in enumerate(P): h = B_.find_nearest(Vector(p)); f = M.f[h[2]]; w = poly_3d_calc([vs[j] for j in f], h[0]); R.rest[i] = sum(M.rest[j] * k for j, k in zip(f, w))
    return R
def dress(name, b, w, J):
    body = collider(b, J); P, F, R, r0, over = shorts(b, w, J, body); hy, t = b['hip'], b['tor']
    sh = finish(P, F, R, r0, w['short'], w['cuff'], .016, 1500, 'shorts', skip=(1,))
    P, F, R, r0 = shirt(b, w, J, collider(b, J, lambda p: np.maximum(over(p), hy - w['hem'] - .10 - p[:, 1]))); return finish(P, F, R, r0, w['shirt'], w['trim'], .013, 2300, 'shirt') + sh
