import sys, os, time, pickle; sys.path.insert(0, os.getcwd()); sys.dont_write_bytecode = True
import look, bpy
from shapes import *; from head import Head; from cast import CAST; from hair import hair; import body as B
names = sys.argv[sys.argv.index('--') + 1].split(','); out = {}
bpy.ops.wm.read_factory_settings(use_empty=True)
for n in names:
    t = time.time(); b = B.BUILD[n]; J = B.joints(b); h = Head(CAST[n]); k = B.HEADK * b['head']; P = h.build() + hair(h, n); chin = min(p for p in P[0].v[:, 1])
    at = J['Head'] + V(0, -chin * k - .045, .015)
    for M in P:
        M.scaled(k).moved(at)
        if hasattr(M, 'pivot'): M.pivot = M.pivot * k + at
    cl = B.dress(n, b, B.WEAR[n], J); out[n] = dict(head=P, limbs=B.limbs(b, J, h.skin), cloth=cl, J=J, k=k, at=at); print('T', n, round(time.time() - t, 1), 'cloth', [sum(len(f) - 2 for f in m.f) for m in cl], 'top', max(m.v[:, 1].max() for m in P))
pickle.dump(out, open('kids_%s.pkl' % '_'.join(names), 'wb'))
for tag, ang in (('front', 0), ('side', -.75), ('back', np.pi)):
    look.stage(1600, 900, (0, .8, 12), (0, .8, 0), 1.0 * max(1.02 * len(names), 2.6)); look.mats.clear()
    for i, n in enumerate(names):
        for g in ('head', 'limbs', 'cloth'):
            for M in out[n][g]:
                if g == 'cloth': M = M.copy(); M.tag = 'cloth'
                look.show(M, {}, ((i - (len(names) - 1) / 2) * .98, 0, 0), rot('y', ang))
    look.shoot(os.path.join(os.getcwd(), f'body_{tag}.png'))
    if tag == 'side': bpy.context.scene.camera.data.ortho_scale = 1.1; look.look(bpy.context.scene.camera, (-1.5, 6, 10), (-1.5, .15, 0)); look.shoot(os.path.join(os.getcwd(), 'close.png'))
