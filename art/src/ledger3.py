"""Phase 3a addendum (phase3a-2): the LEDGER, an assay hall (3x3, r1.5, 160x168, pivot 80,120).
Same splat pipeline / palette_b / Option B mass rule (scale 0.80) as the Phase 3a Cairn and Derrick; helpers reused from bld / econ3 / stake.
Design: pale-stone assay hall with a peaked roof (gable end + open bay facing +v = SW, the lit front), one precursor shard on a plinth in the bay
(#F4D8FF facet, cyst-stained base) behind a front bench, a sample hopper and a retort on the SE flank, a small optic housing on the ridge (a hint at Lens tech).
No silos, no beacon bloom, no lamp-gold/acid/Sinter-rust. Height ~ a Yard + a lens barrel: well under the Stake.
Frame: +x = grid +u (screen SE), +y = grid +v (screen SW), z up (px)."""
import math, random
import numpy as np
from PIL import Image, ImageDraw
from common import *
import splat
from splat import Model, render
import bld, stake as ST
import econ3 as E3

LEDGER_CELL, LEDGER_PIV = (160, 168), (80, 120)
LEDGER_SCALE = 0.80                      # same mass rule as bld.SCALE[3] / Cairn

# palette_b-only ramp for the shard: shade faces lilac-grey, lit faces pearl facet #F4D8FF (never lamp-gold, never mother-pearl #B89CFF)
splat.RAMPS.setdefault("shard", dict(r=["#8A90B0", "#B4BAD4", "#F4D8FF"], out="#141A2E", rim=None))

def _hall(m, c, L, W, wall_h, roof_h):
    """peaked hall, ridge along v (so the gable end + bay face +v / SW). Walls pale stone, roof dark steel, brass ridge."""
    cx, cy, cz = c
    m.box((cx, cy, cz + wall_h / 2), (W, L, wall_h), "stone")
    ov = 2.6
    for s in (-1, 1):                                                            # two roof planes, eaves overhang in u and at both v ends
        a = np.array([cx + s * (W / 2 + ov), cy - L / 2 - ov, cz + wall_h]); b = a + [0, L + 2 * ov, 0]
        top = np.array([cx, cy - L / 2 - ov, cz + wall_h + roof_h])
        m.quad(a, b, top, "steelD")
    for sv in (-1, 1):                                                           # gable end walls (triangles)
        p = cy + sv * (L / 2)
        m.tri((cx - W / 2, p, cz + wall_h), (cx + W / 2, p, cz + wall_h), (cx, p, cz + wall_h + roof_h), "stone")
    m.box((cx, cy, cz + wall_h + roof_h + 0.5), (1.8, L + 2 * ov, 1.2), "brass", faces="+z+u+v")      # ridge cap
    for sv in (-1, 1):                                                           # eave trim
        for s in (-1, 1):
            m.capsule((cx + s * (W / 2 + ov), cy - L / 2 - ov, cz + wall_h), (cx + s * (W / 2 + ov), cy + L / 2 + ov, cz + wall_h), 0.7, 0.7, "brass") if sv == 1 else None

