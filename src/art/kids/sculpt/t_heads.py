import sys, os; sys.path.insert(0, os.getcwd()); sys.dont_write_bytecode = True
import look, importlib
from shapes import *; from head import Head, FACES; from cast import CAST
mode = sys.argv[sys.argv.index('--') + 1]; names = list(CAST)
try: from hair import hair
except ImportError: hair = lambda h, n: []
def close(M, blink, C=None):
    if M.tag not in ('lidU', 'lidL') or not blink: return M
    m = M.copy(); m.axis = M.axis; m.pivot = M.pivot; k, u = M.axis, M.v - M.pivot; a = blink * (1 if M.tag == 'lidU' else -1); m.v = M.pivot + u * np.cos(a) + np.cross(k, u) * np.sin(a) + np.outer(u @ k, k) * (1 - np.cos(a)); return m
heads = {}
def parts(n):
    if n not in heads: h = Head(CAST[n]); heads[n] = h.build() + hair(h, n)
    return heads[n]
if mode == 'turn':
    views = [0, -.6, -1.57]; look.stage(1500, 960, (0, 0, 12), (0, 0, 0), 13.6)
    for i, n in enumerate(names):
        for j, a in enumerate(views):
            for M in parts(n): look.show(M, {}, ((i - 2) * 2.7, (1 - j) * 2.8 - .1, 0), rot('y', a))
else:
    n = mode; look.stage(1500, 960, (0, 0, 12), (0, 0, 0), 13)
    L = [('rest', {}, 0), ('smile', {'smile': 1}, 0), ('laugh', {'laugh': 1}, .12), ('grit', {'grit': 1, 'angry': .6}, .1), ('oh', {'oh': 1}, -.15), ('frown', {'frown': 1, 'worry': .7}, .1), ('smirk', {'smirk': 1}, .12), ('angry', {'angry': 1, 'frown': .7}, .12), ('worry', {'worry': 1, 'grit': .7}, -.1), ('shut', {'smile': .6}, .8)]
    for i, (_, m, b) in enumerate(L):
        for M in parts(n): look.show(close(M, b), m, ((i % 5 - 2) * 2.6, (0.5 - i // 5) * 3.2, 0), rot('y', -.35))
look.shoot(os.path.join(os.getcwd(), f'out_{mode}.png'))
print('TRIS', {n: sum(len(f) - 2 for M in heads[n] for f in M.f) for n in heads})
