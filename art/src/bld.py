"""Phase 2 structures via splat.py (Option B mass cells, pivot = footprint centre).
1 tile = 45.25 world units (iso 64x32). 3x3 = 160x168 / 80,120 · 2x2 = 96x104 / 48,72."""
import math, random
import numpy as np
from PIL import Image
from common import *
from splat import Model, render
import stake as ST

T = 45.25
SIZES = {3: ((160, 168), (80, 120)), 2: ((96, 104), (48, 72))}
SCALE = {3: 0.80, 2: 0.74}     # mass width <= Option B cell; the apron decal covers the full footprint

def foundation(m, n, h=4, trim=True):
    e = n * T - 8
    m.box((0, 0, h / 2), (e, e, h), "steel")
    if trim:
        for s in (-1, 1):
            m.box((s * (e / 2 - 0.3), 0, h - 0.6), (0.8, e, 1.2), "team", faces="+u-u+z")
            m.box((0, s * (e / 2 - 0.3), h - 0.6), (e, 0.8, 1.2), "team", faces="+v-v+z")
    for (a, b) in ((1, 1), (1, -1), (-1, 1)):
        m.box((a * (e / 2 - 4), b * (e / 2 - 4), h + 0.4), (2.5, 2.5, 0.8), "brass", faces="+z")

def gable(m, c, L, W, wall_h, roof_h, wall="steel", roof="steelD", along="u"):
    cx, cy, cz = c
    m.box((cx, cy, cz + wall_h / 2), (L, W, wall_h) if along == "u" else (W, L, wall_h), wall)
    ov = 2.5
    if along == "u":
        for s in (-1, 1):
            a = np.array([cx - L / 2 - ov, cy + s * (W / 2 + ov), cz + wall_h]); b = a + [L + 2 * ov, 0, 0]
            top = np.array([cx - L / 2 - ov, cy, cz + wall_h + roof_h])
            m.quad(a, b, top, roof)
        for su in (-1, 1):
            p = cx + su * (L / 2)
            m.tri((p, cy - W / 2, cz + wall_h), (p, cy + W / 2, cz + wall_h), (p, cy, cz + wall_h + roof_h), wall)
        m.box((cx, cy, cz + wall_h + roof_h + 0.4), (L + 2 * ov, 1.4, 1.0), "brass", faces="+z+u+v")
    else:
        for s in (-1, 1):
            a = np.array([cx + s * (W / 2 + ov), cy - L / 2 - ov, cz + wall_h]); b = a + [0, L + 2 * ov, 0]
            top = np.array([cx, cy - L / 2 - ov, cz + wall_h + roof_h])
            m.quad(a, b, top, roof)
        for sv in (-1, 1):
            p = cy + sv * (L / 2)
            m.tri((cx - W / 2, p, cz + wall_h), (cx + W / 2, p, cz + wall_h), (cx, p, cz + wall_h + roof_h), wall)

def lamp_post(m, c, h, on=True, ph=0):
    m.cylinder(c, 0.9, h, "steel")
    top = np.array(c, float) + [0, 0, h]
    m.ellipsoid(top + [0, 0, 1.2], (1.6, 1.6, 1.6), "lamp" if on else "dark")
    if on and ph: m.ellipsoid(top + [0, 0, 1.2], (2.6, 2.6, 0.5), "halo")

# ---------------- Yard: low bunkhouse, single front ramp, gaffs racked under the eave, no stacks
def yard(ph=0, produce=-1, on=True):
    m = Model(); foundation(m, 3)
    gable(m, (-6, -4, 4), 92, 56, 20, 14, along="u")
    # door + ramp on the +u (SE-facing) end
    m.box((40.3, -4, 12), (1.2, 18, 16), "dark", faces="+u")
    glow = "amber" if produce in (1, 2) else "teal"
    m.box((40.9, -4, 21), (0.6, 18, 1.4), glow, faces="+u")
    for k in range(7):
        m.box((42 + k * 2.2, -4, 4 + 6 - k * 0.9 - 0.5), (2.2, 18, 1.0), "steelD", faces="+z+u")
    # rack of gaffs (pavises) under the eave on the +v (SW-facing) side
    for k in range(5):
        x = -40 + k * 14
        m.quad((x, 26.5, 5), (x + 8, 26.5, 5), (x + 0.5, 28.5, 19), "brass")
        m.quad((x + 1, 26.8, 6), (x + 7, 26.8, 6), (x + 1.5, 28.6, 17.5), "steel")
        m.box((x + 4, 27.6, 12), (0.8, 0.6, 9), "team", faces="+v")
        m.capsule((x + 10, 27.5, 5), (x + 10.5, 28.5, 20), 0.5, 0.5, "brass")
    # windows on the +v wall
    for k in range(4):
        m.box((-30 + k * 16, 24.3, 14), (6, 0.8, 3), "cyan" if on else "dark", faces="+v")
    lamp_post(m, (55, 55, 4), 16, on, ph); lamp_post(m, (-55, 55, 4), 12, on, 1 - ph)
    if produce >= 0:
        for k in range(produce + 1):
            m.ellipsoid((48, 14 - k * 5, 10), (1.2, 1.2, 1.2), "flash")
    return m

