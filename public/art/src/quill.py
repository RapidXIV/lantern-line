"""Quill (ranged spikes): cell 32x40, pivot 16,36, r 0.35. Head, thorax, abdomen; 6 mid legs;
SCLERITE FAN off the rear (flat spread keratin flakes with bone tips). Rears up and flares the fan to fire (frame 2)."""
import math
import numpy as np
from common import *
from splat import Model, render, rot_y, rot_x
from palette_b_enemy_v2 import flesh_ramps
QUILL_RAMPS = flesh_ramps("bug_quill")  # D76 violet-magenta; bone / keratin wound stay shared

CELL, PIVOT = (32, 40), (16, 36)

def model(gait=0.0, lift=(0, 0), rear=0.0, flare=0.0, drop=0.0, roll=0.0, splay=0.0, jaw=0.0, legs_up=False):
    m = Model(); body = Model()
    z0 = 7 - drop
    body.ellipsoid((-5, 0, z0 + 1), (5, 3.6, 3.4), "flesh")             # abdomen
    body.ellipsoid((1, 0, z0 + 1), (3.4, 3.2, 3.2), "flesh")            # thorax
    body.ellipsoid((5.5, 0, z0), (2.6, 2.6, 2.3), "fleshD")             # head
    for s in (-1, 1):
        body.capsule((7.5, s * 1.4, z0 - 0.5), (9.5, s * (0.6 + jaw), z0 - 1.5), 0.6, 0.4, "bone")
    # fan: flakes radiating from the rear of the abdomen, up and back
    n = 7; spread = 62 + flare * 18
    base = np.array([-8.5, 0, z0 + 2])
    for i in range(n):
        a = math.radians(-spread + 2 * spread * i / (n - 1))
        L = 10 + flare * 2.5 - abs(i - 3) * 0.7
        dirv = np.array([-0.35 - 0.15 * flare + 0.55 * math.sin(a), math.sin(a) * 1.0, math.cos(a) * 0.95 + 0.1])
        dirv /= np.linalg.norm(dirv)
        tip = base + dirv * L
        side = np.cross(dirv, [0.3, 0, 1.0]); side /= np.linalg.norm(side)
        body.tri(base + side * 0.8, base - side * 0.8, tip, "kera")
        body.capsule(base + dirv * (L * 0.8), tip, 0.45, 0.3, "bone")
    P_ = rot_y(rear)
    if roll: P_ = rot_x(roll) @ P_
    pv = np.array([-4, 0, 0.0])
    for P in body.P: P[:] = (P - pv) @ P_.T + pv
    for N in body.N: N[:] = N @ P_.T
    m.merge(body)
    for i, hf in enumerate((3, 0, -3.5)):
        for s in (-1, 1):
            tri = (i + (s > 0)) % 2; g = gait if tri == 0 else -gait; lf = lift[tri]
            hip = (np.array([hf, s * 2.6, z0]) - pv) @ P_.T + pv
            knee = np.array([hf * 1.3 + g * 0.4, s * (6 + splay), z0 + 3 + lf - drop * 0.3])
            foot = np.array([hf * 1.7 + g, s * (8.5 + splay * 1.5), lf * 0.5])
            if legs_up: knee = np.array([hf, s * 4, z0 + 4]); foot = np.array([hf, s * 3, z0 + 7])
            m.capsule(hip, knee, 0.8, 0.7, "fleshD"); m.capsule(knee, foot, 0.7, 0.45, "fleshD")
    return m

def r(d, **kw): return render(model(**kw), CELL, PIVOT, facing=d, contour=3.0, ramps=QUILL_RAMPS)

def anims(d):
    idle = [r(d), r(d, flare=0.15, jaw=0.4), r(d, flare=0.05)]
    move = [r(d, gait=g, lift=l) for g, l in ((-2, (0, 0)), (-1, (0, 2)), (1, (0, 2)), (2, (0, 0)), (1, (2, 0)), (-1, (2, 0)))]
    attack = [r(d, rear=-8, flare=0.4), r(d, rear=-16, flare=1.0, jaw=0.6), r(d, rear=-18, flare=1.0), r(d, rear=-10, flare=0.5), r(d, rear=-2, flare=0.1)]
    death = [r(d, drop=1, splay=1, flare=0.6), r(d, drop=2.5, splay=2, roll=15, flare=0.8), r(d, drop=4, splay=3, roll=30, flare=0.4),
             r(d, drop=5, splay=3.5, roll=40), r(d, drop=5.5, roll=48, legs_up=True)]
    return idle, move, attack, death

def build():
    A = {"idle": [], "move": [], "attack": [], "death": []}
    for d in DIRS:
        i, mv, at, de = anims(d)
        A["idle"].append(i); A["move"].append(mv); A["attack"].append(at); A["death"].append(de)
    return A
FPS = {"idle": (3, 4, True), "move": (6, 12, True), "attack": (5, 12, False), "death": (5, 10, False)}
EVENT = {"attack": 2}
# spike launch point (fan centre) per facing, cell coords, attack frame 2 (measured by build_all from the model)
