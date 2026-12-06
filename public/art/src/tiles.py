"""Flat basin tiles (64x32 iso diamonds, pivot 32,16) + rock-cluster obstacle props.
Tiles are seamless: every variant shares a plain sand-mid border band; texture and decals live in the interior.
Rocks are lavender stone (ridge ramp), faceted, outlined in crack-dark, with NO copper and NO pale crust rim,
so they never read as Sinter. Plateau/cliff tiles are skipped (optional in Phase 1)."""
import math, random
from common import *

TILE, TPIV = (64, 32), (32, 16)
TK = {'l':"#C8B07A",'m':"#A08A5A",'s':"#7A6440",'c':"#2E2A3A",'g':"#88A43C"}
PEBBLE = ["ll.", "lms", ".ss"]; PEBBLE2 = [".l", "ls"]; STONE = [".lll.", "lllms", "lmmss", ".sss."]
TUFT = [".g...g", "..g.g.", "g.ggg.", ".gsgs."]; TUFT2 = ["g.g", ".g.", "gsg"]
CRACK = [(0,0),(1,0),(2,1),(3,1),(5,2),(6,2),(7,3),(9,3),(10,4)]
BAYER = [[0, 2], [3, 1]]

def inside(x, y): return abs(x + 0.5 - 32) / 32 + abs(y + 0.5 - 16) / 16 <= 1.0
def depth(x, y): return 1 - (abs(x + 0.5 - 32) / 32 + abs(y + 0.5 - 16) / 16)   # 0 at edge, 1 at centre

def tile(variant, seed):
    im = blank(*TILE); px = im.load(); rnd = random.Random(seed)
    for y in range(32):
        for x in range(64):
            if not inside(x, y): continue
            c = "#A08A5A"
            dpt = depth(x, y)
            if variant in ("light", "shadow") and dpt > 0.2:
                bx, by = (36, 15) if variant == "light" else (28, 17)
                e = ((x - bx) / 17) ** 2 + ((y - by) / 7) ** 2 + 0.18 * math.sin(x * 0.7 + y * 1.3) + 0.12 * math.sin(x * 0.31 - y)
                lvl = 0 if e > 1 else 1 if e > 0.45 else 2
                if BAYER[y % 2][x % 2] < lvl: c = "#C8B07A" if variant == "light" else "#7A6440"
            px[x, y] = rgb(c) + (255,)
    def stamp(m, x0, y0):
        for yy, r in enumerate(m):
            for xx, ch in enumerate(r):
                X, Y = x0 + xx, y0 + yy
                if ch != '.' and inside(X, Y) and depth(X, Y) > 0.18: px[X, Y] = rgb(TK[ch]) + (255,)
    decals = {"plain": [(PEBBLE2, 18, 13), (PEBBLE2, 40, 18)],
              "pebbles": [(PEBBLE, 20, 11), (STONE, 34, 15), (PEBBLE2, 44, 12)],
              "scrub": [(TUFT, 18, 12), (TUFT2, 38, 16), (PEBBLE2, 30, 20)],
              "crack": [(PEBBLE2, 42, 10)],
              "light": [(PEBBLE2, 26, 14)], "shadow": [(TUFT2, 30, 13)]}[variant]
    for m, x, y in decals: stamp(m, x, y)
    if variant == "crack":
        for (a, b) in CRACK:
            X, Y = 22 + a, 12 + b
            px[X, Y] = rgb("#2E2A3A") + (255,)
            if a % 2 == 0: px[X, Y + 1] = rgb("#C8B07A") + (255,)
    return im

VARIANTS = ["plain", "pebbles", "scrub", "crack", "light", "shadow"]

# ---------- rock clusters
def boulder(c, cx, cy, rx, ry, h, rnd):
    n = 16
    pts = []
    for i in range(n):
        a = 2 * math.pi * i / n
        k = 1.0 + 0.04 * math.sin(i * 1.7 + rnd.random())
        pts.append((cx + math.cos(a) * rx * k, cy + math.sin(a) * ry * k))
    def in_poly(x, y, P):
        ins = False
        for i in range(len(P)):
            (x1, y1), (x2, y2) = P[i], P[i - 1]
            if (y1 > y) != (y2 > y) and x < (x2 - x1) * (y - y1) / (y2 - y1) + x1: ins = not ins
        return ins
    W, H = c.size; px = c.load()
    top = {(x, y) for x in range(W) for y in range(H) if in_poly(x + .5, y + .5, pts)}
    side = {(x, y + d) for (x, y) in top for d in range(1, h + 1)} - top
    for (x, y) in side: px[x, y] = rgb("#8A90B0" if x < cx - rx * 0.45 else "#4A4E6A") + (255,)
    for (x, y) in top:
        # smooth dome shading: lit toward NW, soft terminator, no facets or seams
        dd = ((x + .5 - cx) + (y + .5 - cy) * 1.6) / rx
        col = "#B4BAD4" if dd < -0.15 else "#8A90B0"
        px[x, y] = rgb(col) + (255,)
    allp = top | side
    src = set(allp)
    for (x, y) in src:
        for nx, ny in ((x+1, y), (x-1, y), (x, y+1), (x, y-1)):
            if (nx, ny) not in src and 0 <= nx < W and 0 <= ny < H and px[nx, ny][3] == 0: px[nx, ny] = rgb("#2E2A3A") + (255,)
    return allp

def rock(size, seed):
    rnd = random.Random(seed)
    if size == "small":
        W, H, piv = 64, 48, (32, 32); bs = [(26, 30, 10, 6, 6), (38, 27, 9, 5, 7), (33, 34, 6, 4, 4)]
    else:
        W, H, piv = 128, 80, (64, 48); bs = [(48, 44, 18, 10, 12), (74, 40, 16, 9, 14), (62, 52, 12, 7, 8), (90, 50, 9, 5, 6), (36, 54, 7, 4, 5)]
    im = blank(W, H); px = im.load()
    # contact shadow (sand-shadow, opaque, dithered tail) under the SE side
    for (cx, cy, rx, ry, h) in bs:
        for y in range(H):
            for x in range(W):
                e = ((x - cx - 3) / (rx + 3)) ** 2 + ((y - cy - h - 1) / (ry + 1)) ** 2
                if e <= 1 and (e < 0.7 or BAYER[y % 2][x % 2] < 2): px[x, y] = rgb("#7A6440") + (255,)
    for (cx, cy, rx, ry, h) in sorted(bs, key=lambda b: b[1] + b[4]):
        boulder(im, cx, cy, rx, ry, h, rnd)
    return im, piv

def build():
    return {"basin": [[tile(v, i) for i, v in enumerate(VARIANTS)]]}
