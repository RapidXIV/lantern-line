"""Gaff (pavise + short vibro-hook; reach 1.25, NO lash, D24): cell 32x40, pivot 16,36, r 0.375.
Built on the Carbine rig (same trooper legs/torso/helmet, rifle erased) + hand-drawn tower pavise per facing
(front, skewed, edge-on, back) + a short brass hook with a cyan vibro edge in 4 poses.
Anims: idle 2@4, move 6@12, attack 4@12 (hit on frame 1), brace 2@4 (rooted behind the planted pavise), death 4@10."""
import math
from common import *
import carbine as C

CELL, PIVOT = (32, 40), (16, 36)
ERASE = {"s": [(20, 24, 25, 29)], "se": [(21, 28, 21, 28)], "e": [(16, 28, 21, 28)], "ne": [(17, 28, 10, 22)], "n": [(20, 25, 14, 25)]}
PAV_FRONT = [
"KKKKKKKKKKKKK",
"KbBBBBBBBBBBK",
"KbLLMM32MMSBK",
"KBLMMM32MMSBK",
"KBMMMM32MSSBK",
"KBMMBb32bBSBK",
"KBMMBK32KBSBK",
"KBMMMM32MSSBK",
"KBMMMM32SSkBK",
"KBMMSS32SSkBK",
"KBMSSS32SkkBK",
".KBSSS21SkBK.",
"..KBSS21SBK..",
"...KBBBBBK...",
"....KKKKK....",
]
PAV_SKEW = [                     # se: face turned right, left edge thickness visible
"KKKKKKKKKKKK.",
"KkbBBBBBBBBK.",
"KkbLLM32MMBK.",
"KkBLMM32MSBK.",
"KkBMMM32MSBK.",
"KkBMBb32bBBK.",
"KkBMBK32KBBK.",
"KkBMMM32MSBK.",
"KkBMMM32SkBK.",
"KkBMSS32SkBK.",
".KkBSS32kBK..",
"..KkBS21BK...",
"...KkBBBK....",
"....KKKK.....",
]
PAV_EDGE = [                     # e: almost edge-on, face toward +x
".KKKK",
"KkbBK",
"KkL3K",
"KkM3K",
"KkM3K",
"KkB3K",
"KkM3K",
"KkM3K",
"KkM2K",
"KkS2K",
"KkS2K",
".KkBK",
"..KK.",
]
PAV_BACK = [                     # ne / n: we see the inner face (dark), straps and brass rim
"KKKKKKKKKKKKK",
"KBBBBBBBBBBBK",
"KBkkkkkkkkkBK",
"KBkSkkkkkSkBK",
"KBkOOOOOOOkBK",
"KBkSkkkkkSkBK",
"KBkkkkkkkkkBK",
"KBkOOOOOOOkBK",
"KBkSkkkkkSkBK",
"KBkkkkkkkkkBK",
".KBkkkkkkkBK.",
"..KBkkkkkBK..",
"...KBBBBBK...",
"....KKKKK....",
]
PAV = {"s": (PAV_FRONT, 9, 20, False), "se": (PAV_SKEW, 12, 20, False), "e": (PAV_EDGE, 18, 20, False),
       "ne": (PAV_BACK, 12, 17, True), "n": (PAV_BACK, 9, 15, True)}
HAND = {"s": (7, 27), "se": (8, 26), "e": (9, 25), "ne": (9, 24), "n": (23, 26)}
HOOK = {   # screen direction of the haft for idle / windup / strike / follow
 "s":  [(-0.25, -1), (-0.55, -0.85), (-0.35, 1), (0.5, 0.85)],
 "se": [(-0.2, -1), (-0.85, -0.6), (1, 0.45), (0.6, 0.9)],
 "e":  [(-0.2, -1), (-0.9, -0.5), (1, 0.1), (0.8, 0.7)],
 "ne": [(-0.2, -1), (-0.9, -0.4), (1, -0.55), (0.9, 0.25)],
 "n":  [(0.25, -1), (0.9, -0.45), (-0.45, -0.9), (-0.85, -0.2)],
}
FWD = {"s": (0, 1), "se": (1, 0.5), "e": (1, 0), "ne": (1, -0.5), "n": (0, -1)}

def P(im, x, y, k):
    if 0 <= x < CELL[0] and 0 <= y < CELL[1]: im.putpixel((x, y), rgb(CH[k]) + (255,))