def ledger_model(ph=0, on=True, glint=-1, retort=0):
    """ph: idle frame 0/1 (status blink, retort glow, shard glint). glint kept for symmetry with the Cairn deposit key."""
    m = Model(); bld.foundation(m, 3)
    HZ = 4.0; WALL, ROOF = 28, 13
    HC = (-10, -14, HZ)                                                          # hall centre (u, v), floor z
    L, W = 78, 58                                                                # v-span -53..25, u-span -39..19
    _hall(m, HC, L, W, WALL, ROOF)
    fv = HC[1] + L / 2                                                           # front (+v) gable end plane, v = 25
    # open bay in the gable end: dark recess, brass lintel + jambs
    m.box((HC[0], fv + 0.4, HZ + 11.5), (34, 0.8, 23), "dark", faces="+v")
    m.box((HC[0], fv + 1.0, HZ + 24.0), (38, 1.8, 2.4), "brass", faces="+z+v+u")
    for s in (-1, 1): m.box((HC[0] + s * 18.2, fv + 0.9, HZ + 11.5), (2.4, 1.6, 24), "steelD", faces="+v+u+z")
    # transom glass in the gable (cool light, reads as the 'assay light')
    m.box((HC[0], fv + 0.5, HZ + 31.5), (12, 0.8, 3.2), "cyan" if on else "dark", faces="+v")
    # plinth + the stained shard (the Ledger's identity: one precursor facet, never a lamp)
    px, py = HC[0], fv + 3
    m.box((px, py, HZ + 3.5), (18, 16, 7), "steel"); m.box((px, py, HZ + 7.4), (19, 17, 1.0), "brass", faces="+z+u+v")
    sz = HZ + 7.9
    m.ellipsoid((px, py, sz + 1.0), (8.5, 8.0, 2.4), "fleshD")                   # cyst-stained base: wine knot around the foot
    m.ellipsoid((px + 5.5, py + 3.0, sz + 0.8), (2.4, 2.4, 1.8), "flesh"); m.ellipsoid((px - 5.0, py - 2.0, sz + 0.7), (2.0, 2.0, 1.5), "flesh")
    m.prism((px, py, sz + 1.2), 5.4, 15, "shard", sides=6, rot=15)               # faceted body
    apex = np.array([px, py, sz + 1.2 + 15 + 11])
    for k in range(6):                                                           # six-sided pyramid tip
        a0, a1 = math.radians(15 + 60 * k), math.radians(15 + 60 * (k + 1))
        m.tri((px + 5.4 * math.cos(a0), py + 5.4 * math.sin(a0), sz + 16.2), (px + 5.4 * math.cos(a1), py + 5.4 * math.sin(a1), sz + 16.2), apex, "shard")
    if ph: m.ellipsoid((px - 1.6, py + 3.4, sz + 18), (1.1, 1.1, 1.8), "pearl")  # slow glint on the facet (2 px)
    # front bench: long low bench with assay scales + sample trays
    bx, by = HC[0], fv + 20
    m.box((bx, by, HZ + 4), (50, 7, 8), "steel"); m.box((bx, by, HZ + 8.4), (52, 8, 1.0), "brass", faces="+z+u+v")
    for s in (-1, 1): m.box((bx + s * 22, by, HZ + 1.5), (3, 6, 3), "steelD")
    m.box((bx + 14, by, HZ + 9.8), (9, 5, 1.6), "stone"); m.box((bx + 14, by, HZ + 10.8), (6, 3, 0.6), "sand", faces="+z")      # sample tray, ore chips
    m.box((bx - 4, by, HZ + 9.6), (7, 5, 1.2), "stone"); m.box((bx - 4, by, HZ + 10.4), (4.5, 3, 0.6), "sand", faces="+z")
    m.cylinder((bx - 15, by, HZ + 9), 0.7, 5, "steelD"); m.box((bx - 15, by, HZ + 14.4), (9, 0.8, 0.8), "brass")     # balance scale post + beam
    for s in (-1, 1): m.cylinder((bx - 15 + s * 4.2, by, HZ + 11.8), 1.8, 0.6, "brass")
    # +u flank (SE, shaded): assay slit windows, sample hopper on legs feeding a chute into the hall, retort + stack
    wu = HC[0] + W / 2
    for k in range(3): m.box((wu + 0.4, HC[1] - 22 + k * 15, HZ + 15), (0.8, 7, 3.2), "cyan" if (on and (k + ph) % 2 == 0) else "dark", faces="+u")
    hx, hy = 38, -26
    for (dx, dy) in ((-6, -6), (6, -6), (-6, 6), (6, 6)): m.capsule((hx + dx, hy + dy, HZ), (hx + dx * 0.6, hy + dy * 0.6, HZ + 13), 0.9, 0.9, "brass")
    m.cylinder((hx, hy, HZ + 12), 5.0, 9, "steel", r_top=11.5)                   # hopper cone (wide at top)
    m.cylinder((hx, hy, HZ + 20.5), 11.8, 1.2, "brass", cap=False)
    m.ellipsoid((hx, hy, HZ + 21.6), (10.0, 10.0, 2.6), "sand"); m.ellipsoid((hx - 2, hy + 1, HZ + 22.8), (4.5, 4.5, 1.8), "stone")      # sample ore heaped in the hopper
    m.capsule((hx - 2, hy, HZ + 12), (wu + 1.5, hy, HZ + 8.5), 1.8, 1.8, "steelD")                             # chute into the wall
    rx, ry = 40, 8
    m.cylinder((rx, ry, HZ), 9.5, 4, "steelD")                                    # retort: stub base, vessel, brass bands, neck + condenser run
    m.cylinder((rx, ry, HZ + 4), 8.2, 15, "steel")
    for z in (HZ + 8, HZ + 16): m.cylinder((rx, ry, z), 8.6, 1.4, "brass", cap=False)
    m.ellipsoid((rx, ry, HZ + 19), (8.2, 8.2, 6.5), "steel")
    glow = ("hot" if (retort + ph) % 2 == 0 else "ember")
    m.box((rx + 8.3, ry, HZ + 11), (0.8, 6, 4.2), glow, faces="+u"); m.box((rx + 0.3, ry + 8.3, HZ + 11), (6, 0.8, 4.2), glow, faces="+v")   # sight windows
    m.capsule((rx, ry, HZ + 24), (rx - 7, ry, HZ + 34), 1.5, 1.5, "steelD"); m.capsule((rx - 7, ry, HZ + 34), (wu + 2, ry, HZ + 30), 1.5, 1.5, "steelD")   # neck
    m.cylinder((rx - 1, ry - 7, HZ + 17), 1.3, 18, "steel"); m.cylinder((rx - 1, ry - 7, HZ + 34), 1.9, 1.2, "brass")                 # short flue
    # roof battens (brass, eave to ridge) + a pearl-glass skylight strip on the SE plane
    for k in range(6):
        v = HC[1] - L / 2 + 8 + k * 12.4
        for s_ in (-1, 1): m.capsule((HC[0] + s_ * (W / 2 + 2.6), v, HZ + WALL), (HC[0] + s_ * 1.0, v, HZ + WALL + ROOF + 0.3), 0.55, 0.55, "brass")
    # sample crates + assay weights on the back-left of the slab (fills the -u/+v corner)
    for (cx_, cy_, cz_, w_, h_) in ((-52, 20, 0, 13, 9), (-52, 36, 0, 13, 7), (-50, 28, 9, 9, 6)):
        m.box((cx_, cy_, HZ + cz_ + h_ / 2), (w_, w_, h_), "steelD"); m.box((cx_, cy_, HZ + cz_ + h_ + 0.3), (w_ + 0.8, w_ + 0.8, 0.6), "steel", faces="+z+u+v")
    m.box((-31, 45, HZ + 3), (6, 6, 6), "stone"); m.box((-22, 50, HZ + 2), (5, 5, 4), "stone")
    # optic housing on the ridge: yoke + tilted barrel + cyan lens disc facing +v (hint at Lens)
    ridge = HZ + WALL + ROOF
    ox, oy = HC[0], HC[1] - 14
    m.box((ox, oy, ridge + 1.8), (14, 12, 3.2), "steelD", faces="+z+u+v")
    for s in (-1, 1): m.capsule((ox + s * 5.2, oy, ridge + 2), (ox + s * 5.2, oy, ridge + 12), 1.2, 1.2, "steel")
    m.capsule((ox, oy - 6, ridge + 10), (ox, oy + 4, ridge + 14), 5.0, 5.2, "steel")
    m.cylinder((ox - 5.8, oy, ridge + 11.8), 1.2, 0.8, "brass"); m.cylinder((ox + 5.8, oy, ridge + 11.8), 1.2, 0.8, "brass")
    m.ellipsoid((ox, oy + 5.0, ridge + 14.4), (5.8, 1.8, 5.8), "brass")
    m.ellipsoid((ox, oy + 6.2, ridge + 14.6), (4.6, 1.4, 4.6), "cyan" if on else "dark")
    m.box((ox + 4.6, oy - 4, ridge + 17.4), (1.0, 3, 2.2), "team", faces="+u+v+z")   # team tab on the barrel
    return m

