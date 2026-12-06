"""Burr: cell 16x20, pivot 8,17 (same size as v1/v5). Hand-drawn silhouettes per facing
(b body, h head, j mandible, s shred) + hand-placed 6-leg polylines (tripod gait).
Lighting is applied by rule so every facing gets the NW lit rim (art_v5 §1)."""
from common import *

CELL, PIVOT = (16, 20), (8, 17)
SIL = {
 "s": ["","","","","","......s..s......",".......ss.......",".....bbbbbb.....","....bbbbbbbb....","...bbbbbbbbbb...",
       "...bbbbbbbbbb...","...bbbbbbbbbb...","...bbbbbbbbbb...","....bbbbbbbb....",".....hhhhhh.....","......hhhh......",
       "......j..j......"],
 "n": ["","","","","","","......j..j......",".....hhhhhh.....","......hhhh......",".....bbbbbb.....","....bbbbbbbb....",
       "...bbbbbbbbbb...","...bbbbbbbbbb...","...bbbbbbbbbb...","...bbbbbbbbbb...","....bbbbbbbb....",".....bbbbbb.....",
       ".......ss.......",".......s........"],
 "e": ["","","","","","","",".s..............","s.s.............","..s.bbbbbb......","...bbbbbbbbb....","..bbbbbbbbbbhh..",
       "..bbbbbbbbbbhhh.","...bbbbbbbbbhhhj","....bbbbbbbb.hj."],
 "se":["","","","","","",".s..............","s.sbbb..........","..bbbbbbb.......","..bbbbbbbbb.....","..bbbbbbbbbbb...",
       "...bbbbbbbbbb...","....bbbbbbbbb...","......bbbbbbhh..","..........hhhhh.","...........hhhh.","............j.j."],
 "ne":["","","","","","",".............j.j","...........hhhh.","..........hhhhh.","......bbbbbbhh..","....bbbbbbbbb...",
       "...bbbbbbbbbb...","..bbbbbbbbbbb...","..bbbbbbbbb.....","..bbbbbbb.......","s.sbbb..........",".s.............."],
}
# legs: (attach, knee, foot); index order L1 L2 L3 R1 R2 R3 (front -> rear); gait step vector
LEGS = {
 "s": ([((4,13),(2,14),(2,16)),((3,11),(1,11),(0,13)),((3,9),(1,8),(0,10)),
        ((11,13),(13,14),(13,16)),((12,11),(14,11),(15,13)),((12,9),(14,8),(15,10))], (0,1)),
 "n": ([((4,10),(2,9),(1,11)),((3,12),(1,12),(0,14)),((4,15),(2,16),(2,17)),
        ((11,10),(13,9),(14,11)),((12,12),(14,12),(15,14)),((11,15),(13,16),(13,17))], (0,-1)),
 "e": ([((11,14),(12,15),(13,17)),((8,14),(8,15),(7,17)),((5,14),(4,15),(3,17)),
        ((10,12),(11,10),(13,11)),((7,11),(7,9),(6,9)),((4,12),(2,11),(1,13))], (1,0)),
 "se":([((10,14),(10,16),(10,17)),((7,13),(6,15),(6,17)),((4,12),(3,14),(2,16)),
        ((13,11),(15,11),(15,13)),((11,9),(13,8),(15,10)),((8,8),(10,6),(12,8))], (1,1)),
 "ne":([((12,11),(14,13),(14,15)),((9,13),(11,15),(11,17)),((6,14),(7,16),(6,17)),
        ((11,8),(10,6),(9,7)),((8,9),(7,7),(5,8)),((5,11),(4,9),(2,10))], (1,-1)),
}
T1 = (0, 4, 2)      # L1, R2, L3 move together; the rest are T2

def _line(a, b):
    (x0,y0),(x1,y1) = a, b; n = max(abs(x1-x0), abs(y1-y0), 1)
    return [(round(x0+(x1-x0)*k/n), round(y0+(y1-y0)*k/n)) for k in range(n+1)]

