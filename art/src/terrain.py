"""High ground (palette_b cool lavender ridge): plateau tops, 16 px cliff step autotile, ramps.
Cell 64x48, pivot 32,32 = the tile centre at LOW ground level; the plateau top diamond is drawn 16 px up.
Mask bits = which 4-neighbours are LOW ground: 1 = NE (v-1), 2 = SE (u+1), 4 = SW (v+1), 8 = NW (u-1).
Lip rule (palette_b item 1): 1 px highlight on the S/E-facing front edges: ridge rim #E4E2F2 on the SW-facing run,
ridge light #B4BAD4 on the SE-facing run; back (N/W) edges get ridge light only.
Faces: SW-facing = ridge shadow with ridge-mid lit block tops; SE-facing = crack colour with ridge-shadow block tops."""
import math, random
from PIL import Image
from common import *
from splat import Model, render

CELL, PIVOT = (64, 48), (32, 32)
R_CR, R_SH, R_MID, R_LT, R_RIM = "#2E2A3A", "#4A4E6A", "#8A90B0", "#B4BAD4", "#E4E2F2"
BAYER = [[0, 2], [3, 1]]
def inside(x, y): return abs(x + 0.5 - 32) / 32 + abs(y + 0.5 - 16) / 16 <= 1.0
def depth(x, y): return 1 - (abs(x + 0.5 - 32) / 32 + abs(y + 0.5 - 16) / 16)

def top(px, variant, seed):
    rnd = random.Random(seed)
    for y in range(32):
        for x in range(64):
            if not inside(x, y): continue
            c = R_MID
            if variant in ("light", "shadow"):
                bx, by = (36, 15) if variant == "light" else (28, 17)
                e = ((x - bx) / 17) ** 2 + ((y - by) / 7) ** 2 + 0.18 * math.sin(x * 0.7 + y * 1.3)
                lvl = 0 if e > 1 else 1 if e > 0.45 else 2
                if depth(x, y) > 0.2 and BAYER[y % 2][x % 2] < lvl: c = R_LT if variant == "light" else R_SH
            px[x, y] = rgb(c) + (255,)
    def put(x, y, c):
        if inside(x, y) and depth(x, y) > 0.15: px[x, y] = rgb(c) + (255,)
    # stone texture: little slab joints + pebbles
    for k in range({"plain": 3, "slabs": 7, "light": 2, "shadow": 2, "crack": 2}[variant]):
        x0, y0 = rnd.randint(14, 46), rnd.randint(9, 22)
        for d in range(rnd.randint(2, 4)): put(x0 + d, y0 + (d // 2), R_SH)
        put(x0, y0 - 1, R_LT)
    for k in range(3):
        x0, y0 = rnd.randint(12, 50), rnd.randint(8, 23); put(x0, y0, R_LT); put(x0, y0 + 1, R_SH)
    if variant == "crack":
        x, y = 20, 11
        for d in range(16):
            put(x, y, R_CR); x += 1; y += (1 if d % 3 == 1 else 0)
            if d % 4 == 0: put(x, y + 1, R_LT)

TOP_VARIANTS = ["plain", "slabs", "crack", "light", "shadow"]

def cliff(mask, variant="plain", seed=0):
    """plateau tile with faces / lips for the low neighbours in `mask`."""
    im = Image.new("RGBA", CELL, (0, 0, 0, 0)); px = im.load()
    top(px, variant, seed + mask)
    def P(x, y, c):
        if 0 <= x < 64 and 0 <= y < 48: px[x, y] = rgb(c) + (255,)
    sw, se, ne, nw = mask & 4, mask & 2, mask & 1, mask & 8
    # faces (16 px) under the front edges
    rnd = random.Random(99 + mask)
    def face(x0, x1, edge_y, lit, dark, top_c, lip):
        for x in range(x0, x1):
            ye = edge_y(x)
            off = int(round(1.6 * math.sin(x * 0.55) + 1.0 * math.sin(x * 1.7 + 1)))
            for d in range(1, 17):
                y = ye + d - 1
                band = (d - 1 + off) % 6
                c = top_c if band == 0 else dark
                if band == 1 and (x * 7 + d) % 5 == 0: c = top_c                   # chipped edges
                if band in (2, 3, 4) and ((x + 3 * ((d - 1 + off) // 6)) % 7 == 0): c = R_CR   # block joints
                if d >= 15: c = R_CR
                P(x, y, c)
            P(x, ye - 1, lip)
    if sw: face(0, 32, lambda x: 16 + (x + 1) // 2, None, R_SH, R_MID, R_RIM)
    if se: face(32, 64, lambda x: 32 - (x - 31) // 2, None, R_CR, R_SH, R_LT)
    # back edges: ridge light only
    if nw:
        for x in range(0, 32):
            y = 15 - (x // 2); P(x, y, R_LT)
    if ne:
        for x in range(32, 64):
            y = (x - 32) // 2; P(x, y, R_LT)
    # dark corner seams where faces meet the ground: done by the d==16 rows.  Front vertex where both faces meet:
    if sw and se:
        for d in range(0, 17): P(31, 31 + d, R_CR) if d > 0 else None
    return im

# ---------------- ramps (count as LOW ground): sloped ridge-stone with cut steps; dir = downhill side
RAMP_DIRS = ["se", "sw", "ne", "nw"]
def ramp(dirn):
    m = Model(); h = 16; L = 22.6
    # local: ramp descends along +x for 'se', +y for 'sw', -y for 'ne', -x for 'nw'
    ax = {"se": (1, 0), "sw": (0, 1), "ne": (0, -1), "nw": (-1, 0)}[dirn]
    def W(a, b, z):    # a = along downhill, b = across
        return (a * ax[0] - b * ax[1], a * ax[1] + b * ax[0], z)
    n = 5
    for k in range(n):                     # real steps: flat tread + riser facing downhill
        a0 = -L + 2 * L * k / n; a1 = -L + 2 * L * (k + 1) / n
        z = h * (1 - (k + 0.5) / n); z1 = h * (1 - (k + 1.5) / n) if k < n - 1 else 0
        m.quad(W(a0, -L + 1, z), W(a1, -L + 1, z), W(a0, L - 1, z), "stone")
        m.quad(W(a1, -L + 1, z1), W(a1, L - 1, z1), W(a1, -L + 1, z), "stone")
    for s in (-1, 1):   # side cheeks
        m.tri(W(-L, s * (L - 1), 0), W(-L, s * (L - 1), h), W(L, s * (L - 1), 0), "stone")
    return render(m, CELL, PIVOT, heading=0, contour=2.0, rim=False)

def build():
    return {"plateau_top": [[cliff(0, v, i) for i, v in enumerate(TOP_VARIANTS)]],
            "cliff": [[cliff(k) for k in range(16)]],
            "ramp": [[ramp(d) for d in RAMP_DIRS]]}
