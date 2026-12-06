"""Phase 3B slice 1 (D84) art: Common Pearl + Mother-pearl (+ 6x10 carry glyph), Granuloma R1-R3, Ashlar.
Same splat pipeline / palette_b (+ enemy_v2 union for the check) / Option B cells as the Phase 3a art. CANDIDATE: the builder writes
to art_final/candidates/phase3b_slice1/ only. Frame: +x = grid +u (screen SE), +y = grid +v (screen SW), z up (px). 1 tile = 45.25 units."""
import math, random
import numpy as np
from PIL import Image
from common import *
import splat
from splat import Model, render
import econ3   # registers the 'pan' Hardpan ramp (palette_b only)

T = 45.25
# ------------------------------------------------------------------ ramps (all palette_b; no new colours)
# Granuloma hue choice: SCAR-PLUM. Body = wine shadow #6A1838 -> creep plum #6A2A48 (the D30 'creep' terrain hex) and NO rose
# step (the Burr owns #B03A5C/#E0607A, used here only in the hurt flash); calcified plates in the shared bone/keratin (wound) ramp. Burr = bright rose,
# Fray = coral, Scute = jade, Quill = violet-magenta: the camp is the only dark plum + bone-plate mass, and it is 2-3 tiles big.
splat.RAMPS["scar"] = dict(r=["#2A0C1A", "#6A1838", "#6A2A48", "#6A2A48"], out="#2A0C1A", rim=None)
splat.RAMPS["calc"] = dict(r=["#7A3A1A", "#C88050", "#E6DCC4"], out="#2A0C1A", rim=None)
splat.RAMPS["creep"] = dict(r=["#2A0C1A", "#6A2A48"], out="#2A0C1A", rim=None)
splat.RAMPS["shard"] = dict(r=["#8A90B0", "#B4BAD4", "#F4D8FF"], out="#141A2E", rim=None)        # same as the Ledger plinth shard
splat.RAMPS["mshard"] = dict(r=["#8A90B0", "#B89CFF", "#B89CFF"], out="#141A2E", rim=None)      # mother: lilac lit facet
splat.RAMPS["dullshard"] = dict(r=["#2A0C1A", "#6A1838", "#B03A5C"], out="#2A0C1A", rim=None)    # R1 sealed (no flash)
# hurt-flash overlays (2@12, f0): every organic ramp jumps toward rose / bone
FLASH = {"scar": dict(r=["#6A1838", "#B03A5C", "#E0607A", "#FFA0B0"], out="#2A0C1A", rim=None),
         "calc": dict(r=["#C88050", "#E6DCC4", "#E6DCC4"], out="#2A0C1A", rim=None),
         "creep": dict(r=["#6A1838", "#B03A5C"], out="#2A0C1A", rim=None),
         "kera": dict(r=["#8A5418", "#C88050", "#C88050", "#E6DCC4"], out="#2A0C1A", rim=None)}
splat.ORGANIC |= {"scar", "calc", "creep"}

# =====================================================================================  (1) PEARLS (hand-placed pixels)
PEARL = {"common": dict(cell=(16, 20), piv=(8, 16)), "mother": dict(cell=(24, 28), piv=(12, 24))}
OUT_SHARD, OUT_CYST = "#141A2E", "#2A0C1A"

def _outline(im, fam):
    """1 px outline: each empty pixel touching the mass takes the outline of its neighbour's family (shard indigo / cyst wine-black)"""
    W, H = im.size; src = im.load(); out = im.copy(); op = out.load()
    for y in range(H):
        for x in range(W):
            if src[x, y][3]: continue
            for dx, dy in ((0, 1), (1, 0), (-1, 0), (0, -1)):
                xx, yy = x + dx, y + dy
                if 0 <= xx < W and 0 <= yy < H and src[xx, yy][3]:
                    op[x, y] = rgb(fam.get((xx, yy), OUT_CYST)) + (255,); break
    return out

