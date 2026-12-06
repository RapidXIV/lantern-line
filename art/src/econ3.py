"""Phase 3a (D46) art: Naphtha vent made map-placeable (re-crust + per-state idles), Derrick-on-vent,
Hardpan outcrops (small/large, 4 depletion states), Cairn (lesser 3x3 beacon-and-pad), expansion-site decal/marker.
Same splat pipeline / palette_b / Option B cells as Phase 2. New files only: never rewrites Phase 1/2 outputs.
Frame: +x = grid +u (screen SE), +y = grid +v (screen SW), z up (px). 1 tile = 45.25 units."""
import math, random
import numpy as np
from PIL import Image, ImageDraw
from common import *
import splat
from splat import Model, render
import nodes2, bld
import stake as ST

T = 45.25
# ---- placeholder sizes live here so Balance Bot's numbers are a one-line change (see build_phase3a.SIZES too)
VENT_CELL, VENT_PIV = nodes2.VENT_CELL, nodes2.VENT_PIV          # 96x64 / 48,40 (unchanged from Phase 2)
DER_CELL, DER_PIV = (96, 104), (48, 72)                         # Option B 2x2
CAIRN_CELL, CAIRN_PIV = (160, 168), (80, 120)                   # Option B 3x3
HP_CELL = {"small": ((64, 48), (32, 32)), "large": ((128, 80), (64, 48))}

# palette_b-only additions for Hardpan: a cool 5-step pan ramp (top reads pale) and a fresh-cut lip colour
splat.RAMPS.setdefault("pan", dict(r=["#2E2A3A", "#4A4E6A", "#8A90B0", "#B4BAD4"], out="#2E2A3A", rim=None))
splat.EMISSIVE.setdefault("lip", "#E4E2F2")
splat.EMISSIVE.setdefault("chip", "#B4BAD4"); splat.EMISSIVE.setdefault("groove", "#8A90B0"); splat.EMISSIVE.setdefault("crackc", "#4A4E6A")

def clip(m, zc):
    """drop model points above z = zc (construction / collapse) without touching other merged parts"""
    if zc is None: return m
    out = Model(); P = np.concatenate(m.P); N = np.concatenate(m.N); M = np.array(m.M, dtype=object)
    k = P[:, 2] <= zc; out.P = [P[k]]; out.N = [N[k]]; out.M = list(M[k]); return out

# =====================================================================================  (1) NAPHTHA VENT
VENT_STATES3 = ["full", "half", "low", "dry", "recrust"]

def vent_model3(state, k=-1):
    """state in VENT_STATES3. k = idle frame (-1 = static). full/half/low/dry use the Phase 2 model untouched."""
    if state == "recrust":
        m = nodes2.vent_model("dry", 0); rnd = random.Random(23)
        m.cylinder((0, 0, 12.5), 7.5, 0.5, "copper", cap=False)                 # thin brim returning (ring, not a full plate)
        m.cylinder((0, 0, 12.6), 3.0, 0.2, "copper")                             # first bead of seep in the throat
        for deg, L in ((40, 21), (72, 15)):                                      # two short thin rivulets, part way down only
            a = math.radians(deg)
            p0 = np.array([10 * math.cos(a), 10 * math.sin(a), 11.4]); p1 = np.array([L * math.cos(a), L * math.sin(a), 11.9 - (L - 12) * 0.583])
            m.capsule(p0 + [0, 0, 1.0], p1, 0.7, 0.8, "copper")
        a = math.radians(40)
        for j in range(6):                                                       # copper crust flecks on the cone shoulder
            b = rnd.uniform(-0.3, 2.2); rr = rnd.uniform(11, 17)
            m.ellipsoid((rr * math.cos(b), rr * math.sin(b), 11.9 - (rr - 12) * 0.583), (1.3, 1.1, 0.8), "copper")
        if k >= 0:
            g = [(9, 0.6), (13, 1.2), (16, 1.9)][k % 3]                          # slow glint creeping down the rivulet
            m.ellipsoid((g[0] * math.cos(a), g[0] * math.sin(a), 12.4 - max(0, g[0] - 12) * 0.583), (1.0, 1.0, 1.0), "brass")
        return m
    m = nodes2.vent_model(state, 0)
    if k >= 0 and state in ("full", "half", "low"):
        size = {"full": 1.6, "half": 1.3, "low": 1.0}[state]
        bx = [(-2, 1), (1.5, -1.5), (0.5, 2)][k % 3]
        if k % 3 == 1: m.ellipsoid((bx[0], bx[1], 13.0), (size, size, size * 0.8), "copper")
        if k % 3 == 2: m.ellipsoid((bx[0], bx[1], 13.4), (size * 0.6, size * 0.6, size * 0.5), "flash")   # small pop
        a = math.radians(20)                                                     # sheen bead running down stream 0
        t = [0.25, 0.55, 0.85][k % 3]; p = np.array([11 + 13 * t, 0, 11.6 - 7.4 * t])
        m.ellipsoid((p[0] * math.cos(a), p[0] * math.sin(a), p[2] + 0.6), (0.9, 0.9, 0.7), "brass")
    return m

