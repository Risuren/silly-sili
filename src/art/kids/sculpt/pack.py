"""Bones, bandanas, soft shade in the corners, a light version for far away, and one small file per kid."""
import sys, os, pickle, json, struct; sys.path.insert(0, os.getcwd()); sys.dont_write_bytecode = True
import bpy, body as B
from shapes import *; from head import Head, FACES; from cast import CAST
from mathutils.bvhtree import BVHTree; from mathutils import Vector
BONES = 'Hips Chest Head Hair ArmL ArmR ForeL ForeR HandL HandR ThighL ThighR ShinL ShinR FootL FootR EyeL EyeR LidUL LidUR LidLL LidLR Tail HemF HemB HemL HemR ShortL ShortR Knot GripL GripR'.split(); I = {n: i for i, n in enumerate(BONES)}
UP = dict(Chest='Hips', Head='Chest', Hair='Head', ArmL='Chest', ArmR='Chest', ForeL='ArmL', ForeR='ArmR', HandL='ForeL', HandR='ForeR', ThighL='Hips', ThighR='Hips', ShinL='ThighL', ShinR='ThighR', FootL='ShinL', FootR='ShinR', EyeL='Head', EyeR='Head', LidUL='Head', LidUR='Head', LidLL='Head', LidLR='Head', Tail='Head', HemF='Hips', HemB='Hips', HemL='Hips', HemR='Hips', ShortL='ThighL', ShortR='ThighR', Knot='Head', GripL='HandL', GripR='HandR')
PART = dict(plain=0, skin=1, hair=2, shirt=3, shirtTrim=4, shorts=5, shortsTrim=6, shoe=7, strap=8, tie=9, band=10, eye=11, teeth=12)
def W(n, **k):
    w = np.zeros((n, 32)); 
    for b, v in k.items(): w[:, I[b]] += v
    return w
def rig(name, D):
    b, J = B.BUILD[name], D['J']; hy, t = b['hip'], b['tor']; at, k = D['at'], D['k']; world, down = {}, {}
    pos = {n: J[n] for n in ('Hips', 'Chest', 'Head') + tuple(a + s for a in ('Arm', 'Fore', 'Hand', 'Thigh', 'Shin', 'Foot') for s in 'LR')}
    for s, n in ((-1, 'L'), (1, 'R')):
        eye = [m for m in D['head'] if m.tag == 'lidU' and m.side == s][0]; pos['Eye' + n] = pos['LidU' + n] = pos['LidL' + n] = eye.pivot; pos['Short' + n] = J['Thigh' + n]; pos['Grip' + n] = J['Hand' + n] + rot('z', s * B.A) @ V(0, -.082 * b['hand'], 0)
    waist = V(0, hy + t * .42, 0); 
    for h in ('HemF', 'HemB', 'HemL', 'HemR'): pos[h] = waist
    top = max((m for m in D['head'] if m.tag == 'hair'), key=lambda m: m.v[:, 1].max()); pos['Hair'] = at + V(0, .95, -.35) * k
    tails = [m for m in D['head'] if m.tag == 'tail']; pos['Tail'] = tails[0].v[:9].mean(0) if tails else at + V(0, 0, -.8) * k
    pos['Knot'] = D['knot']; ang = {}
    for s, n in ((-1, 'L'), (1, 'R')):
        for a in ('Arm', 'Fore', 'Hand', 'Grip'): ang[a + n] = s * B.A
        for a in ('LidU', 'LidL'): ang[a + n] = s * CAST[name].get('tilt', .05)
    return pos, ang
def armw(P, J, b, n, s):
    L = b['arm']; d = norm(J['Fore' + n] - J['Arm' + n]); u = (P - J['Arm' + n]) @ d; w = np.zeros((len(P), 32)); sh = sm(-.035, .035, u); el = sm(L[0] - .035, L[0] + .035, u); wr = sm(sum(L) - .022, sum(L) + .012, u); fg = sm(.070 * b['hand'], .098 * b['hand'], u - sum(L)); q = (P - J['Hand' + n]) @ rot('z', s * B.A); thumb = sm(.040, .055, q[:, 2] / b['hand']); fg = fg * (1 - .75 * thumb)
    w[:, I['Chest']] = 1 - sh; w[:, I['Arm' + n]] = sh * (1 - el); w[:, I['Fore' + n]] = el * (1 - wr); w[:, I['Hand' + n]] = wr * (1 - fg); w[:, I['Grip' + n]] = fg; return w