def hook(im, d, pose, dy=0):
    hx, hy = HAND[d]; hy += dy
    vx, vy = HOOK[d][pose]; L = math.hypot(vx, vy); vx, vy = vx / L, vy / L
    pts = []
    for t in range(0, 8):
        x, y = round(hx + vx * t), round(hy + vy * t); pts.append((x, y))
    # blade: perpendicular at the tip, bent toward the facing's forward side
    fx, fy = FWD[d]; px_, py_ = -vy, vx
    if px_ * fx + py_ * fy < 0: px_, py_ = -px_, -py_
    tx, ty = pts[-1]
    blade = [(round(tx + px_ * k - vx * (k // 2)), round(ty + py_ * k - vy * (k // 2))) for k in range(1, 5)]
    edge = [(round(tx + px_ * k - vx * (k // 2) - vx), round(ty + py_ * k - vy * (k // 2) - vy)) for k in range(2, 5)]
    cover = set(pts) | set(blade) | set(edge) | {(tx - round(vx), ty - round(vy))}
    for (x, y) in cover:
        for a, b in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            if (x + a, y + b) not in cover and 0 <= x + a < 32 and 0 <= y + b < 40 and im.getpixel((x + a, y + b))[3] == 0:
                P(im, x + a, y + b, 'K')
    for i, (x, y) in enumerate(pts): P(im, x, y, 'B' if i % 3 else 'O')
    for (x, y) in blade: P(im, x, y, 'R')
    for (x, y) in edge: P(im, x, y, '3')
    P(im, tx, ty, 'L')

def body(d, leg_i=0, bob=0, legs=None, upper_dy=0):
    xo, rows = C.UP[d]
    im = blank(*CELL)
    pav, px0, py0, behind = PAV[d]
    if behind: place(im, pav, CH, px0, py0 + bob + upper_dy)
    kind = C.KIND[d]; lr = C.LEG_ROW[kind]
    lg = legs if legs is not None else C.LEGS[kind][leg_i]
    lx = 4 + C.LEG_DX[d] if kind == "side" else xo
    place(im, lg, CH, lx, C.OY + lr + (0 if legs is None else 0))
    up = blank(*CELL); place(up, rows[:lr], CH, xo, C.OY + bob + upper_dy)
    for (x0, x1, y0, y1) in ERASE[d]:                        # remove the Carbine rifle
        for y in range(y0 + bob + upper_dy, y1 + bob + upper_dy):
            for x in range(x0, x1):
                if 0 <= x < 32 and 0 <= y < 40: up.putpixel((x, y), (0, 0, 0, 0))
    im.alpha_composite(up)
    if not behind: place(im, pav, CH, px0, py0 + bob + upper_dy)
    return im

def frame(d, leg_i=0, bob=0, pose=0, lunge=(0, 0)):
    im = body(d, leg_i, bob)
    hook(im, d, pose, bob)
    if lunge != (0, 0):
        out = blank(*CELL); out.alpha_composite(im, lunge); return out
    return im

def brace(d, k):
    xo, rows = C.UP[d]
    im = body(d, legs=C.KNEEL, upper_dy=4)
    # kneel legs sit lower: re-place to the kneel row
    im2 = blank(*CELL); place(im2, C.KNEEL, CH, xo if C.KIND[d] == "front" else 4 + C.LEG_DX[d], C.OY + 21)
    im2.alpha_composite(im)
    hook(im2, d, 0, 4 + k)
    pav, px0, py0, behind = PAV[d]
    if not behind:
        place(im2, pav, CH, px0, py0 + 7)                  # pavise planted on the ground in front
        for x in range(px0 + 3, px0 + len(pav[0]) - 3): P(im2, x, py0 + 7 + len(pav), 'k')
    return im2

def death(d):
    fr = C.death(d)
    out = []
    out.append(frame(d, 0, pose=1, lunge=(0, 1)))
    out.append(fr[1])
    out.append(fr[2])
    f3 = fr[3].copy()
    lying = ["..KKKKKKKKKK..", ".KBBBBBBBBBBK.", "KBMM32MMMSSkBK", "KBSS21SSSkkkBK", ".KKKKKKKKKKKK."]
    place(f3, lying, CH, 15 if d not in ("ne", "n") else 3, 31)
    out.append(f3)
    return out

def build():
    A = {}
    A["idle"] = [[frame(d), frame(d, bob=1)] for d in DIRS]
    A["move"] = [[frame(d, i, bob=(1 if i in (1, 4) else 0)) for i in range(6)] for d in DIRS]
    A["attack"] = [[frame(d, pose=1), frame(d, pose=2, lunge=(round(FWD[d][0]), round(FWD[d][1]))), frame(d, pose=3), frame(d, pose=0)] for d in DIRS]
    A["brace"] = [[brace(d, 0), brace(d, 0)] for d in DIRS]
    A["death"] = [death(d) for d in DIRS]
    return A
FPS = {"idle": (2, 4, True), "move": (6, 12, True), "attack": (4, 12, False), "brace": (2, 4, True), "death": (4, 10, False)}
EVENT = {"attack": 1}
