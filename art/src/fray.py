"""Fray (provisional name, id bug_fray; alternates Fibril / Ravel): the swarm enemy. Lore: NOT a small Burr but a walking tassel of loose fibrin
filaments that never wound into a Burr's legs; one Burr-sized cord frays into two tassels, so they spawn in pairs.
Cell 12x16, pivot 6,13 (Burr 16x20 / 8,17: the ground point sits 3 px above the cell bottom in both). ~60% of a Burr: knot 6x5 px, whole sprite ~10-12 x 12 px vs the Burr's 16 x 12.
Drawn as: a small wound KNOT (core, a rust bead on the front side, wrap band) with a looped top cord, and 6 trailing 1 px FILAMENTS that act as legs:
they splay and whip as it scuttles (move), tuck then lash forward (attack) and unravel into loose fibres (death). Every filament is a polyline that starts inside the knot,
so each live frame is ONE 8-connected blob (pick-clean). D76: raw coral / flayed fibrin family (#7C1E22 / #E05030 / #FF8A5A / #FFD6B8) with the shared outline, rust bead (#C88050 / #7A3A1A) and bone."""
import math
from common import *

CELL, PIVOT = (12, 16), (6, 13)
STEP = {"s":(0,1), "n":(0,-1), "e":(1,0), "se":(1,1), "ne":(1,-1)}
KNOT = [".bbbb.", "bbbbbb", "bbbbbb", "bbbbbb", ".bbbb."]
FOOT = 12                                   # ground row for filament tips (pivot 13 - 1)

def _line(a, b):
    (x0,y0),(x1,y1) = a, b; n = max(abs(x1-x0), abs(y1-y0), 1)
    return [(round(x0+(x1-x0)*k/n), round(y0+(y1-y0)*k/n)) for k in range(n+1)]