def pearl(kind, f=0, cyst=True):
    """faceted precursor shard standing in a cyst jacket. kind common 16x20 / mother 24x28; f = idle frame (f1 = facet flash)"""
    cell, (cx, by) = PEARL[kind]["cell"], PEARL[kind]["piv"]
    im = blank(*cell); px = im.load(); fam = {}
    def P(x, y, h, shard):
        if 0 <= x < cell[0] and 0 <= y < cell[1]:
            px[x, y] = rgb(h) + (255,)
            if shard: fam[(x, y)] = OUT_SHARD
            else: fam.pop((x, y), None)
    big = kind == "mother"
    # cyst jacket: flat wine knot round the foot (ground contact = pivot row)
    if cyst:
        rx, ry = (8.5, 3.2) if big else (5.6, 2.3)
        for y in range(by - 5, by + 3):
            for x in range(cell[0]):
                e = ((x + .5 - cx) / rx) ** 2 + ((y + .5 - (by - .5)) / ry) ** 2
                if e <= 1: P(x, y, "#6A1838" if (y > by - 1 or e > .55) else "#B03A5C", False)
        flecks = [(-4, -1, "#C88050"), (-3, -2, "#7A3A1A"), (3, 0, "#7A3A1A"), (4, -1, "#E0607A")] if not big else \
                 [(-6, -1, "#C88050"), (-5, -2, "#7A3A1A"), (-4, 0, "#7A3A1A"), (5, -1, "#E0607A"), (6, 0, "#7A3A1A"), (3, 1, "#2A0C1A"), (-2, 1, "#2A0C1A")]
        for dx, dy, h in flecks: P(cx + dx, by + dy, h, False)
    # shard columns: x0..x1, pointed top, sunk into the cyst
    if big:
        cols = {-5: "M", -4: "M", -3: "M", -2: "M", -1: "C", 0: "m", 1: "m", 2: "m", 3: "d"}
        top0, bot = 2, by - 2; slope = 2.2
        LUT = {"M": "#B89CFF", "C": "#F4D8FF", "m": "#8A90B0", "d": "#4A4E6A"}
    else:
        cols = {-3: "P", -2: "P", -1: "l", 0: "l", 1: "m", 2: "m"}
        top0, bot = 2, by - 1; slope = 2.4
        LUT = {"P": "#F4D8FF", "l": "#B4BAD4", "m": "#8A90B0"}
    xs = sorted(cols); mid = (xs[0] + xs[-1]) / 2
    for dx in xs:
        top = round(top0 + slope * abs(dx + 0.5 - mid))
        for y in range(top, bot + 1): P(cx + dx, y, LUT[cols[dx]], True)
    # facet break lines + bright leading edge
    if big:
        for y in range(top0 + 3, bot + 1): P(cx + 0, y, "#8A90B0", True)
        P(cx - 1, top0 + 1, "#F4D8FF", True)
    else:
        P(cx - 1, top0 + 1, "#F4D8FF", True); P(cx, top0 + 1, "#F4D8FF", True)
    # idle f1 facet flash: a short diagonal glint across the faces
    if f == 1:
        g = [(-2, 6), (-1, 5), (0, 5), (1, 4)] if not big else [(-4, 9), (-3, 8), (-2, 7), (-1, 6), (0, 6), (1, 5)]
        for dx, dy in g: P(cx + dx, dy, "#F4D8FF", True)
    return _outline(im, fam)

def carry_glyph(f=0):
    """6x10 mother-pearl back glyph (shard + brass strap); f1 = the same 2@2 facet flash as the pickup"""
    rows = ["..oo..",
            ".oMCo.",
            ".oMCmo",
            "oMMCmo",
            "oMMCmo",
            "oBBBBo",
            "oMMCmo",
            "oMMCmo",
            ".oMCmo",
            "..oooo"]
    K = {"o": "#141A2E", "M": "#B89CFF", "C": "#F4D8FF", "m": "#8A90B0", "B": "#D8A238"}
    im = blank(6, 10); place(im, rows, K, 0, 0)
    if f == 1: im.putpixel((2, 3), rgb("#F4D8FF") + (255,)); im.putpixel((4, 2), rgb("#F4D8FF") + (255,))
    return im

# =====================================================================================  (2) GRANULOMA R1-R3 (scar-knot camp)
GR = {1: dict(cell=(96, 104), piv=(48, 72), scale=0.74, n=2),
      2: dict(cell=(160, 168), piv=(80, 120), scale=0.80, n=3),
      3: dict(cell=(160, 184), piv=(80, 136), scale=0.80, n=3)}
FRONT = math.radians(45)          # +u+v = toward the camera (screen S)

class Part:
    def __init__(s, kind, c): s.m = Model(); s.kind = kind; s.c = np.array(c, float)