def legw(P, J, b, n):
    w = np.zeros((len(P), 32)); y = P[:, 1]; hp = sm(J['Thigh' + n][1] + .045, J['Thigh' + n][1] - .045, y); kn = sm(J['Shin' + n][1] + .035, J['Shin' + n][1] - .035, y); an = sm(J['Foot' + n][1] + .03, J['Foot' + n][1] - .012, y)
    w[:, I['Hips']] = 1 - hp; w[:, I['Thigh' + n]] = hp * (1 - kn); w[:, I['Shin' + n]] = kn * (1 - an); w[:, I['Foot' + n]] = an; return w
def weights(M, name, D):
    b, J, w_ = B.BUILD[name], D['J'], B.WEAR[name]; P = M.v; n = len(P); g = M.tag; hy, t = b['hip'], b['tor']; side = 'L' if getattr(M, 'side', 1) < 0 else 'R'
    if g in ('eye', 'glint'): return W(n, **{'Eye' + side if g == 'eye' else 'Head': 1})
    if g in ('lidU', 'lidL'): return W(n, **{('LidU' if g == 'lidU' else 'LidL') + side: 1})
    if g == 'tuft': k = sm(D['pos']['Hair'][1] - .03, D['pos']['Hair'][1] + .06, P[:, 1]) if name == 'totoy' else 0 * P[:, 1]; return W(n, Head=1 - k, Hair=k)
    if g == 'tail': k = sm(.0, .06, np.linalg.norm(P - D['pos']['Tail'], axis=1)); return W(n, Head=1 - k, Tail=k)
    if g == 'knot': k = sm(.0, .03, np.linalg.norm(P - D['pos']['Knot'], axis=1)); return W(n, Head=1 - k, Knot=k)
    if g in ('skin', 'teeth', 'tongue', 'brow', 'ear', 'hair', 'tie', 'band'): return W(n, Head=1)
    if g == 'neck': k = sm(J['Neck'][1] - .01, J['Head'][1] + .03, P[:, 1]); return W(n, Chest=1 - k, Head=k)
    if g[:3] == 'arm' and g != 'armband': return armw(P, J, b, g[3], -1 if g[3] == 'L' else 1)
    if g == 'armband': return armw(P, J, b, 'L', -1)
    if g[:3] == 'leg': return legw(P, J, b, g[3])
    if g[:4] == 'foot': return W(n, **{'Foot' + g[4]: 1})
    if g.startswith('shorts'):
        r = M.rest; hp = sm(J['ThighR'][1] + .02, J['ThighR'][1] - .07, r[:, 1]); s = sm(-.025, .025, r[:, 0]); low = J['ThighR'][1] * (1 - w_['leg']) + J['FootR'][1] * w_['leg']; h = sm(J['ThighR'][1] - .03, low, r[:, 1]) * .6
        return W(n, Hips=1 - hp, ThighR=hp * s * (1 - h), ThighL=hp * (1 - s) * (1 - h), ShortR=hp * s * h, ShortL=hp * (1 - s) * h)
    if g.startswith('shirt'):
        r = M.rest; ax = np.abs(r[:, 0]); a = sm(b['sh'] - .035, b['sh'] + .075 + .02 * b['belly'], ax) * sm(hy + t * .40, hy + t * .66, r[:, 1]) * (1 if w_['sleeve'] else .35)
        top = hy + t; down = sm(top - .12, hy - w_['hem'], r[:, 1]); rx = b['sh'] * .80 + .03 + w_['wide'] + w_['flare'] * down * .8 + .055 * b['belly']; k = sm(top - .09, top - .15, r[:, 1]); a = a * (1 - k + k * sm(rx - .004, rx + .034, ax))  # the side of the shirt stays with the body
        chest = sm(hy + t * .12, hy + t * .55, r[:, 1]); h = sm(hy + t * .48, hy - w_['hem'], r[:, 1]) * .85; az = np.arctan2(r[:, 0], r[:, 2] - .02); c, s = np.cos(az), np.sin(az)
        w = W(n, Chest=(1 - h) * chest, Hips=(1 - h) * (1 - chest), HemF=h * np.maximum(c, 0) ** 2, HemB=h * np.maximum(-c, 0) ** 2, HemL=h * np.maximum(-s, 0) ** 2, HemR=h * np.maximum(s, 0) ** 2)
        arms = np.where((r[:, 0] > 0)[:, None], armw(P, J, b, 'R', 1), armw(P, J, b, 'L', -1)); return w * (1 - a)[:, None] + arms * a[:, None]
    raise Exception(g)
