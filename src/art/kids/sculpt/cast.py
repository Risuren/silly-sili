"""The barkada: five kids, each with a different skull, face and build. Our own designs."""
from shapes import rot
E, C, S, B = 'e', 'c', '-', 'b'
def nose(y, z, tip, wing, bridge=.1, top=.18, k=.12):
    """Bridge, ball and wings."""
    return [(C, (0, top, z - .16), ((0, y + .02, z), bridge * .75, tip * .8), k), (E, (0, y, z), (tip, tip * .88, tip * .9), .07), (E, (wing, y - .025, z - .10), (tip * .56, tip * .5, tip * .62), .05)]
CAST = {
 # small, quick, all ears. A big round top and a tiny chin, a gap in the teeth
 'totoy': dict(skin='#b9794c', hair='#4a322b', iris='#4a2a18', blush='#c8482c',
    clay=[(E, (0, .38, -.04), (1.0, .82, .98), .1), (E, (0, -.10, .22), (.76, .62, .66), .32), (E, (0, -.70, .40), (.30, .24, .30), .42), (E, (.42, -.34, .52), (.30, .24, .28), .22), (E, (.36, .30, .72), (.30, .12, .18), .2),
          (S, (.37, .02, 1.02), (.25, .20, .17), .16)] + nose(-.23, .99, .135, .10, .07, .1), 
    nose=(0, -.23, 1.05), mouth=(0, -.52, .27), lip=.045, skew=.02, bow=.03, eye=(.36, .02, .265), sink=.56, irisR=.42, open=(.62, .50), tilt=.04, cheek=(.50, -.30, .72),
    brow=dict(y=.40, **{'in': .16, 'out': .60}, arch=.05, thick=.050, slant=-.02, lop=.05), ear=dict(size=.36, tall=1.3, flare=.75, tip=.10, y=.0, z=-.12, out=.10)),
 # big and soft. A pear: the cheeks are wider than the forehead, small sleepy eyes, a button nose
 'buboy': dict(skin='#d09a6c', hair='#3d2c2a', iris='#3c241a', blush='#d4502e',
    clay=[(E, (0, .40, -.02), (.86, .74, .88), .1), (E, (0, -.22, .10), (1.04, .70, .86), .45), (E, (.56, -.42, .38), (.46, .38, .44), .3), (E, (0, -.72, .40), (.46, .26, .36), .3), (E, (0, -.93, .10), (.66, .24, .52), .25), (E, (.30, .30, .66), (.28, .10, .16), .2),
          (S, (.30, .06, 1.02), (.19, .14, .16), .16)] + nose(-.14, 1.0, .125, .09, .07, .12),
    nose=(0, -.14, 1.06), mouth=(0, -.50, .235), lip=.05, skew=0, bow=-.01, eye=(.31, .06, .205), sink=.60, irisR=.50, open=(.40, .44), tilt=-.06, cheek=(.62, -.32, .72),
    brow=dict(y=.37, **{'in': .16, 'out': .50}, arch=.045, thick=.062, slant=-.05), ear=dict(size=.235, tall=1.15, flare=.40, tip=.0, y=-.08, z=-.12, out=.05)),
 # tall and too cool to run. A long block of a head, long nose, eyes half closed
 'kulas': dict(skin='#8c5636', hair='#38303a', iris='#3a2216', blush='#a03a28',
    clay=[(E, (0, .46, -.02), (.80, .76, .92), .1), (B, (0, -.12, .16), (.66, .80, .64, .40), .34), (B, (0, -.80, .34), (.42, .28, .40, .24), .32), (E, (.46, -.26, .50), (.26, .26, .28), .25), (E, (.30, .38, .72), (.32, .11, .18), .18),
          (S, (.31, .12, 1.0), (.22, .17, .17), .15), ] + nose(-.27, 1.04, .150, .105, .095, .24),
    nose=(0, -.27, 1.10), mouth=(0, -.64, .25), lip=.050, skew=.05, bow=.0, eye=(.305, .12, .225), sink=.56, irisR=.46, open=(.17, .50), tilt=-.02, cheek=(.46, -.30, .74),
    brow=dict(y=.42, **{'in': .11, 'out': .56}, arch=.01, thick=.080, slant=-.06, lop=.06, block=True), ear=dict(size=.27, tall=1.35, flare=.50, tip=.08, y=-.05, z=-.10, out=.06)),
 # the bossy one. A wide flat face, square jaw, thick brows, a plaster on the cheek
 'inday': dict(skin='#a5683f', hair='#503026', iris='#4c2a18', blush='#c04428',
    clay=[(E, (0, .34, -.05), (.98, .78, .95), .1), (E, (0, -.18, .18), (.90, .64, .72), .34), (B, (0, -.60, .28), (.60, .30, .46, .26), .32), (E, (.54, -.24, .50), (.30, .24, .28), .22), (E, (.34, .28, .74), (.30, .11, .17), .2),
          (S, (.37, .03, 1.0), (.24, .18, .17), .15)] + nose(-.20, .97, .145, .13, .06, .08),
    nose=(0, -.20, 1.03), mouth=(0, -.53, .27), lip=.046, skew=.09, bow=.02, eye=(.37, .03, .268), sink=.58, irisR=.48, open=(.42, .42), tilt=.13, cheek=(.60, -.28, .70), lash=True,
    brow=dict(y=.385, **{'in': .14, 'out': .62}, arch=.055, thick=.066, slant=.05, lop=.05), ear=dict(size=.245, tall=1.2, flare=.45, tip=.06, y=-.02, z=-.12, out=.05)),
 # the clever one. A high forehead and a pointed chin, big eyes, a nose that turns up
 'maya': dict(skin='#c98d62', hair='#5e3a2c', iris='#5a3018', blush='#d8503a',
    clay=[(E, (0, .44, -.03), (.93, .82, .96), .1), (E, (0, -.14, .20), (.78, .62, .66), .34), (E, (0, -.66, .42), (.30, .24, .26), .42), (E, (.46, -.22, .54), (.26, .24, .26), .22), (E, (.34, .36, .76), (.28, .11, .17), .2),
          (S, (.35, .06, 1.0), (.26, .21, .17), .16)] + nose(-.20, 1.0, .098, .07, .05, .06),
    nose=(0, -.20, 1.05), mouth=(0, -.52, .185), lip=.044, skew=.0, bow=.035, eye=(.35, .06, .285), sink=.60, irisR=.50, open=(.58, .46), tilt=.10, cheek=(.50, -.26, .72), lash=True,
    brow=dict(y=.46, **{'in': .15, 'out': .58}, arch=.075, thick=.042, slant=.0), ear=dict(size=.235, tall=1.3, flare=.45, tip=.12, y=-.02, z=-.14, out=.05)),
}