def granuloma_parts(tier, swell=1.0, seed=None):
    """list of Part. kinds: creep, plinth, shard, wall, plate, cord, cavity"""
    rnd = random.Random(seed if seed is not None else 70 + tier); P = []
    R = {1: 26, 2: 40, 3: 41}[tier]                          # wall ring radius (world units, before render scale)
    def part(kind, c=(0, 0, 0)): p = Part(kind, c); P.append(p); return p.m
    # creep ring: low lumpy plum mat attached to the wall foot (part of the camp, pickable; no separate apron cell)
    cr = R + {1: 12, 2: 16, 3: 18}[tier]
    m = part("creep")
    for k in range(18):
        a = 2 * math.pi * k / 18 + rnd.uniform(-.12, .12); rr = cr * rnd.uniform(.82, 1.0)
        m.ellipsoid((rr * math.cos(a) * .9, rr * math.sin(a) * .9, 0.2), (rnd.uniform(9, 14), rnd.uniform(9, 14), 1.6), "creep")
    m.ellipsoid((0, 0, 0.2), (cr * .85, cr * .85, 1.4), "creep")
    # plinth (low calcified drum) + the held shard
    m = part("plinth"); m.cylinder((0, 0, 0), {1: 9, 2: 12, 3: 14}[tier], {1: 6, 2: 7, 3: 8}[tier], "kera")
    pz = {1: 6, 2: 7, 3: 8}[tier]
    if tier == 3:                                                               # calcified core pillar lifts the Mother-pearl above the crown
        m.cylinder((0, 0, pz), 9.5, 22, "kera"); m.cylinder((0, 0, pz + 21), 11, 2.5, "calc"); pz += 23
    m = part("shard", (0, 0, pz))
    if tier == 1:
        m.prism((0, 0, pz), 4.5, 14, "dullshard", sides=6, rot=15)
        apex = (0, 0, pz + 24)
    elif tier == 2:
        m.prism((0, 0, pz), 5.2, 26, "shard", sides=6, rot=15); apex = (0, 0, pz + 37)
    else:
        m.prism((0, 0, pz), 11, 32, "mshard", sides=6, rot=15); apex = (0, 0, pz + 52)
    rr_ = {1: 4.5, 2: 5.2, 3: 11}[tier]; h_ = {1: 14, 2: 26, 3: 32}[tier]
    mat_ = {1: "dullshard", 2: "shard", 3: "mshard"}[tier]
    for k in range(6):
        a0, a1 = math.radians(15 + 60 * k), math.radians(15 + 60 * (k + 1))
        m.tri((rr_ * math.cos(a0), rr_ * math.sin(a0), pz + h_), (rr_ * math.cos(a1), rr_ * math.sin(a1), pz + h_), apex, mat_)
    if tier == 3:                                                               # 1 px pearl core up the lit face of the mother facet
        m.box((-4.6, 8.2, pz + 19), (0.7, 0.7, 30), "pearl", faces="+v")
    # walls: ring of scar lumps; R2 leaves a cracked window at the front, R1 closes over the top (sealed dome)
    nl = {1: 7, 2: 10, 3: 11}[tier]
    hgt = {1: 20, 2: 26, 3: 30}[tier]
    for k in range(nl):
        a = FRONT + 2 * math.pi * k / nl + (math.pi / nl if tier == 1 else 0)
        da = abs(((a - FRONT + math.pi) % (2 * math.pi)) - math.pi)
        rr = R * rnd.uniform(.93, 1.05); c = (rr * math.cos(a), rr * math.sin(a), 0)
        w = part("wall", c); h = hgt * rnd.uniform(.85, 1.1) * swell
        rad = {1: 13, 2: 15, 3: 15}[tier] * rnd.uniform(.9, 1.1) * swell
        w.ellipsoid((c[0], c[1], h * .45), (rad * .85, rad * .85, h * .66), "scar")
        if tier == 3:                                                           # stacked second course, set inward
            ci = (c[0] * .74, c[1] * .74, 0); h2 = 30 * rnd.uniform(.85, 1.15) * swell
            w2 = part("wall", ci); w2.ellipsoid((ci[0], ci[1], h * .85 + h2 * .5), (rad * .75, rad * .75, h2 * .66), "scar")
    if tier == 1:
        d = part("wall", (0, 0, 0)); d.ellipsoid((0, 0, 12), (R * .95 * swell, R * .95 * swell, 15 * swell), "scar")
    if tier == 3:                                                               # crown course round the mother facet
        for k in range(7):
            a = 2 * math.pi * k / 7 + .3
            c = (17 * math.cos(a), 17 * math.sin(a), 0); w3 = part("wall", c)
            w3.ellipsoid((c[0], c[1], 44 * swell), (9 * swell, 9 * swell, 11 * swell), "scar")
    # calcified plates (bone / keratin, flattened ellipsoids pressed onto the wall faces): count + stacking = ring age
    npl = {1: 5, 2: 18, 3: 28}[tier]
    for k in range(npl):
        a = FRONT + rnd.uniform(-2.5, 2.5) if tier > 1 else FRONT + rnd.uniform(-1.9, 1.9)
        if tier == 2 and abs(a - FRONT) < 0.30: a += 0.45 * (1 if a > FRONT else -1)          # keep the window slit clear
        rr = R + {1: 6, 2: 10.5, 3: 10.5}[tier]
        z = rnd.uniform(5, hgt * 0.95) * swell
        if tier == 3 and rnd.random() < 0.45: rr = R * 0.74 + 9; z = rnd.uniform(hgt * 1.0, hgt * 1.7) * swell   # plates on the stacked course
        if tier == 1: rr = R * 0.82 + 3; z = rnd.uniform(6, 16)
        c = (rr * math.cos(a), rr * math.sin(a), z); p = part("plate", c)
        rot = splat.rot_z(math.degrees(a)) @ splat.rot_y(-18)
        p.ellipsoid(c, (rnd.uniform(1.6, 2.2), rnd.uniform(6.5, 9.5), rnd.uniform(5.0, 7.0)), "calc", rot=rot)
    # scar cords (wound keratin) knotting the wall
    nc = {1: 3, 2: 5, 3: 7}[tier]
    for k in range(nc):
        a0 = FRONT + rnd.uniform(-2.2, 2.2); a1 = a0 + rnd.uniform(.6, 1.1) * rnd.choice((-1, 1))
        z0, z1 = rnd.uniform(4, hgt), rnd.uniform(4, hgt)
        if tier == 1: z0, z1 = rnd.uniform(10, 22), rnd.uniform(10, 22)
        r0 = R * (1.12 if tier > 1 else 1.0)
        p0 = (r0 * math.cos(a0), r0 * math.sin(a0), z0); p1 = (r0 * math.cos(a1), r0 * math.sin(a1), z1)
        c = part("cord", ((p0[0] + p1[0]) / 2, (p0[1] + p1[1]) / 2, (z0 + z1) / 2)); c.capsule(p0, p1, 1.4, 1.4, "kera")
    # binding bands: keratin scar cords wrapped round the knot (1 / 2 / 3 bands = ring age), broken at the R2 / R3 window
    for b in range({1: 1, 2: 2, 3: 3}[tier]):
        zb = {1: [9], 2: [7, 17], 3: [8, 19, 36]}[tier][b] * swell; rb = R * ({1: .98, 2: 1.04, 3: 1.02}[tier] if b < 2 else .8) + 1.5
        pts = []
        for k in range(25):
            a = FRONT + 0.55 + (2 * math.pi - 1.1) * k / 24 if tier > 1 else FRONT + 2 * math.pi * k / 24
            pts.append((rb * math.cos(a), rb * math.sin(a), zb + 1.6 * math.sin(3 * a + b)))
        for p0, p1 in zip(pts, pts[1:]):
            c = part("cord", ((p0[0] + p1[0]) / 2, (p0[1] + p1[1]) / 2, (p0[2] + p1[2]) / 2)); c.capsule(p0, p1, 1.3, 1.3, "kera")
    if tier == 3:                                                               # two small common facets breaking out of the wall
        for a, z in ((FRONT - 0.95, 26), (FRONT + 1.05, 34)):
            c = (R * 1.02 * math.cos(a), R * 1.02 * math.sin(a), z); s = part("shard2", c)
            s.prism((c[0], c[1], z - 4), 2.8, 7, "shard", sides=6, rot=15)
            for k in range(6):
                a0, a1 = math.radians(15 + 60 * k), math.radians(75 + 60 * k)
                s.tri((c[0] + 2.8 * math.cos(a0), c[1] + 2.8 * math.sin(a0), z + 3), (c[0] + 2.8 * math.cos(a1), c[1] + 2.8 * math.sin(a1), z + 3), (c[0] + 1.2, c[1] + 1.2, z + 9), "shard")
    if tier == 2:                                                               # dark wet cavity behind the window
        cv = part("cavity"); cv.ellipsoid((-2, -2, 9), (13, 13, 14), "bugvoid")
    return P