def vent3(state, k=-1): return render(vent_model3(state, k), VENT_CELL, VENT_PIV, heading=0, contour=2.5, rim=False)

def vent_ground():
    """map-placement ground stain: oily dark scorch ring + cinder grit, 2x2 apron (128x64, pivot 64,32), drawn under the vent"""
    W, H = 128, 64; im = blank(W, H); px = im.load(); rnd = random.Random(31)
    for y in range(H):
        for x in range(W):
            dx, dy = (x + .5 - 64) / 62, (y + .5 - 32) / 31
            r = math.hypot(dx, dy) + 0.06 * math.sin(7 * math.atan2(dy, dx) + 1.3)
            if r > 1.0: continue
            n = rnd.random()
            if r > 0.62:                                                         # stippled sooty fringe (dither, no alpha)
                if n < (1.0 - r) * 1.1: px[x, y] = rgb("#7A6440" if n < 0.12 else "#4A4E6A") + (255,)
            elif r > 0.5:
                if n < 0.55: px[x, y] = rgb("#4A4E6A" if n < 0.35 else "#26345A") + (255,)
            else:
                px[x, y] = rgb("#26345A" if n < 0.6 else "#141A2E") + (255,)
                if 0.25 < r < 0.45 and n > 0.985: px[x, y] = rgb("#7A3A1A") + (255,)     # rare oxidised copper speck
    return im

# =====================================================================================  (2) DERRICK (pumpjack on the vent)
VENT_TOP = 12.4
# 3 Rigger work points (world units, pivot = vent centre) -> also exported as px in the manifest
DER_WORK = [(38, 4), (4, 38), (-24, 40)]           # crank side (SE) · front skid (SW) · tank valve (W)

def vent_base(dry=False):
    """vent cone under a Derrick: Phase 2 cone + crust plates, no free seep (it is piped). dry = cracked, cold."""
    m = Model(); rnd = random.Random(11)                     # same cone + crust plates as nodes2.vent_model (seed 11)
    m.cylinder((0, 0, 0), 30, 4, "tread", r_top=24, cap=False)
    m.cylinder((0, 0, 4), 24, 7, "tread", r_top=12, cap=False)
    m.cylinder((0, 0, 11), 12, 1.5, "dark", r_top=10.5, cap=False)
    m.cylinder((0, 0, 12.4), 9.5, 0.2, "dark")
    for k in range(7):
        a = rnd.uniform(0, 2 * math.pi); rr = rnd.uniform(18, 27)
        m.ellipsoid((rr * math.cos(a), rr * math.sin(a), 3), (3.5, 2.6, 2), "stone" if k % 3 else "tread")
    if not dry:
        m.cylinder((0, 0, 12.0), 8, 0.6, "copper")           # live seep held in the throat (piped, no free streams)
    else:
        for k in range(5):
            a = rnd.uniform(0, 2 * math.pi); m.capsule((8 * math.cos(a), 8 * math.sin(a), 11.6), (20 * math.cos(a), 20 * math.sin(a), 5.5), 0.4, 0.3, "dark")
    return m