def ledger(zc=None, **kw):
    return render(ledger_model(**kw), LEDGER_CELL, LEDGER_PIV, heading=0, contour=3.0, rim=False, zclip=zc, scale=LEDGER_SCALE)

def ledger_scaffold(im, frac):
    m = Model(); e = 66; h = 10 + 30 * frac
    for a in (-1, 1):
        for b in (-1, 1): m.cylinder((a * e, b * e, 0), 0.9, h, "brass")
    for zz in np.arange(8, h, 10):
        for s in (-1, 1):
            m.box((s * e, 0, zz), (0.8, 2 * e, 0.8), "brass"); m.box((0, s * e, zz), (2 * e, 0.8, 0.8), "brass")
    out = im.copy(); out.alpha_composite(render(m, LEDGER_CELL, LEDGER_PIV, heading=0, contour=0, rim=False, scale=LEDGER_SCALE)); return out

def ledger_death(seed=9):
    rnd = random.Random(seed); out = []; W, H = LEDGER_CELL; piv = LEDGER_PIV
    def opaque(c, y0): return [(x, y) for x in range(W) for y in range(y0, H) if c.get(x, y)[3]]
    for k, (zc, fires, smoke, rub) in enumerate(((None, 6, 0, 0), (None, 10, 2, 0), (40, 12, 3, 24), (24, 12, 3, 44), (11, 8, 3, 60), (6, 0, 1, 66))):
        im = ledger(zc=zc, on=False); c = bld._C(im)
        if rub: ST.rubble(c, rnd, rub, piv[0], piv[1] - 4, 48, 21)
        pts = opaque(c, piv[1] - 70)
        if fires and pts: ST.fire(c, pts, rnd, fires, k > 1)
        if smoke: ST.smoke(c, rnd, smoke, 8, piv[1] - 24, [piv[0] - 25, piv[0], piv[0] + 20])
        out.append(c.im)
    return out