def _assemble(parts, spread=0.0, drop=0.0, keep=None, zfloor=0.0, rnd=None):
    """merge parts; spread pushes wall / plate / cord parts outward (crack), drop sinks them; keep = kinds to include"""
    m = Model()
    for p in parts:
        if keep and p.kind not in keep: continue
        off = np.zeros(3)
        if spread and p.kind in ("wall", "plate", "cord", "shard2"):
            d = np.array([p.c[0], p.c[1], 0.0]); n = np.linalg.norm(d)
            if n > 1e-6: d /= n
            j = 1.0 + (0.5 if p.kind in ("plate", "shard2") else 0) + (rnd.uniform(-.2, .3) if rnd else 0)
            off = d * spread * j + np.array([0, 0, -drop * j])
        sub = Model(); sub.merge(p.m, off)
        if zfloor is not None:
            Pp = np.concatenate(sub.P); Nn = np.concatenate(sub.N); M = np.array(sub.M, dtype=object); k = Pp[:, 2] >= -0.5 if p.kind != "creep" else np.ones(len(Pp), bool)
            sub.P, sub.N, sub.M = [Pp[k]], [Nn[k]], list(M[k])
        m.merge(sub)
    return m

def gran_render(tier, model, zc=None, ramps=None):
    g = GR[tier]
    return render(model, g["cell"], g["piv"], heading=0, contour=3.0, rim=False, zclip=zc, scale=g["scale"], ramps=ramps)