def derrick_parts(ph=0, beam=0.0, on=True, sight=1, dry=False):
    m = Model()
    # skid: two rails along u clear of the cone, cross ties at the back, brass pads at the 3 work points
    for s in (-1, 1):
        m.box((0, s * 33, 1.5), (60, 3.5, 3), "steelD")
    m.box((-30, 0, 1.5), (3.5, 66, 3), "steelD")
    for (x, y) in DER_WORK: m.box((x, y, 0.6), (7, 7, 1.2), "brass", faces="+z+u+v")
    # collar jacked into the throat (ring only: the dark well stays visible)
    m.cylinder((0, 0, VENT_TOP - 1.0), 11.5, 2.4, "steel", cap=False)
    m.cylinder((0, 0, VENT_TOP + 1.4), 11.5, 0.6, "brass", cap=False)
    # samson post (A-frame) at x = -14, beam pivot on top
    top = np.array([-14.0, 0, 44.0])
    for s in (-1, 1):
        for xo in (-26, -2):
            m.capsule((xo, s * 33, 3), top + [0, s * 2.5, 0], 1.1, 0.9, "steel")
        m.capsule((-26, s * 33, 16), (-2, s * 33, 16), 0.6, 0.6, "steelD")         # lattice braces
        m.capsule((-24, s * 31, 4), (-5, s * 28, 26), 0.5, 0.5, "steelD")
    m.box(tuple(top + [0, 0, 1.2]), (5, 7, 2.4), "brass")
    # walking beam (rocks with `beam` radians); horsehead over the throat, crank/counterweight behind
    ca, sa = math.cos(beam), math.sin(beam)
    def B(l, dz=0.0): return top + [l * ca - dz * sa, 0, 3.5 + l * sa + dz * ca]
    m.capsule(B(-26), B(14), 1.6, 1.6, "steel")
    m.capsule(B(-26, 1.8), B(14, 1.8), 0.6, 0.6, "team")                           # team stripe on the beam top
    hh = [B(14 + 3 * math.sin(t), 4 - 9 * t) for t in np.linspace(0, 1, 6)]        # horsehead: curved plate
    for a_, b_ in zip(hh, hh[1:]): m.capsule(a_, b_, 2.6, 2.6, "steelD")
    rod_top = B(16.5, -5); m.capsule(rod_top, (0, 0, VENT_TOP + 1.5), 0.5, 0.5, "steel")   # polished rod into the well
    m.capsule(rod_top, rod_top + [0, 0, -2], 0.9, 0.9, "brass")
    # crank + counterweights + gearbox behind the post (rear = -x)
    gb = np.array([-36.0, 0, 8.0]); m.box(tuple(gb), (10, 12, 10), "steel"); m.box(tuple(gb + [0, 0, 5.4]), (10.5, 12.5, 0.8), "brass", faces="+z+u+v")
    crank_a = -beam * 4.0
    for s in (-1, 1):
        c = gb + [0, s * 7.5, 2]; tip = c + [9 * math.cos(crank_a + math.pi / 2), 0, 9 * math.sin(crank_a + math.pi / 2)]
        m.ellipsoid(tuple(c), (3, 0.8, 3), "brass")
        m.capsule(c, tip, 1.4, 2.6, "steelD")                                       # crank arm widening to the weight
        m.ellipsoid(tuple(tip), (4.0, 1.2, 4.0), "steelD")
        m.capsule(tip, B(-25) + [0, s * 2.0, 0], 0.6, 0.6, "steel")                  # pitman arms up to the beam tail
    # small tank (W side) + pipe from the collar
    tc = np.array([-22.0, 24.0, 3.0])
    m.cylinder(tuple(tc), 8, 15, "steel"); m.cylinder(tuple(tc + [0, 0, 15]), 8, 2.5, "steelD", r_top=5)
    m.cylinder(tuple(tc + [0, 0, 11]), 8.3, 1.4, "team", cap=False)                  # Charter band
    for j in range(3):                                                               # copper sight glass (fills while working)
        m.box(tuple(tc + [5.9, 5.0, 3.5 + 2.4 * j]), (0.6, 2.0, 1.8), "copper" if j < sight else "dark", faces="+u+v")
    m.capsule((-7, 8, VENT_TOP + 0.6), (-14, 18, VENT_TOP + 0.6), 1.3, 1.3, "steel")
    m.capsule((-14, 18, VENT_TOP + 0.6), tc + [3, -2, 13], 1.3, 1.3, "steel")
    m.cylinder((-14, 18, VENT_TOP - 1.0), 1.8, 3.2, "brass")                         # valve
    # status light on the gearbox: cyan blink (never lamp-core)
    m.ellipsoid(tuple(gb + [5.6, 6.6, 3]), (1.0, 1.0, 1.0), ("cyan" if on and ph else "teal") if not dry else ("teal" if ph else "dark"))
    return m

def derrick_model(ph=0, beam=0.0, on=True, sight=1, dry=False, zc=None, drip=-1):
    m = vent_base(dry)
    d = derrick_parts(ph, beam, on, sight, dry)
    if drip >= 0:                                                                    # working: copper drip at the collar
        d.ellipsoid((8, 7, VENT_TOP + 0.8 - drip * 1.4), (0.8, 0.8, 0.9), "copper")
    m.merge(clip(d, zc)); return m

def der(**kw): return render(derrick_model(**kw), DER_CELL, DER_PIV, heading=0, contour=3.0, rim=False)

def der_scaffold(im, frac):
    m = Model(); e = 34; h = 10 + 34 * frac
    for a in (-1, 1):
        for b in (-1, 1): m.cylinder((a * e, b * e, 0), 0.9, h, "brass")
    for z in np.arange(8, h, 10):
        for s in (-1, 1):
            m.box((s * e, 0, z), (0.8, 2 * e, 0.8), "brass"); m.box((0, s * e, z), (2 * e, 0.8, 0.8), "brass")
    out = im.copy(); out.alpha_composite(render(m, DER_CELL, DER_PIV, heading=0, contour=0, rim=False)); return out