# ---------------- Range: boxy foundry with two shot-silos, mid-height
def range_(ph=0, produce=-1, on=True):
    m = Model(); foundation(m, 3)
    m.box((4, 4, 4 + 20), (78, 72, 40), "steel")
    m.box((4, 4, 44.6), (80, 74, 1.2), "steelD", faces="+z+u+v")
    for k in range(5): m.box((-30 + k * 16, 40.5, 36), (8, 0.8, 2), "cyan" if on else "dark", faces="+v")
    # furnace door on +u with glow
    m.box((43.4, 4, 16), (1.2, 26, 22), "dark", faces="+u")
    fire = produce in (1, 2, 3)
    for k in range(5):
        m.box((44.0, -6 + k * 5, 8 + (k % 2) * 2), (0.6, 3, 4 + (2 if fire else 0)), "ember" if (k + max(produce, 0)) % 2 else "hot", faces="+u")
    # two shot-silos at the back
    for sv in (-1, 1):
        c = (-30, sv * 26, 4)
        m.cylinder(c, 13, 70, "steel", cap=False)
        m.cylinder((c[0], c[1], 74), 13, 9, "steelD", r_top=3)
        for z in (24, 50): m.cylinder((c[0], c[1], z), 13.4, 2, "brass", cap=False)
        m.box((c[0] + 9.5, c[1], 40), (1, 2.5, 60), "team", faces="+u")
        m.cylinder((c[0], c[1], 83), 1.2, 4, "steel")
    m.box((-10, -30, 4 + 8), (24, 12, 16), "steelD")      # ammo hopper
    lamp_post(m, (55, 55, 4), 14, on, ph)
    if produce >= 0:
        for k in range(3):
            m.ellipsoid((47 + k * 2, -6 + ((k * 7 + produce * 5) % 22), 6 + (k * 5 + produce * 3) % 14), (0.8, 0.8, 0.8), "flash")
    return m

# ---------------- Pit: sunken 3x3 revetment, raised gantry, Mortar tubes at the lip; mass low
def pit(ph=0, produce=-1, on=True):
    m = Model(); e = 3 * T - 8
    inner = e - 28
    for s in (-1, 1):                                    # revetment walls around a dark pit
        m.box((s * (e / 2 - 7), 0, 6), (14, e, 12), "steel")
        m.box((0, s * (e / 2 - 7), 6), (inner, 14, 12), "steel")
        m.box((s * (e / 2 - 0.3), 0, 10.3), (0.8, e, 1.2), "team", faces="+u-u+z")
    m.box((0, 0, 0.5), (inner, inner, 1), "dark", faces="+z")
    for k in range(-2, 3): m.box((k * 16, 0, 1.2), (1.2, inner, 0.4), "steelD", faces="+z")
    for k in range(-1, 2): m.box((k * 22, 10, 4), (14, 10, 6), "steelD")          # shell crates in the pit
    # gantry: two pylons + crossbeam + hoist
    for sv in (-1, 1):
        m.box((0, sv * 44, 4 + 17), (6, 6, 34), "steel")
    m.box((0, 0, 40), (8, 96, 5), "brass")
    m.box((4 * (produce if produce >= 0 else 0) - 6, 0, 34), (8, 8, 6), "steelD")
    m.capsule((4 * (produce if produce >= 0 else 0) - 6, 0, 31), (4 * (produce if produce >= 0 else 0) - 6, 0, 18 + (produce % 2 if produce >= 0 else 0) * 3), 0.5, 0.5, "steel")
    # Mortar tubes at the front lip (+u / +v sides)
    for (x, y) in ((54, -30), (54, 0), (54, 30), (-30, 54), (0, 54)):
        d = np.array([0.45 * np.sign(x), 0.45 * np.sign(y), 0.77])
        m.cylinder((x, y, 12), 5, 3, "steel")
        m.capsule((x, y, 14), np.array([x, y, 14]) + d * 18, 3.2, 3.0, "steelD")
        m.capsule(np.array([x, y, 14]) + d * 9, np.array([x, y, 14]) + d * 10.5, 3.6, 3.6, "brass")
    lamp_post(m, (-58, -58, 2), 16, on, ph)
    return m

