"""Scute (strong/slow crusher): cell 48x56, pivot 24,52, r 0.75 (balance_v2, 2-tile class). Built with splat.py.
Hunched thorax, short abdomen, mandibled head with a blunt keratin horn, overlapping SCAB PLATES (walking crust),
6 thick pillar legs, knees above the body. Hardened variant (W5, D31.4): extra plate row + bone rims + flank guards."""
import math
import numpy as np
from common import *
from splat import Model, render, rot_y, rot_x
from palette_b_enemy_v2 import flesh_ramps
SCUTE_RAMPS = flesh_ramps("bug_scute")  # D76 jade-moss; bone / keratin wound stay shared

CELL, PIVOT = (48, 56), (24, 52)
HIPS = [(7, 7, 10), (0, 9, 9), (-7, 8, 9)]          # front, mid, rear (left side; mirrored for right)

def model(gait=0.0, lift=(0, 0), rear=0.0, drop=0.0, jaw=0.0, breathe=0.0, splay=0.0, roll=0.0, hardened=False, legs_up=0.0):
    m = Model()
    body = Model()
    bz = 0.0 - drop
    body.ellipsoid((-10, 0, 13 + bz), (9, 9, 7.5), "flesh")                         # abdomen
    body.ellipsoid((1, 0, 16 + bz), (10, 10.5, 9.5), "flesh")                       # hunched thorax
    body.ellipsoid((11, 0, 12 + bz), (5, 6, 5), "fleshD")                           # head
    for s in (-1, 1):                                                               # mandibles
        body.capsule((14, s * 2.6, 10 + bz), (18, s * (1.2 + jaw), 8 + bz), 0.9, 0.5, "bone")
    body.capsule((12, 0, 15 + bz), (16, 0, 23 + bz), 2.6, 1.6, "kera")              # blunt horn
    # scab plates: shingles down the back, front plates overlap the rear ones
    rows = [(-14, 17), (-9, 20), (-3, 23 + breathe), (3, 24.5 + breathe), (8, 21)]
    if hardened: rows = [(-15, 16), (-11, 19), (-6, 22), (-1, 24 + breathe), (4, 25 + breathe), (9, 22)]
    for i, (f, z) in enumerate(rows):
        R = rot_y(-12 + i * 4)
        body.ellipsoid((f, 0, z + bz - 2), (5.2, 8.2 if i else 6.5, 2.4), "kera", rot=R)
        if hardened: body.ellipsoid((f - 1.5, 0, z + bz - 0.6), (2.2, 6.5, 1.2), "bone", rot=R)
    for s in (-1, 1):                                                               # side plates
        body.ellipsoid((-2, s * 9, 15 + bz), (7, 2.2, 5), "kera")
        if hardened: body.ellipsoid((-2, s * 10.3, 13 + bz), (6, 1.6, 3.5), "bone")
    pitch = rot_y(rear)
    if roll: pitch = rot_x(roll) @ pitch
    pv = np.array([-6, 0, 0.0])
    for P in body.P: P[:] = (P - pv) @ pitch.T + pv
    for N in body.N: N[:] = N @ pitch.T
    m.merge(body)
    # legs: hip on body side -> knee up & out -> foot straight down (pillars)
    for i, (hf, hs, hz) in enumerate(HIPS):
        for s in (-1, 1):
            tri = (i + (s > 0)) % 2                                                  # tripod group
            g = gait if tri == 0 else -gait
            lf = lift[tri]
            hip = np.array([hf, s * hs, hz - drop]); hip = (hip - pv) @ pitch.T + pv
            knee = np.array([hf * 1.25 + 1 + g * 0.5, s * (hs + 6 + splay), 15 - drop * 0.6 + lf])
            foot = np.array([hf * 1.5 + 2 + g, s * (hs + 9 + splay * 2), lf * 0.6])
            if legs_up: knee = np.array([hf, s * (hs + 5), 20 - drop]); foot = np.array([hf + 1, s * (hs + 4), 24 - drop])
            m.capsule(hip, knee, 1.9, 1.5, "fleshD")
            m.capsule(knee, foot, 1.5, 0.8, "fleshD")
            m.ellipsoid(knee, (1.5, 1.5, 1.5), "kera")
    return m

def r(d, **kw): return render(model(**kw), CELL, PIVOT, facing=d, contour=4.0, ramps=SCUTE_RAMPS)

def anims(d, hardened=False):
    h = dict(hardened=hardened)
    idle = [r(d, **h), r(d, breathe=0.7, jaw=0.6, **h), r(d, breathe=0.3, **h)]
    move = [r(d, gait=g, lift=l, **h) for g, l in ((-3, (0, 0)), (-1.5, (0, 3)), (1.5, (0, 3)), (3, (0, 0)), (1.5, (3, 0)), (-1.5, (3, 0)))]
    attack = [r(d, rear=-10, jaw=1.2, **h), r(d, rear=-18, jaw=2.0, **h), r(d, rear=10, drop=1, jaw=0.3, **h),
              r(d, rear=14, drop=2.5, splay=1, **h), r(d, rear=2, **h)]
    death = [r(d, drop=1.5, splay=1, rear=6, **h), r(d, drop=3.5, splay=2.5, roll=12, **h), r(d, drop=5.5, splay=3.5, roll=24, **h),
             r(d, drop=7, splay=4, roll=34, jaw=1, **h), r(d, drop=8, splay=4.5, roll=40, legs_up=1, **h)]
    return idle, move, attack, death

def build(hardened=False):
    A = {"idle": [], "move": [], "attack": [], "death": []}
    for d in DIRS:
        i, mv, at, de = anims(d, hardened)
        A["idle"].append(i); A["move"].append(mv); A["attack"].append(at); A["death"].append(de)
    return A
FPS = {"idle": (3, 4, True), "move": (6, 12, True), "attack": (5, 12, False), "death": (5, 10, False)}
EVENT = {"attack": 3}