BEAM = [-0.20, 0.0, 0.20, 0.0]
def derrick_anims():
    A = {"idle": [[der(ph=0, beam=-0.2, sight=1), der(ph=1, beam=-0.2, sight=1)]],
         "working": [[der(ph=1, beam=BEAM[k], sight=1 + (k + 1) // 2, drip=k % 3) for k in range(4)]],
         "idle_dry": [[der(ph=0, beam=0.0, sight=0, dry=True, on=False), der(ph=1, beam=0.0, sight=0, dry=True, on=False)]],
         "construction": [[der_scaffold(der(zc=3 + f * 46, on=False, sight=0), f) for f in (0.15, 0.5, 0.85)]]}
    A["death"] = [derrick_death()]
    return A

def derrick_death(seed=5):
    rnd = random.Random(seed); out = []; W, H = DER_CELL; piv = DER_PIV
    def opaque(c, y0): return [(x, y) for x in range(W) for y in range(y0, H) if c.get(x, y)[3]]
    for k, (zc, fires, smoke, rub) in enumerate(((None, 5, 0, 0), (None, 8, 2, 0), (30, 9, 2, 12), (16, 9, 3, 22), (8, 6, 3, 30), (4, 0, 1, 34))):
        im = der(zc=zc, on=False, sight=0, beam=0.15 * min(k, 2)); c = bld._C(im)
        if rub: ST.rubble(c, rnd, rub, piv[0], piv[1] - 2, 30, 13)
        pts = opaque(c, piv[1] - 60)
        if fires and pts: ST.fire(c, pts, rnd, fires, k > 1)
        if smoke: ST.smoke(c, rnd, smoke, 6, piv[1] - 22, [piv[0] - 14, piv[0], piv[0] + 12])
        out.append(c.im)
    return out
DER_FPS = {"idle": (2, 2, True), "working": (4, 6, True), "idle_dry": (2, 2, True), "construction": (3, 0, False), "death": (6, 8, False)}

def w2px(x, y, z=0, piv=DER_PIV):
    return [round(piv[0] + (x - y) * 32 / T), round(piv[1] + (x + y) * 16 / T - z)]

# =====================================================================================  (3) HARDPAN outcrops
# Cool pan-rock SLABS: flat pale tops, straight vertical cut faces with sand strata bands and drill-hole lines.
# vs rocks (smooth lavender domes, no edges, no bands) and Sinter (warm rust terraced mesa, ember cracks): never round, never warm.
HP_STATES = ["full", "cut1", "cut2", "quarried"]
# slab = (cx, cy, z0, sx, sy, h, cut_face)  cut_face: '' natural · '+u'/'+v' freshly cut (pale lip face + drill holes)
HP_SLABS = {
 "large": {
  "full":  [(-12, -10, 0, 40, 34, 18, ""), (18, -16, 0, 26, 22, 12, ""), (-16, 20, 0, 28, 22, 10, ""), (14, 14, 0, 30, 28, 15, ""),
            (-10, -8, 18, 26, 20, 9, ""), (20, -16, 12, 14, 12, 6, ""), (28, 22, 0, 10, 10, 6, "")],
  "cut1":  [(-12, -10, 0, 40, 34, 18, ""), (18, -16, 0, 26, 22, 12, ""), (-16, 20, 0, 28, 22, 10, ""), (12, 12, 0, 26, 24, 8, "+u+v"),
            (-10, -8, 18, 26, 20, 9, "+u"), (30, 22, 0, 9, 9, 4, "")],
  "cut2":  [(-12, -12, 0, 36, 30, 11, "+u+v"), (18, -16, 0, 26, 22, 6, "+u"), (-16, 20, 0, 28, 22, 6, "+v"), (12, 12, 0, 22, 20, 4, "+u+v"),
            (28, 20, 0, 8, 7, 3, "")],
  "quarried": [(-12, -12, 0, 30, 26, 3, "+u+v"), (16, -16, 0, 18, 16, 2, "+u"), (-16, 18, 0, 20, 16, 2, "+v"), (24, 18, 0, 8, 6, 3, "")],
 },
 "small": {
  "full":  [(-4, -3, 0, 24, 20, 13, ""), (9, 8, 0, 14, 12, 8, ""), (-8, 11, 0, 10, 9, 6, ""), (-3, -3, 13, 14, 11, 5, "")],
  "cut1":  [(-4, -3, 0, 24, 20, 13, ""), (9, 8, 0, 12, 10, 4, "+u+v"), (-8, 11, 0, 10, 9, 6, "")],
  "cut2":  [(-5, -4, 0, 20, 17, 7, "+u+v"), (-8, 11, 0, 9, 8, 3, "+v")],
  "quarried": [(-5, -4, 0, 18, 15, 2, "+u+v"), (8, 8, 0, 6, 5, 2, "")],
 }}
HP_SCALE = {"small": 1.15, "large": 1.3}

def slab(m, cx, cy, z0, sx, sy, h, cut, rnd):
    m.box((cx, cy, z0 + h / 2), (sx, sy, h), "pan")
    # pale lip along the two front top edges (crisp, straight)
    m.box((cx + sx / 2 - 0.4, cy, z0 + h - 0.35), (0.8, sy, 0.7), "lip", faces="+z+u")
    m.box((cx, cy + sy / 2 - 0.4, z0 + h - 0.35), (sx, 0.8, 0.7), "lip", faces="+z+v")
    # cemented sand strata bands on the visible faces (only on natural faces, straight and level)
    if h >= 6:
        for zb in np.arange(z0 + 3.2, z0 + h - 2, 4.6):
            if "+u" not in cut: m.box((cx + sx / 2 + 0.15, cy, zb), (0.3, sy - 1.5, 1.0), "sand", faces="+u")
            if "+v" not in cut: m.box((cx, cy + sy / 2 + 0.15, zb), (sx - 1.5, 0.3, 1.0), "sand", faces="+v")
    # freshly cut faces: pale planes with a row of dark drill holes
    for f in ("+u", "+v"):
        if f not in cut: continue
        if f == "+u":
            m.box((cx + sx / 2 + 0.2, cy, z0 + h / 2), (0.4, sy - 0.6, h - 0.4), "lip", faces="+u")
            for t in np.arange(-sy / 2 + 2.5, sy / 2 - 1.5, 3.2):            # half-drill grooves, full height (quarry marks)
                m.box((cx + sx / 2 + 0.5, cy + t, z0 + h / 2), (0.3, 0.7, h - 0.6), "groove", faces="+u")
        else:
            m.box((cx, cy + sy / 2 + 0.2, z0 + h / 2), (sx - 0.6, 0.4, h - 0.4), "lip", faces="+v")
            for t in np.arange(-sx / 2 + 2.5, sx / 2 - 1.5, 3.2):
                m.box((cx + t, cy + sy / 2 + 0.5, z0 + h / 2), (0.7, 0.3, h - 0.6), "groove", faces="+v")
    # straight joint cracks across big tops (geometric, never wrinkled)
    if sx >= 20 and sy >= 16 and h >= 5:
        r = rnd.random()
        if r < 0.5: m.box((cx + rnd.uniform(-sx / 5, sx / 5), cy, z0 + h + 0.1), (0.7, sy * 0.7, 0.2), "crackc", faces="+z")
        else: m.box((cx, cy + rnd.uniform(-sy / 5, sy / 5), z0 + h + 0.1), (sx * 0.7, 0.7, 0.2), "crackc", faces="+z")

def hardpan_model(size, state, k=-1):
    m = Model(); rnd = random.Random(41)
    for sl in HP_SLABS[size][state]: slab(m, *sl, rnd)
    sc = 1.0 if size == "large" else 0.6
    n_chips = {"full": 0, "cut1": 3, "cut2": 5, "quarried": 8}[state]
    for j in range(n_chips):                                       # cut blocks / spall chips on the ground (front side)
        x, y = rnd.uniform(4, 34) * sc, rnd.uniform(4, 34) * sc
        if rnd.random() < 0.5: m.box((x, y, 1.0), (3.2 * sc + 1, 2.4 * sc + 1, 2.0), "pan")
        else: m.box((x, y, 0.5), (1.6, 1.4, 1.0), "lip", faces="+z+u+v")
    if state == "quarried":                                        # straight-edged quarry floor scar (no glow, no slag)
        m.box((4 * sc, 2 * sc, 0.1), (46 * sc, 40 * sc, 0.2), "tread", faces="+z")
    return m

def hardpan(size, state):
    cell, piv = HP_CELL[size]
    return render(hardpan_model(size, state), cell, piv, heading=0, contour=2.5, rim=False, scale=HP_SCALE[size])

# =====================================================================================  (4) CAIRN (lesser 3x3 beacon-and-pad)
# NOT a Stake: square, LOW pad (Stake = octagonal plated disk + tall spire + landing disk + big halo).
# Cairn = squat stacked survey-stone cairn on a dressed square pad, one short mast, small dim beacon, 4 resource hoppers.
CAIRN_SCALE = 0.80                     # same mass rule as bld.SCALE[3]
HOPPERS = [((54, 0), "kera", "+u"), ((0, 54), "stone", "+v"), ((-54, 0), "copper", "-u"), ((0, -54), "sedge", "-v")]   # Sinter SE · Hardpan SW · Naphtha NW · Sedge NE

def cairn_model(ph=0, on=True, glint=-1):
    m = Model(); rnd = random.Random(61)
    e = 64
    m.box((0, 0, 2.5), (2 * e, 2 * e, 5), "stone")                              # dressed stone pad (square, not octagonal)
    for s in (-1, 1):                                                            # steel edge trim + team corner tabs
        m.box((s * (e - 0.4), 0, 4.6), (1.0, 2 * e, 1.0), "steelD", faces="+z+u-u")
        m.box((0, s * (e - 0.4), 4.6), (2 * e, 1.0, 1.0), "steelD", faces="+z+v-v")
    for a in (-1, 1):
        for b in (-1, 1):
            m.box((a * (e - 5), b * (e - 5), 5.4), (6, 6, 0.8), "team", faces="+z+u+v")
    m.box((0, 0, 5.4), (2 * e - 22, 2 * e - 22, 0.8), "steel", faces="+z+u+v")         # inner steel deck plate
    for t in (-e + 11, e - 11):                                                  # deck seams
        m.box((t, 0, 5.85), (0.6, 2 * e - 22, 0.1), "tread", faces="+z"); m.box((0, t, 5.85), (2 * e - 22, 0.6, 0.1), "tread", faces="+z")
    # drop-off hoppers on each edge, rim tinted by the resource it takes (all four accepted, D24)
    for (hx, hy), mat, f in HOPPERS:
        ux, uy = (1 if hx > 0 else -1 if hx < 0 else 0), (1 if hy > 0 else -1 if hy < 0 else 0)
        c = np.array([hx - ux * 8, hy - uy * 8, 5.0])
        m.box(tuple(c + [0, 0, 4]), (12 if ux else 18, 18 if ux else 12, 8), "steel")
        m.box(tuple(c + [0, 0, 8.4]), (13 if ux else 19, 19 if ux else 13, 0.8), "brass", faces="+z+u+v")
        m.box(tuple(c + [0, 0, 8.9]), (8 if ux else 13, 13 if ux else 8, 0.4), mat, faces="+z")
        m.box(tuple(c + [ux * 6.3, uy * 6.3, 3.5]), (0.6 if ux else 10, 10 if ux else 0.6, 5), "dark", faces=f)   # chute mouth
    # the cairn proper: dressed survey blocks stacked in rotating courses, squat (well under half the Stake's height)
    courses = [(36, 8), (28, 8), (21, 7), (14, 6)]
    z = 5.0
    for i, (w, h) in enumerate(courses):
        if i % 2 == 0:
            for s_ in (-1, 1): m.box((s_ * w / 4, 0, z + h / 2), (w / 2 - 1.2, w, h), "pan")
        else:
            for s_ in (-1, 1): m.box((0, s_ * w / 4, z + h / 2), (w, w / 2 - 1.2, h), "pan")
        m.box((w / 2 - 0.3, 0, z + h - 0.3), (0.6, w, 0.6), "lip", faces="+z+u")
        m.box((0, w / 2 - 0.3, z + h - 0.3), (w, 0.6, 0.6), "lip", faces="+z+v")
        z += h
    # brass survey band + short mast + small dim beacon (sconce-sized cage, no rays, no landing disk)
    m.box((0, 0, z - 1.0), (15, 15, 2.0), "brass", faces="+z+u+v")
    top = z + 30
    m.cylinder((0, 0, z - 1), 1.9, top - z + 1, "steel")
    for k in range(4): m.cylinder((0, 0, z + 5 + k * 6), 2.3, 1.0, "brass", cap=False)
    m.capsule((0, 0, top - 6), (9, 0, top - 2), 0.5, 0.5, "steelD")                  # survey vane arm
    m.box((9.5, 0, top - 1), (1.0, 5, 3), "team", faces="+u+v+z")
    for k in range(4):
        a = math.pi / 4 + k * math.pi / 2
        m.capsule((4.2 * math.cos(a), 4.2 * math.sin(a), top), (4.2 * math.cos(a), 4.2 * math.sin(a), top + 11), 0.55, 0.55, "team")
    m.box((0, 0, top), (8, 8, 1.0), "steelD")
    m.cylinder((0, 0, top + 11), 3.6, 1.6, "steelD", r_top=1.2)
    m.ellipsoid((0, 0, top + 5.5), (3.2, 3.2, 3.6), "lamp" if on else "dark")
    if on and ph: m.ellipsoid((0, 0, top + 5.5), (5.6, 5.6, 0.6), "halo")      # dimmer, smaller halo than the Stake (no rays)      # dimmer, smaller halo than the Stake
    if glint >= 0:                                                               # deposit flash on a hopper (event)
        (hx, hy), mat, f = HOPPERS[glint]
        m.ellipsoid((hx * 0.85, hy * 0.85, 16), (2.6, 2.6, 2.6), "flash")
    return m

def cairn(zc=None, **kw):
    return render(cairn_model(**kw), CAIRN_CELL, CAIRN_PIV, heading=0, contour=3.0, rim=False, zclip=zc, scale=CAIRN_SCALE)

def cairn_scaffold(im, frac):
    m = Model(); e = 66; h = 10 + 30 * frac
    for a in (-1, 1):
        for b in (-1, 1): m.cylinder((a * e, b * e, 0), 0.9, h, "brass")
    for zz in np.arange(8, h, 10):
        for s in (-1, 1):
            m.box((s * e, 0, zz), (0.8, 2 * e, 0.8), "brass"); m.box((0, s * e, zz), (2 * e, 0.8, 0.8), "brass")
    out = im.copy(); out.alpha_composite(render(m, CAIRN_CELL, CAIRN_PIV, heading=0, contour=0, rim=False, scale=CAIRN_SCALE)); return out

def cairn_death(seed=7):
    rnd = random.Random(seed); out = []; W, H = CAIRN_CELL; piv = CAIRN_PIV
    def opaque(c, y0): return [(x, y) for x in range(W) for y in range(y0, H) if c.get(x, y)[3]]
    for k, (zc, fires, smoke, rub) in enumerate(((None, 6, 0, 0), (None, 10, 2, 0), (40, 12, 3, 24), (24, 12, 3, 44), (11, 8, 3, 60), (6, 0, 1, 66))):
        im = cairn(zc=zc, on=False); c = bld._C(im)
        if rub: ST.rubble(c, rnd, rub, piv[0], piv[1] - 4, 48, 21)
        pts = opaque(c, piv[1] - 70)
        if fires and pts: ST.fire(c, pts, rnd, fires, k > 1)
        if smoke: ST.smoke(c, rnd, smoke, 8, piv[1] - 24, [piv[0] - 25, piv[0], piv[0] + 20])
        out.append(c.im)
    return out

def cairn_anims():
    return {"idle": [[cairn(ph=0), cairn(ph=1)]],
            "deposit": [[cairn(ph=1, glint=0), cairn(ph=1, glint=1), cairn(ph=1, glint=2), cairn(ph=1, glint=3)]],
            "construction": [[cairn_scaffold(cairn(zc=3 + f * 50, on=False), f) for f in (0.15, 0.5, 0.85)]],
            "death": [cairn_death()]}
CAIRN_FPS = {"idle": (2, 2, True), "deposit": (4, 0, False), "construction": (3, 0, False), "death": (6, 8, False)}

# ---- expansion site (fixed sites only, D46): permanent ground decal + armed-ghost marker overlay (192x96, pivot 96,48)
def _diamond_pts(W, H, inset):
    cx, cy = W / 2, H / 2; hw, hh = W / 2 - inset * 2, H / 2 - inset
    return cx, cy, hw, hh

def site_decal():
    """unclaimed Cairn site: 4 corner survey pegs (bone flags) + a scuffed, stippled claim diamond in sand tones. No team colour."""
    W, H = 192, 96; im = blank(W, H); px = im.load(); rnd = random.Random(71)
    cx, cy, hw, hh = _diamond_pts(W, H, 6)
    for y in range(H):
        for x in range(W):
            r = abs(x + .5 - cx) / hw + abs(y + .5 - cy) / hh
            n = rnd.random()
            if 0.93 < r < 1.0 and n < 0.55: px[x, y] = rgb("#7A6440" if n < 0.3 else "#A08A5A") + (255,)          # scuffed edge line
            elif r < 0.93 and n < 0.018: px[x, y] = rgb("#7A6440") + (255,)                                     # trampled grit
            elif r < 0.25 and n < 0.06: px[x, y] = rgb("#C8B07A") + (255,)                                       # cleared centre
    d = ImageDraw.Draw(im)
    for (x, y) in ((cx, cy - hh), (cx + hw, cy), (cx, cy + hh), (cx - hw, cy)):                                   # corner pegs
        x, y = int(x), int(y)
        d.line([(x, y - 9), (x, y)], fill=rgb("#7A3A1A")); d.point([(x, y + 1)], fill=rgb("#2E2A3A"))
        d.polygon([(x + 1, y - 9), (x + 5, y - 8), (x + 1, y - 6)], fill=rgb("#E6DCC4"))
    for (x, y) in ((cx - 3, cy), (cx + 3, cy), (cx, cy - 2), (cx, cy + 2)): d.point([(int(x), int(y))], fill=rgb("#7A6440"))   # centre survey mark
    d.point([(int(cx), int(cy))], fill=rgb("#2E2A3A"))
    return im

def site_marker(phase=0):
    """shown only while a Cairn ghost is armed (UI/UX 3.1): dashed lamp-gold footprint diamond; 2-frame marching dashes.
    Shape language: diamond + corner ticks (the rally is a cyan flag + long dashes, so they never collide)."""
    W, H = 192, 96; im = blank(W, H); px = im.load()
    cx, cy, hw, hh = _diamond_pts(W, H, 2)
    corners = [(cx, cy - hh), (cx + hw, cy), (cx, cy + hh), (cx - hw, cy)]
    for i in range(4):
        (x0, y0), (x1, y1) = corners[i], corners[(i + 1) % 4]
        n = int(max(abs(x1 - x0), abs(y1 - y0)))
        for t in range(n + 1):
            x = round(x0 + (x1 - x0) * t / n); y = round(y0 + (y1 - y0) * t / n)
            on = ((t + phase * 4) // 4) % 2 == 0
            if on and 0 <= x < W and 0 <= y < H:
                px[x, y] = rgb("#FFF08C") + (255,)
                if 0 <= y + 1 < H: px[x, y + 1] = rgb("#D8A238") + (255,)
    d = ImageDraw.Draw(im)
    for (x, y) in corners:                                                        # solid corner ticks
        x, y = int(min(max(x, 2), W - 3)), int(min(max(y, 1), H - 3))
        d.rectangle([x - 1, y - 1, x + 1, y + 1], fill=rgb("#FFF08C"))
    return im

# =====================================================================================  UI: icons, resource icon, minimap chips, work-point marker
def icon_derrick():
    """hand-placed 24x24 pumpjack silhouette on a vent (the splat render is unreadable at icon size)"""
    from ui import outline
    im = blank(24, 24); d = ImageDraw.Draw(im)
    d.polygon([(12, 21), (22, 21), (20, 17), (14, 17)], fill=rgb("#26345A"))                 # vent cone
    d.line([(15, 17), (19, 17)], fill=rgb("#D06A30")); d.point([(16, 18), (18, 19)], fill=rgb("#7A3A1A"))   # copper seep at the throat
    d.line([(1, 21), (22, 21)], fill=rgb("#3E5C8A")); d.line([(1, 22), (22, 22)], fill=rgb("#26345A"))      # skid
    d.line([(6, 20), (10, 8)], fill=rgb("#6688B8")); d.line([(13, 20), (10, 8)], fill=rgb("#3E5C8A"))      # A-frame
    d.line([(8, 14), (12, 14)], fill=rgb("#3E5C8A"))
    d.ellipse([1, 13, 7, 19], fill=rgb("#3E5C8A")); d.point([(4, 16)], fill=rgb("#F0C870"))                # counterweight crank
    d.line([(3, 9), (4, 15)], fill=rgb("#9CC0E0"))                                                            # pitman arm
    d.line([(2, 9), (18, 6)], fill=rgb("#9CC0E0"), width=2); d.line([(3, 8), (17, 5)], fill=rgb("#40F0E0"))  # walking beam + team stripe
    d.rectangle([9, 7, 11, 8], fill=rgb("#D8A238"))                                                           # beam pivot
    d.polygon([(17, 4), (21, 4), (21, 7), (19, 11), (18, 11)], fill=rgb("#26345A")); d.line([(21, 4), (21, 7)], fill=rgb("#6688B8"))   # horsehead
    d.line([(19, 11), (17, 17)], fill=rgb("#D8A238"))                                                         # polished rod into the well
    return outline(im)

def icon_cairn():
    import ui2
    return ui2.model_icon(cairn_model(ph=1), 0.17, (12, 18))

def res_hardpan():
    im = blank(12, 12); d = ImageDraw.Draw(im)
    d.polygon([(1, 5), (6, 2), (11, 5), (6, 8)], fill=rgb("#E4E2F2"))              # pale flat top
    d.polygon([(1, 5), (6, 8), (6, 11), (1, 8)], fill=rgb("#B4BAD4"))               # lit face
    d.polygon([(6, 8), (11, 5), (11, 8), (6, 11)], fill=rgb("#8A90B0"))             # shade face
    d.line([(1, 7), (5, 9)], fill=rgb("#C8B07A")); d.line([(7, 9), (11, 7)], fill=rgb("#A08A5A"))   # strata band
    from ui import outline
    return outline(im, "#2E2A3A")

def minimap_chips3():
    def P(im, x, y, h): im.putpixel((x, y), rgb(h) + (255,))
    hp = blank(3, 1); [P(hp, x, 0, "#E4E2F2") for x in range(3)]                    # pale bar (art_v5)
    cr = blank(4, 4); [P(cr, x, y, "#10A0B0") for x in range(4) for y in range(4)]; P(cr, 1, 1, "#FFF08C"); P(cr, 2, 1, "#FFF08C")   # own Cairn: team square + small beacon
    dr = blank(2, 2); [P(dr, x, y, "#10A0B0") for x in range(2) for y in range(2)]; P(dr, 1, 1, "#D06A30")                         # own Derrick: team + copper
    st = blank(4, 4); [P(st, x, y, "#7A6440") for x in range(4) for y in range(4) if x in (0, 3) or y in (0, 3)]                    # empty Cairn site: hollow sand square
    return {"hardpan_bar_3x1": hp, "cairn_4x4": cr, "derrick_2x2": dr, "cairn_site_4x4": st}

def work_point_marker():
    """small brass diamond drawn on each Derrick work point while it is selected (UI/UX 3.2). 9x5, pivot 4,2."""
    im = blank(9, 5); d = ImageDraw.Draw(im)
    d.polygon([(0, 2), (4, 0), (8, 2), (4, 4)], outline=rgb("#141A2E"), fill=rgb("#D8A238")); d.point([(4, 1)], fill=rgb("#F0C870"))
    return im