def render(d, gait=0, dx=0, dy=0, jaw=0, shred=0, legs_up=False, squash=False):
    im = blank(*CELL); px = im.load()
    def put(x, y, key):
        if 0 <= x < 16 and 0 <= y < 20: px[x, y] = rgb(BUG[key]) + (255,)
    lab = {}
    rows = SIL[d]
    for y, r in enumerate(rows):
        for x, c in enumerate(r):
            if c != '.':
                yy = y + dy + (1 if squash and c in 'bh' and y < 11 else 0)
                lab[(x+dx, yy)] = c
    legs, (sx, sy) = LEGS[d]
    for i, (a, k, f) in enumerate(legs):
        s = (1 if i in T1 else -1) * gait            # gait: -1, 0, +1
        a2 = (a[0]+dx, a[1]+dy)
        if legs_up:
            k2 = (k[0]+dx, a[1]+dy-2); f2 = (f[0]+dx, a[1]+dy-4)
        else:
            k2 = (k[0]+dx+sx*s, k[1]+dy+(sy*s if sy else 0) - (1 if s > 0 else 0))
            f2 = (f[0]+dx+sx*s, f[1]+dy+(sy*s if sy else 0))
        for p in _line(a2, k2) + _line(k2, f2): put(*p, 'v')
    solid = {p for p, c in lab.items() if c in 'bh'}
    body = {p for p, c in lab.items() if c == 'b'}
    head = {p for p, c in lab.items() if c == 'h'}
    hi_done = False
    for p in sorted(body, key=lambda q: (q[0] + q[1])):
        x, y = p
        if (x-1, y) not in solid or (x, y-1) not in solid: put(x, y, 'y')                  # NW lit rim
        elif (x+1, y) not in solid or (x, y+1) not in solid or (x+1, y+1) not in solid: put(x, y, 'w')   # SE core shadow
        elif not hi_done and (x-1, y-1) not in solid or False: put(x, y, 'z'); hi_done = True     # one specular pip
        else: put(x, y, 'x')
    for p in head:
        x, y = p
        if (x-1, y) not in solid or (x, y-1) not in solid: put(x, y, 'N')     # keratin head plate
        else: put(x, y, 'n')
    # carapace seam: one wine row across the body 40% back from the head
    hx = sum(p[0] for p in head)/max(len(head),1); hy = sum(p[1] for p in head)/max(len(head),1)
    bx = sum(p[0] for p in body)/len(body); by = sum(p[1] for p in body)/len(body)
    vx, vy = hx-bx, hy-by; nrm = (vx*vx+vy*vy)**.5 or 1; vx, vy = vx/nrm, vy/nrm
    for (x, y) in body:
        t = (x-bx)*vx + (y-by)*vy
        if -1.0 <= t + 1.2 < 0.0 and px[x, y][:3] == rgb(BUG['x']): put(x, y, 'w')
    for p, c in lab.items():
        if c == 'j':
            put(*p, 'T')
            if jaw: put(p[0] + (1 if p[0] > 8 else -1), p[1], 'T')
        if c == 's':
            x, y = p
            wob = (0, 1, 0, -1)[shred % 4] if (x + y) % 2 else 0
            put(x + wob, y, 'z' if (x + y) % 2 else 'y')
    for x in range(16):
        for y in range(20):
            if px[x, y][3]: continue
            if any((x+a, y+b) in solid for a, b in ((1,0),(-1,0),(0,1),(0,-1))): put(x, y, 'v')
    return im

STEP = {"s":(0,1), "n":(0,-1), "e":(1,0), "se":(1,1), "ne":(1,-1)}
def death(d):
    f0 = render(d, 0, squash=True)
    f1 = render(d, 0, legs_up=True, dy=1)
    f2 = blank(*CELL)
    place(f2, ["...y..vvvv......",".vvvwxwwwwvv....","vywwvwwxwwwv.z..","vwwvwwwwwwwvv...",".vvvvwvvvvvv.y..","..z.....z......."], BUG, 1, 12)
    return [f0, f1, f2]

def build():
    A = {}
    A["idle"] = [[render(d, 0), render(d, 0, jaw=1, shred=1)] for d in DIRS]
    A["move"] = [[render(d, -1, shred=0), render(d, 0, dy=-1, shred=1), render(d, 1, shred=2), render(d, 0, dy=-1, shred=3)] for d in DIRS]
    A["attack"] = [[render(d, 0, dx=-STEP[d][0], dy=-STEP[d][1]), render(d, 0, dx=STEP[d][0], dy=STEP[d][1], jaw=1), render(d, 0)] for d in DIRS]
    A["death"] = [death(d) for d in DIRS]
    return A

FPS = {"idle":(2,6,True), "move":(4,14,True), "attack":(3,14,False), "death":(3,12,False)}