def ledger_anims():
    return {"idle": [[ledger(ph=0), ledger(ph=1)]],
            "construction": [[ledger_scaffold(ledger(zc=3 + f * 50, on=False), f) for f in (0.15, 0.5, 0.85)]],
            "death": [ledger_death()]}
LEDGER_FPS = {"idle": (2, 2, True), "construction": (3, 0, False), "death": (6, 8, False)}

def icon_ledger():
    """24x24 build icon: hand-placed hall + shard (the splat render is unreadable at icon size)"""
    from ui import outline
    im = blank(24, 24); d = ImageDraw.Draw(im)
    d.polygon([(1, 20), (12, 22), (23, 20), (12, 18)], fill=rgb("#3E5C8A"))                        # foundation slab
    d.polygon([(3, 19), (3, 12), (12, 14), (12, 21)], fill=rgb("#8A90B0"))                         # SW wall (lit)
    d.polygon([(12, 14), (21, 11), (21, 18), (12, 21)], fill=rgb("#4A4E6A"))                       # SE wall (shade)
    d.polygon([(2, 12), (8, 4), (13, 5), (13, 14), (12, 14)], fill=rgb("#26345A"))                 # roof plane
    d.polygon([(13, 14), (13, 5), (22, 10), (22, 11)], fill=rgb("#3E5C8A"))                        # roof plane (SE)
    d.line([(8, 4), (13, 5), (22, 10)], fill=rgb("#D8A238"))                                         # brass ridge
    d.rectangle([5, 14, 9, 19], fill=rgb("#141A2E"))                                                 # dark bay
    d.polygon([(7, 11), (8, 13), (7, 18), (6, 13)], fill=rgb("#F4D8FF")); d.line([(7, 11), (7, 17)], fill=rgb("#FFFFF4")) if False else None   # shard
    d.point([(7, 18), (6, 18)], fill=rgb("#B03A5C"))                                                 # cyst base
    d.ellipse([10, 1, 14, 5], fill=rgb("#D8A238")); d.ellipse([11, 2, 13, 4], fill=rgb("#40F0E0"))    # optic
    d.line([(16, 15), (19, 14)], fill=rgb("#40F0E0"))                                                # slit window
    return outline(im)

def minimap_chip_ledger():
    """3x3 own-structure chip (art_needs: 'Minimap 3x3 chip'): team square with a pearl-facet centre pixel"""
    im = blank(3, 3)
    for x in range(3):
        for y in range(3): im.putpixel((x, y), rgb("#10A0B0") + (255,))
    im.putpixel((1, 1), rgb("#F4D8FF") + (255,)); return im