def render(d, whip=None, dx=0, dy=0, spread=1.0, lean=0.0, lift=0, tipy=0, lashing=False, squash=0, dead=0):
    """whip: per-strand x offsets (6 ints); lean: x lean of the tips against the travel direction (+ = forward); tipy: ground row shift; dead: unravel stage"""
    W, H = CELL; im = blank(*CELL); px = im.load()
    def put(x, y, key):
        if 0 <= x < W and 0 <= y < H: px[x, y] = rgb(BUG_FRAY[key]) + (255,)
    sx, sy = STEP[d]; whip = whip or [0] * 6
    c0 = 3 + (sx * 2 if sx else 0) + dx; r0 = 3 + dy + squash
    rows = KNOT if not dead else (["bbbb", "bbbb", ".bb."] if dead == 1 else KNOT)
    if dead == 1: c0 += 1; r0 += 3
    lab = {}
    for y, r in enumerate(rows):
        for x, c in enumerate(r):
            if c != '.': lab[(c0 + x, r0 + y)] = 'b'
    if not dead:
        for (x, y) in ((c0+2, r0-1), (c0+3, r0-1)): lab[(x, y)] = 'k'                  # looped top cord (a short knotted tuft)
        lab[(c0+1, r0)] = lab.get((c0+1, r0), 'k'); lab[(c0+4, r0)] = lab.get((c0+4, r0), 'k')
    kw = len(rows[0]); kh = len(rows)
    # filaments (legs): 6 polylines attach (inside knot) -> mid -> tip
    strands = []
    for k in range(6):
        t = (k - 2.5)
        ax = c0 + round((k) * (kw - 1) / 5); ay = r0 + kh - 2
        tx = ax + round(t * (1.5 if not sx else 1.0) * spread) - round(sx * lean) + whip[k]
        ty = FOOT + tipy - (lift if k in (1, 4) else 0) - (1 if k in (0, 5) else 0)
        if lashing: tx = ax + round(t * (1.7 if not sx else 0.9)) + sx * 2 + whip[k]; ty = FOOT + (1 if sy > 0 else -2 if sy < 0 else 0) - (1 if k in (0, 5) else 0)
        mx = round((ax + tx) / 2 + (-sx if not lashing else sx) * 0.5); my = round((ay + ty) / 2)
        strands.append((k, (ax, ay), (mx, my), (tx, ty)))
    if dead == 1:                                       # opening up: filaments fan flat across the ground
        strands = []
        for k in range(6):
            ax = c0 + [0, 1, 1, 2, 3, 3][k]; ay = r0 + 1
            tx = [0, 1, 3, 8, 10, 11][k]; ty = [10, 12, 12, 12, 12, 10][k]
            strands.append((k, (ax, ay), ((ax + tx) // 2, max(ay, ty - 1)), (tx, ty)))
    tips = []
    for k, a, m, t in strands:
        pts = _line(a, m) + _line(m, t)
        for p in pts: put(*p, 'w' if k % 2 == 0 else 'x')
        tips.append(t)
    solid = set(lab)
    for (x, y), c in lab.items():
        if c == 'k': continue
        if (x-1, y) not in solid or (x, y-1) not in solid: put(x, y, 'y')                     # NW lit rim
        elif (x+1, y) not in solid or (x, y+1) not in solid or (x+1, y+1) not in solid: put(x, y, 'w')
        else: put(x, y, 'x')
    for (x, y), c in lab.items():
        if c == 'k': put(x, y, 'z' if y < r0 else 'y')
    if not dead:
        for i in range(1, 5): put(c0 + i, r0 + 2 - (1 if i > 2 else 0) + (1 if i > 3 else 0), 'w')   # wrap band across the knot (diagonal)
        put(c0 + 2, r0 + 1, 'z')                                                                     # specular pip
        bead = {"s": [(2, 3), (3, 3), (2, 4), (3, 4)], "se": [(4, 4), (5, 3)], "e": [(5, 2), (5, 3)], "ne": [(5, 1), (4, 0)], "n": []}[d]
        for bx, by in bead: put(c0 + bx, r0 + by, 'N')                                               # rust bead = the front of the knot (Burr head colour)
        if d == "n": put(c0 + 2, r0 + 3, 'n')
    for x in range(W):
        for y in range(H):
            if px[x, y][3]: continue
            if any((x+a, y+b) in solid for a, b in ((1,0),(-1,0),(0,1),(0,-1))): put(x, y, 'v')
    # tip highlights go on last (a rose pixel at every filament end; lighter when lashing)
    for k, t in enumerate(tips):
        if 0 <= t[0] < W and 0 <= t[1] < H and px[t[0], t[1]][3]: put(t[0], t[1], 'z' if lashing or k % 2 else 'y')
    return im

def _w(f, amp=1):
    """whip offsets for frame phase f (0..3): strands swing in a travelling wave"""
    return [round(amp * math.sin(f * math.pi / 2 + k * 1.2)) for k in range(6)]

def death(d):
    f0 = render(d, whip=[0, 1, 1, -1, -1, 0], spread=1.6, squash=2, tipy=0)
    f1 = render(d, dead=1)
    f2 = blank(*CELL)
    place(f2, ["y....z.......", ".w..x...w..y", "ww.xwwxxw.ww", ".xwwvvwwxx..", "w..x.w..xw.y", ".z.........."], BUG_FRAY, 0, 9)
    return [f0, f1, f2]

def build():
    A = {}
    A["idle"] = [[render(d, whip=[0, 1, 0, 0, -1, 0]), render(d, whip=[0, -1, 0, 0, 1, 0], dy=0)] for d in DIRS]
    A["move"] = [[render(d, whip=_w(0), lean=2.5, spread=1.3), render(d, whip=_w(1), dy=-1, lean=2.5, spread=1.1, lift=2),
                  render(d, whip=_w(2), lean=2.5, spread=1.3), render(d, whip=_w(3), dy=-1, lean=2.5, spread=1.1, lift=2)] for d in DIRS]
    A["attack"] = [[render(d, whip=[0]*6, dx=-STEP[d][0], dy=-STEP[d][1], spread=0.6, lean=-1.5, lift=2),
                    render(d, dx=STEP[d][0], dy=STEP[d][1], lashing=True, whip=[0, 1, 0, 0, -1, 0]),
                    render(d, whip=[0, 1, 0, 0, -1, 0])] for d in DIRS]
    A["death"] = [death(d) for d in DIRS]
    return A

FPS = {"idle":(2,6,True), "move":(4,14,True), "attack":(3,14,False), "death":(3,12,False)}