def part(M):
    g = M.tag; n = len(M.v)
    if g in ('skin', 'ear', 'neck', 'lidU', 'lidL') or g[:3] in ('arm', 'leg') and g != 'armband': return np.full(n, 1)
    if g == 'brow' or g in ('hair', 'tuft', 'tail'): return np.full(n, 2)
    return np.full(n, dict(eye=11, glint=11, teeth=12, tongue=12, tie=9, band=10, knot=10, armband=13, shirt=3, shirtTrim=4, shorts=5, shortsTrim=6).get(g, 8 if g.endswith('b') else 7))
def bandana(name, D):
    """A red cloth folded and tied around the forehead, and one around the right arm (x below 0: the kid looks along +z)."""
    h = Head(CAST[name]); k, at = D['k'], D['at']; b = B.BUILD[name]; J = D['J']; hair = [m for m in D['head'] if m.tag in ('hair',)]; v, f = [], []
    for m in hair: o = len(v); v += [Vector((p - at) / k) for p in m.v]; f += [[i + o for i in q] for q in m.f]
    T = BVHTree.FromPolygons(v, f); n = 48; a = np.arange(n) / n * 2 * np.pi; by = CAST[name]['brow']['y'] + dict(totoy=.20, buboy=.21, kulas=.20, inday=.20, maya=.22)[name]; rows = []; red = hexc('#ffffff')
    mid = np.zeros((n, 3)); dirs = np.stack([np.sin(a), 0 * a, np.cos(a)], 1); O = np.stack([0 * a, by - .16 * (1 - np.cos(a)) * .5 + .0 * a, 0 * a - .05], 1); R = np.zeros(n)
    for i in range(n):
        t = 2.6; 
        for _ in range(90): t -= np.clip(h.field((O[i] + dirs[i] * t)[None])[0] * .6, -.05, .2)
        hit = T.ray_cast(Vector(O[i] + dirs[i] * 2.6), Vector(-dirs[i]), 2.6); r = 2.6 - hit[3] if hit[0] else t; R[i] = min(max(t, r), t + (.42 if name == 'inday' else .20)) + (.035 if name == 'inday' else .022)
    for _ in range(3): R = np.maximum(R, .25 * np.roll(R, 1) + .5 * R + .25 * np.roll(R, -1))
    wide = .125; prof = [(-1, -.05), (-1, .012), (-.62, .040), (-.2, .026), (.25, .046), (.68, .030), (1, .010), (1, -.05)]; c = []
    for y, o in prof: wob = .012 * np.sin(a * 5 + y * 3); rows.append(O + V(0, 1, 0) * (y * wide * (1 + .10 * np.sin(a * 3 + 1)) + wob)[:, None] + dirs * (R + o)[:, None]); c.append(np.tile(red * (1.0 if o > .03 else .82 if o > 0 else .5), (n, 1)))
    M = Mesh(np.array(rows).reshape(-1, 3), grid(len(prof), n, True, False), np.concatenate(c), 'band'); f0 = M.f[n * 3]; nn = np.cross(M.v[f0[1]] - M.v[f0[0]], M.v[f0[2]] - M.v[f0[0]])
    if nn @ dirs[0] < 0: M.f = [q[::-1] for q in M.f]
    back = O[n // 2] + dirs[n // 2] * (R[n // 2] + .05); out = [M, ball(back, (.085, .075, .07), red * .95, 10, 7, 'band')]; D['knot'] = back * k + at
    for dx, L, tw in ((.10, .52, .2), (-.12, .42, -.15)): out.append(sweep([back, back + V(dx, -.05, -.12), back + V(dx * 2.0, -L * .55, -.17), back + V(dx * 2.3 + tw * .3, -L, -.10)], [.035, .085, .11, .085], [.03, .018, .016, .012], (tw, .2, 1), red * .92, 8, 8, 'knot'))
    for m in out: m.scaled(k).moved(at)
    r = B.limb_r(b)['arm']; long = B.WEAR[name]['sleeve']; A0, A1 = (J['ArmL'], J['ForeL']) if not long else (J['ForeL'], J['HandL']); u0 = .56 if not long else .36; rr = (r[0] * .45 + r[1] * .55 if not long else r[1] * .7 + r[2] * .3) + .005; d = norm(A1 - A0); c0 = A0 + (A1 - A0) * u0; z = V(0, 0, 1); x = np.cross(d, z); m_ = 18; e = np.arange(m_) / m_ * 2 * np.pi; rows, c = [], []
    for y, o in ((-1, -.004), (-.95, .003), (-.4, .0085), (.1, .005), (.5, .009), (.95, .003), (1, -.004)): rows.append(c0 + d * (y * .021 * (1 + .15 * np.sin(e * 2)))[:, None] + (np.cos(e)[:, None] * x + np.sin(e)[:, None] * z) * (rr + o)); c.append(np.tile(red * (1 if o > .006 else .8), (m_, 1)))
    M = Mesh(np.array(rows).reshape(-1, 3), grid(7, m_), np.concatenate(c), 'armband'); f0 = M.f[m_ * 3]; nn = np.cross(M.v[f0[1]] - M.v[f0[0]], M.v[f0[2]] - M.v[f0[0]])
    if nn @ x < 0: M.f = [q[::-1] for q in M.f]
    o = c0 - x * (rr + .008) if (-x)[0] < 0 else c0 + x * (rr + .008); out += [M, ball(o, .012, red * .95, 8, 6, 'armband')]; q = norm(o - c0)
    for s in (1, -1): out.append(sweep([o, o + q * .02 + V(0, -.015, s * .018), o + q * .022 + V(0, -.060, s * .030)], [.006, .015, .013], [.005, .004, .003], q, red * .9, 6, 6, 'armband'))
    return out
BASE = {}
def base_of(name, p): d, b, w = CAST[name], B.BUILD[name], B.WEAR[name]; return {1: d['skin'], 2: d['hair'], 3: w['shirt'], 4: w['trim'], 5: w['short'], 6: w['cuff'], 7: '#808080', 9: d.get('tie', '#5cc4b4')}.get(p)
def soup(parts, name, D, tree):
    """Everything in one bag of points."""
    pos, nor, col, prt, wei, rst, tri, mor, mno = [], [], [], [], [], [], [], [], []; off = 0; b = B.BUILD[name]; hy, t = b['hip'], b['tor']; hm = B.WEAR[name]['hem']
    for M in parts:
        F = [x for f in M.f for x in ([f] if len(f) == 3 else [(f[0], f[i], f[i + 1]) for i in range(1, len(f) - 1)])]; F = np.array(F)
        def normals(v): fn = np.cross(v[F[:, 1]] - v[F[:, 0]], v[F[:, 2]] - v[F[:, 0]]); N = np.zeros_like(v); [np.add.at(N, F[:, i], fn) for i in range(3)]; return norm(N)
        N = normals(M.v); p = part(M); c = M.c.copy(); bc = base_of(name, p[0])
        if p[0] in (1, 2, 3, 4, 5, 6, 9): c = c / np.maximum(hexc(bc), .02) * .5
        if p[0] in (7, 8): c = M.c / np.maximum(hexc(b['strap'] if p[0] == 8 else b['shoe']), .02) * .5
        r = getattr(M, 'rest', None); r = np.zeros_like(M.v) if r is None else np.stack([r[:, 0] / .5, (r[:, 1] - (hy - hm)) / (t + hm) if M.tag.startswith('shirt') else r[:, 1], r[:, 2] / .5], 1)
        pos.append(M.v); nor.append(N); col.append(c); prt.append(p); wei.append(weights(M, name, D)); rst.append(r); tri.append(F + off); off += len(M.v)
        D3 = np.stack([M.morph.get(n, np.zeros_like(M.v)) for n in FACES]); mor.append(D3); mno.append(np.stack([normals(M.v + d) - N if np.abs(d).max() > 1e-5 else np.zeros_like(N) for d in D3]))
    S = dict(pos=np.concatenate(pos), nor=np.concatenate(nor), col=np.concatenate(col), part=np.concatenate(prt), wei=np.concatenate(wei), rest=np.concatenate(rst), tri=np.concatenate(tri), mor=np.concatenate(mor, 1), mno=np.concatenate(mno, 1)); S['ao'] = shade(S, tree); return S
G = np.arange(36) + .5; PH = np.arccos(np.sqrt(1 - G / 36)); TH = np.pi * (1 + 5 ** .5) * G; RAY = np.stack([np.cos(TH) * np.sin(PH), np.sin(TH) * np.sin(PH), np.cos(PH)], 1)
def shade(S, tree):
    out = np.ones(len(S['pos']))
    for i, (p, n) in enumerate(zip(S['pos'], S['nor'])):
        if S['part'][i] in (11, 12): continue
        t = norm(np.cross(n, V(0, 1, 0) if abs(n[1]) < .9 else V(1, 0, 0))); D = RAY @ np.stack([t, np.cross(n, t), n]); o = Vector(p + n * .004); h = 0
        for d in D:
            q = tree.ray_cast(o, Vector(d), .30)
            if q[0] is not None: h += 1 - .7 * q[3] / .30
        out[i] = 1 - h / 36
    e = S['tri']; 
    for _ in range(2): a = np.zeros(len(out)); c = np.zeros(len(out)); [(np.add.at(a, e[:, i], out[e[:, j]]), np.add.at(c, e[:, i], 1)) for i in range(3) for j in range(3)]; out = np.where(c > 0, a / np.maximum(c, 1), out)
    return np.clip(out, 0, 1)
def write(name, S, L, rigd, morph, path, H):
    pos, ang = rigd; blob = bytearray(); head = dict(name=name, faces=FACES, bones=[dict(up=I.get(UP.get(n), -1), at=[round(float(x), 5) for x in pos[n]], turn=round(float(ang.get(n, 0)), 5)) for n in BONES], meshes=[], height=float(max(q['pos'][:, 1].max() for q in S)))
    def put(a): nonlocal blob; blob += b'\0' * (-len(blob) % 4); o = len(blob); blob += a.tobytes(); return [o, int(a.size)]
    def one(S, faces):
        n = len(S['pos']); idx = np.argsort(-S['wei'], 1)[:, :4]; w = np.take_along_axis(S['wei'], idx, 1); w = w / w.sum(1, keepdims=True); wq = np.round(w * 255).astype(int); wq[:, 0] += 255 - wq.sum(1); idx = np.where(wq > 0, idx, 0)
        m = dict(count=n, pos=put(np.round(S['pos'] / 2.2 * 32767).clip(-32767, 32767).astype('<i2')), nor=put(np.round(S['nor'] * 127).astype('i1')), col=put(np.concatenate([np.round(np.clip(S['col'], 0, 1) * 255), np.round(S['ao'] * 255)[:, None]], 1).astype('u1')), part=put(S['part'].astype('u1')), rest=put(np.round(np.clip(S['rest'], -1.5, 1.5) / 1.5 * 32767).astype('<i2')), skin=put(idx.astype('u1')), weight=put(wq.astype('u1')), index=put(S['tri'].astype('<u2')))
        if faces: m['mor'] = [put(np.round(d / .25 * 32767).clip(-32767, 32767).astype('<i2')) for d in S['mor']]; m['mno'] = [put(np.round(d / 2 * 127).clip(-127, 127).astype('i1')) for d in S['mno']]
        head['meshes'].append(m)
    for s, f in zip(S if isinstance(S, list) else [S], morph): one(s, f)
    one(L, False); one(H, False); j = json.dumps(head, separators=(',', ':')).encode(); j += b' ' * (-(len(j) + 8) % 4); open(path, 'wb').write(struct.pack('<4sI', b'KID1', len(j)) + j + blob)
if __name__ == '__main__':
    import glob
    out = os.path.join(os.getcwd(), 'kids'); os.makedirs(out, exist_ok=True); bpy.ops.wm.read_factory_settings(use_empty=True)
    A = pickle.load(open('kids_totoy_buboy_kulas_inday_maya.pkl', 'rb')); names = sys.argv[sys.argv.index('--') + 1].split(',')
    for name in names:
        D = A[name]; band = bandana(name, D); D['pos'], ang = rig(name, D); face = [m for m in D['head'] if m.tag in ('skin', 'teeth', 'tongue', 'brow')]; rest = [m for m in D['head'] if m.tag not in ('skin', 'teeth', 'tongue', 'brow')]
        hairs = [m for m in rest if m.tag == 'hair']; nh = sum(len(f) - 2 for m in hairs for f in m.f); cut_ = min(1, 2300 / nh); body_ = []
        for m in rest: body_.append(B.thin(m, int(sum(len(f) - 2 for f in m.f) * cut_)) if m.tag == 'hair' and cut_ < 1 else B.thin(m, 330) if m.tag == 'ear' else m)
        for m in D['limbs']: body_.append(B.thin(m, 110 if m.tag[:4] == 'foot' else 1350 if m.tag[:3] == 'leg' else 880) if m.tag != 'neck' else m)
        for m in D['cloth']: body_.append(B.thin(m, 2100 if m.tag == 'shirt' else 1300 if m.tag == 'shorts' else 230))
        for o, m in list(enumerate(body_)):
            if hasattr(m, 'side') or not hasattr(m, 'src'): continue
        b, J, w_ = B.BUILD[name], D['J'], B.WEAR[name]; low = J['ThighR'][1] * (1 - w_['leg']) + J['FootR'][1] * w_['leg']  # what the clothes hide can only poke through: leave it out
        def trim(m, hide): h = hide(m.v); m.f = [q for q in m.f if not h[list(q)].all()]; return m
        for m in body_:
            if m.tag[:3] == 'leg': trim(m, lambda v: v[:, 1] > low + .075)
            if m.tag[:3] == 'arm' and w_['sleeve']: a0, d0 = J['Arm' + m.tag[3]], norm(J['Fore' + m.tag[3]] - J['Arm' + m.tag[3]]); trim(m, lambda v: (v - a0) @ d0 < w_['sleeve'] * b['arm'][0] - .055)
            if m.tag == 'shorts': trim(m, lambda v: v[:, 1] > b['hip'] - w_['hem'] + .10)
        solid = [m for m in D['head'] + D['limbs'] + D['cloth']]; v, f = [], []
        for m in solid: o = len(v); v += [Vector(p) for p in m.v]; f += [[i + o for i in q] for q in m.f]
        tree = BVHTree.FromPolygons(v, f); S1 = soup(face, name, D, tree); S2 = soup(body_ + band, name, D, tree); far = []
        for m in face + body_ + band:
            g = m.tag; n = sum(len(q) - 2 for q in m.f)
            if g in ('teeth', 'tongue', 'glint'): continue
            want = dict(skin=520, brow=26, hair=int(520 * n / max(1, sum(len(q) - 2 for x in body_ if x.tag == 'hair' for q in x.f))), shirt=460, shorts=320, eye=130, lidU=44, lidL=30, ear=50, neck=50, band=int(n * .22), knot=30, armband=20, tail=70, tuft=16).get(g, 210 if g[:3] in ('arm', 'leg') else 34 if g[:4] == 'foot' else 44)
            q = B.thin(m, want) if g != 'glint' else m
            for a in ('side', 'pivot', 'axis'): 
                if hasattr(m, a): setattr(q, a, getattr(m, a))
            q.morph = {}; far.append(q)
        a = [m for m in body_ if m.tag == 'armR'][0]; e = D['J']['ForeR']; u = (a.v - e) @ rot('z', B.A); keep = [q for q in a.f if u[list(q)][:, 1].max() < .10]; H = soup([Mesh(a.v, keep, a.c, 'armR')], name, D, tree); H['pos'] = (H['pos'] - e) @ rot('z', B.A); H['nor'] = H['nor'] @ rot('z', B.A)
        L = soup(far, name, D, tree); p = os.path.join(out, name + '.bin'); write(name, [S1, S2], L, (D['pos'], ang), (True, False), p, H); print('KID', name, [len(x['tri']) for x in (S1, S2, L)], [len(x['pos']) for x in (S1, S2, L)], os.path.getsize(p) // 1024, 'KB', 'ao', round(float(S2['ao'].mean()), 2))