def granuloma(tier, ph=0, flash=False, window=True):
    parts = granuloma_parts(tier, swell=1.0 if ph == 0 else 1.035)
    im = gran_render(tier, _assemble(parts), ramps=FLASH if flash else None)
    if tier == 2 and window: _window(im, ph, flash)
    if ph == 1 and tier > 1: _glint(im, tier)
    return im

WIN = [(0, 0), (0, 1), (-1, 2), (0, 2), (-1, 3), (0, 3), (1, 3), (-1, 4), (0, 4), (1, 4), (-1, 5), (0, 5), (1, 5), (-1, 6), (0, 6), (1, 6),
       (0, 7), (1, 7), (0, 8), (1, 8), (1, 9), (1, 10)]
def window_xy(tier=2):
    g = GR[tier]; R = 40 + 12; s = g["scale"]; u = v = R * 0.7071 * s
    return g["piv"][0], round(g["piv"][1] + (u + v) / (2 * math.sqrt(2)) - 27 * s)
def _window(im, ph, flash):
    """R2: a cracked lens-shaped window in the front wall plates showing the common facet (#F4D8FF lit, #B4BAD4 shade)"""
    px = im.load(); x0, y0 = window_xy()
    cells = {(x0 + dx, y0 + dy) for dx, dy in WIN}
    for (x, y) in cells:
        if not px[x, y][3]: continue
        dx = x - x0; px[x, y] = rgb("#F4D8FF" if dx <= 0 else "#B4BAD4") + (255,)
        if ph == 1 and (x - x0, y - y0) in ((0, 3), (-1, 4)): px[x, y] = rgb("#F4D8FF") + (255,)
    for (x, y) in cells:
        for ddx, ddy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            q = (x + ddx, y + ddy)
            if q not in cells and px[q][3]: px[q] = rgb("#2A0C1A") + (255,)

def socket_px(tier):
    """pixel (cell coords) where the freed Pearl / Mother-pearl pickup pivot sits on the broken plinth"""
    g = GR[tier]; pz = {1: 6, 2: 7, 3: 31}[tier] * g["scale"]
    return [g["piv"][0], round(g["piv"][1] - pz)]