# ---------------- Billet: humble 2x2 stacked-crate bunk, horizontal, unarmed, no beacon
def billet(ph=0, on=True):
    m = Model(); foundation(m, 2, h=3, trim=False)
    m.box((-4, 0, 3 + 8), (58, 40, 16), "steel")
    m.box((-14, -4, 19 + 5), (34, 28, 10), "olive")           # stacked crate with tarp
    m.box((14, 8, 19 + 3), (20, 16, 6), "steelD")
    for k in range(3): m.box((-30 + k * 18, 20.4, 12), (8, 0.8, 3), "cyan" if on else "dark", faces="+v")
    m.box((25.5, 0, 9), (1.2, 12, 12), "dark", faces="+u")
    m.box((26.1, 0, 15.6), (0.6, 12, 1.0), "amber" if ph else "teal", faces="+u")
    for k in range(4): m.box((-28 + k * 18, -20.4, 7), (1.2, 0.8, 8), "brass", faces="-v")
    for (x, y) in ((-20, 21), (0, 21), (18, 21)): m.box((x, y + 1, 4), (8, 4, 2), "brass", faces="+z+v+u")
    return m

MODELS = {"yard": (yard, 3), "range": (range_, 3), "pit": (pit, 3), "billet": (billet, 2)}

def rend(name, **kw):
    fn, n = MODELS[name]; cell, piv = SIZES[n]
    zc = kw.pop("zclip", None)
    return render(fn(**kw), cell, piv, heading=0, contour=3.0, rim=False, zclip=None if zc is None else zc, scale=SCALE[n])

class _C:          # adapter so stake.py's fire / smoke / rubble helpers can draw on any cell
    def __init__(s, im): s.im = im; s.px = im.load(); s.w, s.h = im.size
    def p(s, x, y, hx):
        if 0 <= x < s.w and 0 <= y < s.h: s.px[x, y] = rgb(hx) + (255,)
    def get(s, x, y): return s.px[x, y] if 0 <= x < s.w and 0 <= y < s.h else (0, 0, 0, 0)

def scaffold(im, n, frac):
    """construction overlay: brass poles + braces around the footprint up to the current height"""
    cell, piv = SIZES[n]; m = Model(); e = n * T - 10; h = 10 + 30 * frac
    for a in (-1, 1):
        for b in (-1, 1):
            m.cylinder((a * e / 2, b * e / 2, 0), 0.9, h, "brass")
    for z in np.arange(8, h, 10):
        for s in (-1, 1):
            m.box((s * e / 2, 0, z), (0.8, e, 0.8), "brass"); m.box((0, s * e / 2, z), (e, 0.8, 0.8), "brass")
    sc = render(m, cell, piv, heading=0, contour=0, rim=False, scale=SCALE[n])
    out = im.copy(); out.alpha_composite(sc); return out

def construction(name):
    fn, n = MODELS[name]
    frames = []
    for frac in (0.15, 0.5, 0.85):
        z = 3 + frac * 48
        frames.append(scaffold(rend(name, zclip=z, on=False), n, frac))
    return frames

def death(name, seed=3):
    fn, n = MODELS[name]; cell, piv = SIZES[n]; rnd = random.Random(seed)
    W, H = cell; out = []
    cols = [piv[0] - 25, piv[0], piv[0] + 20]
    def opaque(c, y0): return [(x, y) for x in range(W) for y in range(y0, H) if c.get(x, y)[3]]
    for k, (zc, fires, smoke, rub) in enumerate(((None, 6, 0, 0), (None, 10, 2, 0), (42, 12, 3, 20), (25, 12, 3, 40), (11, 8, 3, 60), (6, 0, 1, 70))):
        im = rend(name, zclip=zc, on=False); c = _C(im)
        if rub: ST.rubble(c, rnd, rub, piv[0], piv[1] - 4, int(n * 16), int(n * 7))
        pts = opaque(c, piv[1] - 60)
        if fires and pts: ST.fire(c, pts, rnd, fires, k > 1)
        if smoke: ST.smoke(c, rnd, smoke, 8, piv[1] - 20, cols)
        out.append(c.im)
    return out

def build(name, prod=True):
    A = {"idle": [[rend(name, ph=0), rend(name, ph=1)]]}
    if prod and name != "billet":
        A["produce"] = [[rend(name, ph=k % 2, produce=k) for k in range(4)]]
    A["construction"] = [construction(name)]
    A["death"] = [death(name)]
    return A
FPS = {"idle": (2, 2, True), "produce": (4, 6, True), "construction": (3, 0, False), "death": (6, 8, False)}
