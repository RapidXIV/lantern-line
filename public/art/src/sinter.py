"""Sinter seam node (D25/D33): cell 48x40, pivot 24,28, 1 tile, radius 0.5.
Reads as MINEABLE at a glance and never as rock: a warm rust/umber slag MESA (flat-topped, terraced tiers),
opaque (not crystal), with ember-lit cracks (#FF5A1E / #FFB020 cores) in the walls and copper ore chips with
brass glints on the flat tops. Rocks stay cool lavender, smooth, rounded, seamless.
4 depletion looks: full (3 tiers) · two_thirds (2) · one_third (1 low tier) · empty (cinder scar, dying embers).
All colours are palette_b (keratin/chitin/copper/brass ramp reused; no palette change)."""
import math
from common import *
CELL, PIVOT = (48, 40), (24, 28)
TOP, TOP_LIT, TOP_RIM = "#8A5418", "#A8743A", "#C88050"
WALL_L, WALL_R, STRATA = "#7A3A1A", "#4A2A10", "#4A2A10"
ORE, GLINT, EMBER, EMBER_HOT, OUTL = "#D06A30", "#F0C870", "#FF5A1E", "#FFB020", "#2E2A3A"

def _blob(cx, cy, hw, hh, seed):
    pts = set()
    for y in range(int(cy - hh) - 2, int(cy + hh) + 3):
        for x in range(int(cx - hw) - 2, int(cx + hw) + 3):
            dx, dy = x + .5 - cx, (y + .5 - cy) * hw / hh
            a = math.atan2(dy, dx)
            r = hw * (1 + 0.07 * math.sin(3 * a + seed) + 0.05 * math.sin(5 * a + seed * 2.3))
            if dx * dx + dy * dy <= r * r: pts.add((x, y))
    return pts

def mesa(im, tiers, embers=True, ore=True):
    px = im.load(); W, H = CELL
    def P(x, y, h):
        if 0 <= x < W and 0 <= y < H: px[x, y] = rgb(h) + (255,)
    occupied = set()
    for k, (cx, cy, hw, hh, wall, seed) in enumerate(tiers):      # bottom tier first
        top = _blob(cx, cy, hw, hh, seed)
        side = {(x, y + d) for (x, y) in top for d in range(1, wall + 1)} - top
        for (x, y) in side:
            P(x, y, WALL_L if x < cx + hw * 0.15 else WALL_R)
            if (y - cy) % 3 == 0 and (x + k) % 2 == 0 and (x, y - 1) in side: P(x, y, STRATA)   # strata ticks
        # ember cracks: short zigzags down the lit and front walls
        if embers and wall >= 3:
            for j, fx in enumerate(range(int(cx - hw * 0.7), int(cx + hw * 0.7), 7)):
                xs = fx + (seed * 3 + j * 5) % 4
                col = [(x, y) for (x, y) in side if x == xs]
                if not col: continue
                y0 = min(y for _, y in col); y1 = max(y for _, y in col)
                for t, y in enumerate(range(y0 + 1, y1)):
                    xx = xs + (1 if (t // 2) % 2 else 0)
                    if (xx, y) in side: P(xx, y, EMBER_HOT if t == 1 else EMBER)
        for (x, y) in top:
            P(x, y, TOP_RIM if ((x - 1, y) not in top or (x, y - 1) not in top) else
                     TOP_LIT if (x - cx) + 2 * (y - cy) < -hw * 0.2 else TOP)
        if ore:
            for (x, y) in sorted(top):
                if (x * 7 + y * 13 + seed) % 23 == 0 and (x + 1, y) in top and (x, y + 1) in top and (x - 1, y) in top:
                    P(x, y, ORE); P(x + 1, y, ORE); P(x, y + 1, WALL_R)
                    if (x + y) % 2 == 0: P(x, y - 1 if (x, y - 1) in top else y, GLINT)
        occupied |= top | side
    src = set(occupied)
    for (x, y) in src:                                   # crack-dark outline + 1 px contact shadow on the sand side
        for nx, ny in ((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)):
            if (nx, ny) not in src: P(nx, ny, OUTL)
    return im

TIERS = {
    "full":       [(24, 25, 20, 8, 6, 1), (23, 18, 13, 5, 6, 2), (25, 11, 7, 3, 5, 3)],
    "two_thirds": [(24, 27, 19, 7, 5, 1), (23, 21, 11, 4, 5, 2)],
    "one_third":  [(24, 29, 16, 6, 4, 1)],
}
def state(level):
    im = blank(*CELL)
    if level == "empty":                                 # cinder scar: flat burnt patch, ash, last embers
        px = im.load()
        scar = _blob(24, 30, 17, 6, 1)
        for (x, y) in scar:
            px[x, y] = rgb(WALL_L if (x * 3 + y * 7) % 11 == 0 else WALL_R) + (255,)
        for (x, y) in scar:
            if (x - 1, y) not in scar or (x, y - 1) not in scar: px[x, y] = rgb(WALL_L) + (255,)
        for (x, y) in ((16, 29), (22, 31), (29, 28), (33, 31), (20, 27)): px[x, y] = rgb("#4A4E6A") + (255,)
        for (x, y) in ((19, 30), (27, 30), (31, 29)): px[x, y] = rgb(EMBER) + (255,)
        px[27, 29] = rgb(ORE) + (255,)
        src = set(scar)
        for (x, y) in src:
            for nx, ny in ((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)):
                if (nx, ny) not in src: px[nx, ny] = rgb(OUTL) + (255,)
        return im
    return mesa(im, TIERS[level])

STATES = ["full", "two_thirds", "one_third", "empty"]
def build():
    return {"depletion": [[state(s) for s in STATES]]}