def _glint(im, tier):
    """idle f1 on R2 / R3: a 2-3 px facet glint on the visible shard (no regen pulse: Q5 pending)"""
    px = im.load(); W, H = im.size
    target = "#F4D8FF" if tier == 2 else "#B89CFF"; hits = [(x, y) for y in range(H) for x in range(W) if px[x, y][3] and "#%02X%02X%02X" % px[x, y][:3] == target]
    if not hits: return
    hits.sort(key=lambda p: (p[1], p[0])); x, y = hits[len(hits) // 3]
    for dx, dy in ((0, 0), (1, -1), (-1, 1)):
        if 0 <= x + dx < W and 0 <= y + dy < H and px[x + dx, y + dy][3]: px[x + dx, y + dy] = rgb("#F4D8FF") + (255,)

def _cracks(im, rnd, n, length, tier):
    """hairline scar cracks: dark #2A0C1A runs with a rose #E0607A lip, only over existing scar pixels (keeps one blob)"""
    px = im.load(); W, H = im.size
    scar = {"#6A1838", "#6A2A48", "#B03A5C"}
    pts = [(x, y) for y in range(H) for x in range(W) if px[x, y][3] and "#%02X%02X%02X" % px[x, y][:3] in scar]
    if not pts: return
    for _ in range(n):
        x, y = rnd.choice(pts); dx = rnd.choice((-1, 1))
        for k in range(length):
            if not (0 <= x < W and 0 <= y < H) or not px[x, y][3]: break
            if "#%02X%02X%02X" % px[x, y][:3] not in scar | {"#2A0C1A", "#E0607A"}: break
            px[x, y] = rgb("#2A0C1A") + (255,)
            if 0 <= x - 1 < W and px[x - 1, y][3] and "#%02X%02X%02X" % px[x - 1, y][:3] in scar: px[x - 1, y] = rgb("#E0607A") + (255,)
            y += 1 if rnd.random() < .6 else 0; x += dx if rnd.random() < .7 else 0
            if rnd.random() < .2: dx = -dx

def _chips(im, rnd, n, cx, cy, rx, ry, cols=("#6A2A48", "#E6DCC4", "#C88050", "#6A1838")):
    """flying / fallen scar + plate chips (2x2 / 2x1 with an outline) - crack frames only"""
    px = im.load(); W, H = im.size
    for _ in range(n):
        x = cx + rnd.randint(-rx, rx); y = cy + rnd.randint(-ry, ry); c = rnd.choice(cols)
        blk = [(0, 0), (1, 0)] + ([(0, 1), (1, 1)] if rnd.random() < .5 else [])
        for dx, dy in blk:
            if 0 <= x + dx < W and 0 <= y + dy < H: px[x + dx, y + dy] = rgb(c) + (255,)
        for dx, dy in [(a, b) for a in range(-1, 3) for b in range(-1, 3)]:
            X, Y = x + dx, y + dy
            if 0 <= X < W and 0 <= Y < H and not px[X, Y][3] and (dx, dy) not in blk: px[X, Y] = rgb("#2A0C1A") + (255,)

def _ichor(im, rnd, cx, cy, rx, ry, n=60):
    """ground ichor stain #6A1838 (shared identity) under the broken ring, drawn only on empty pixels"""
    px = im.load(); W, H = im.size
    for _ in range(n * 4):
        x = cx + rnd.randint(-rx, rx); y = cy + rnd.randint(-ry, ry)
        if ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 > 1: continue
        if 0 <= x < W and 0 <= y < H and not px[x, y][3]: px[x, y] = rgb("#6A1838" if rnd.random() < .8 else "#2A0C1A") + (255,)

def granuloma_crack(tier, seed=11):
    """crack 6@8, loop false. f0-f1 crack lines / splitting, f2-f3 walls fall outward, f4 low broken ring with the shard exposed,
    f5 = remains: broken ring + plinth, shard REMOVED (the engine spawns the pickup at socket_px). f5 is the 'cracked' fog ghost."""
    rnd = random.Random(seed + tier); g = GR[tier]; parts = granuloma_parts(tier); out = []
    W, H = g["cell"]; cx, cy = g["piv"]; s = g["scale"]; Rpx = {1: 26, 2: 40, 3: 41}[tier] * s
    hgt = {1: 20, 2: 26, 3: 56}[tier]
    seq = [dict(spread=0, drop=0, zc=None, cracks=(5, 9), chips=0),
           dict(spread=2.5, drop=0, zc=None, cracks=(9, 12), chips=0),
           dict(spread=7, drop=3, zc=None, cracks=(6, 8), chips=10),
           dict(spread=11, drop=6, zc=hgt * .55, cracks=(3, 6), chips=14),
           dict(spread=14, drop=8, zc=hgt * .28, cracks=(0, 0), chips=12, shard=True),
           dict(spread=15, drop=9, zc=hgt * .22, cracks=(0, 0), chips=8, shard=False)]
    for k, st in enumerate(seq):
        keep = None if st.get("shard", True) else {"creep", "plinth", "wall", "plate", "cord"}
        if k >= 4 and tier == 1: parts = [p for p in parts if not (p.kind == "wall" and p.c[0] == 0 and p.c[1] == 0)]   # dome gone: shard exposed
        if k >= 4: parts_k = [p for p in parts if p.kind != "cavity"]
        else: parts_k = parts
        m = _assemble(parts_k, spread=st["spread"], drop=st["drop"], keep=keep, rnd=random.Random(5))
        if st["zc"] is not None:                                            # walls collapse but the plinth + shard stay whole
            P_ = np.concatenate(m.P); N_ = np.concatenate(m.N); M_ = np.array(m.M, dtype=object)
            prot = np.isin(M_, ["dullshard", "shard", "mshard", "pearl", "kera", "calc"]) & (np.hypot(P_[:, 0], P_[:, 1]) < 16)
            kk = (P_[:, 2] <= st["zc"]) | prot; m.P, m.N, m.M = [P_[kk]], [N_[kk]], list(M_[kk])
        im = gran_render(tier, m)
        if tier == 2 and k < 2: _window(im, 0, False)
        if st["cracks"][0]: _cracks(im, rnd, st["cracks"][0], st["cracks"][1], tier)
        if st["chips"]: _chips(im, rnd, st["chips"], cx, round(cy - Rpx * .2 - (10 if k < 4 else 0)), round(Rpx * 1.5), round(Rpx * .7 + (10 if k == 2 else 0)))
        if k >= 4: _ichor(im, rnd, cx, cy, round(Rpx * 1.7), round(Rpx * .85))
        out.append(im)
    return out


def granuloma_anims(tier):
    return {"idle": [[granuloma(tier, 0), granuloma(tier, 1)]],
            "hurt": [[granuloma(tier, 0, flash=True), granuloma(tier, 1)]],
            "crack": [granuloma_crack(tier)]}
GR_FPS = {"idle": (2, 2, True), "hurt": (2, 12, False), "crack": (6, 8, False)}

# =====================================================================================  (3) ASHLAR (plated Hardpan barrier, 24 px)
A_CELL, A_PIV = (64, 48), (32, 32)
AH = 22.6                                                      # half a tile edge in world units (same as Wattle)
ARMS = {1: (0, -1), 2: (1, 0), 4: (0, 1), 8: (-1, 0)}
WALL_Z, THK = 20.0, 11.0          # D86: lowered from 24 so infantry heads clear the wall from behind (see build notes)
K = lambda: WALL_Z / 24.0

def ashlar_model(mask, broken=0.0, seed=0):
    """one continuous plated wall: Charter-plate jacket (dark slate steelD faces, steel coping) over a pale Hardpan core showing on
    the top and wherever a plate is stripped. Arms run to the tile edge so neighbours join; the centre pier is 1.5 px proud."""
    m = Model(); rnd = random.Random(seed * 37 + mask); k = K()
    arms = [ARMS[b] for b in (1, 2, 4, 8) if mask & b]
    pier = 12.0 if arms else 17.0
    segs = [((0, 0), (pier, pier), WALL_Z + 1.5, None)]
    for dx, dy in arms:
        L = AH + 0.4; c = (dx * L / 2, dy * L / 2)
        zt = WALL_Z - (rnd.uniform(4, 8) * k if (broken and rnd.random() < broken + .35) else 0)
        segs.append((c, (L, THK) if dx else (THK, L), zt, (dx, dy)))
    for (cx_, cy_), (sx, sy), zt, arm in segs:
        m.box((cx_, cy_, 1.0), (sx + 2.4, sy + 2.4, 2.0), "stone", faces="+u+v+z")                 # footing course
        m.box((cx_, cy_, zt / 2), (sx, sy, zt), "steelD", faces="+u+v")                            # plate jacket (dark slate)
        m.box((cx_, cy_, zt - 0.5), (sx - 2.8, sy - 2.8, 1.0), "pan", faces="+z")                  # Hardpan core on top
        for (ex, ey, lx, ly) in ((sx / 2 - 0.7, 0, 1.4, sy), (-sx / 2 + 0.7, 0, 1.4, sy), (0, sy / 2 - 0.7, sx, 1.4), (0, -sy / 2 + 0.7, sx, 1.4)):
            m.box((cx_ + ex, cy_ + ey, zt + 0.1), (lx, ly, 0.8), "steel", faces="+z+u+v")           # steel coping lip
    m.box((0, 0, WALL_Z + 2.3), (3.6, 3.6, 0.8), "brass", faces="+z")                              # pier cap boss
    m.box((pier / 2 + 0.1, 0, 7 * k), (0.6, 3.0, 1.2), "team", faces="+u")                             # single small cyan id tab
    for dx, dy in arms:
        L = AH + 0.4; zt = segs[[s_[3] for s_ in segs].index((dx, dy))][2]
        def at(t): return (dx * (pier / 2 + (L - pier / 2) * t), dy * (pier / 2 + (L - pier / 2) * t))
        for t in (0.0, 0.55, 1.0):                                                                  # vertical plate seams (+ the pier joint)
            sc = at(t)
            if dx: m.box((sc[0], sc[1] + THK / 2 + 0.2, zt / 2), (0.7, 0.5, zt - 1), "dark", faces="+v")
            else: m.box((sc[0] + THK / 2 + 0.2, sc[1], zt / 2), (0.5, 0.7, zt - 1), "dark", faces="+u")
        mid = at(0.5)
        if dx: m.box((mid[0], mid[1] + THK / 2 + 0.25, 12.5 * k), (L - pier / 2, 0.5, 0.8), "steel", faces="+v+z")   # course rail
        else: m.box((mid[0] + THK / 2 + 0.25, mid[1], 12.5 * k), (0.5, L - pier / 2, 0.8), "steel", faces="+u+z")
        for t in (0.25, 0.8):                                                                        # brass rivets on the rail
            rc = at(t)
            if dx: m.box((rc[0], rc[1] + THK / 2 + 0.45, 12.6 * k), (0.9, 0.6, 0.9), "brass", faces="+v")
            else: m.box((rc[0] + THK / 2 + 0.45, rc[1], 12.6 * k), (0.6, 0.9, 0.9), "brass", faces="+u")
        if broken:                                                                                   # stripped plates: pale core exposed + chips at the foot
            for _ in range(1 + int(broken * 2.5)):
                t = rnd.uniform(0.15, 0.85); h0 = rnd.uniform(3, 11) * k; hh = rnd.uniform(5, 9) * k; w = rnd.uniform(4, 7)
                pc = at(t)
                if dx: m.box((pc[0], pc[1] + THK / 2 + 0.5, h0 + hh / 2), (w, 0.8, hh), "pan", faces="+v")
                else: m.box((pc[0] + THK / 2 + 0.5, pc[1], h0 + hh / 2), (0.8, w, hh), "pan", faces="+u")
            for _ in range(2):
                t = rnd.uniform(0.2, 0.9); pc = at(t); off = (0, THK / 2 + 2.2) if dx else (THK / 2 + 2.2, 0)
                m.box((pc[0] + off[0], pc[1] + off[1], 0.7), (3, 2.4, 1.4), rnd.choice(["steelD", "pan"]))
    if not arms and broken:
        m.box((pier / 2 + 0.5, 2, 9 * k), (0.8, 6, 7 * k), "pan", faces="+u"); m.box((-2, pier / 2 + 0.5, 12 * k), (6, 0.8, 6 * k), "pan", faces="+v")
    return m

def ashlar(mask, broken=0.0, zclip=None, seed=0):
    return render(ashlar_model(mask, broken, seed), A_CELL, A_PIV, heading=0, contour=2.5, rim=False, zclip=zclip)

def ashlar_death():
    rnd = random.Random(23); out = []
    for k, (br, zc, chips) in enumerate(((0.35, None, 4), (0.7, 13 * K(), 8), (0.9, 5 * K(), 12))):
        im = ashlar(10, br, zc, seed=k + 1)
        _chips(im, rnd, chips, 32, 34, 22, 6, cols=("#3E5C8A", "#8A90B0", "#B4BAD4", "#26345A"))
        _recolor_outline(im)
        out.append(im)
    return out

def _recolor_outline(im):
    """ashlar chips use the Charter outline, not the wine one"""
    px = im.load(); W, H = im.size
    for y in range(H):
        for x in range(W):
            if px[x, y][3] and px[x, y][:3] == rgb("#2A0C1A"): px[x, y] = rgb("#141A2E") + (255,)

MASKS = list(range(16))
def ashlar_sheets():
    return {"autotile": [[ashlar(k) for k in MASKS]],
            "damaged": [[ashlar(k, broken=0.5, seed=3) for k in MASKS]],
            "death": [ashlar_death()]}
ASHLAR_FPS = {"death": (3, 8, False)}
