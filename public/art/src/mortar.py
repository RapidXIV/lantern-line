"""Mortar (Charter indirect, phase-3 per GDD §13.2 but in the Phase 2 kit by request): cell 48x56, pivot 24,52, r 0.45.
Squat tracked pod, high-angle tube = tallest point, wider than tall. Deployed: tube raised, 4 stabiliser feet down.
Anims: idle 2@4, move 4@10 (treads roll), deploy 5@8, undeploy 5@8, deployed_idle 2@4, attack 5@10 (fire on frame 1;
deployed only), death 4@10. Min range 3 (dead-zone ring in ui/rings)."""
import math
import numpy as np
from common import *
from splat import Model, render, rot_y

CELL, PIVOT = (48, 56), (24, 52)

def model(deploy=0.0, tread=0, recoil=0.0, flash=False, smoke=0, wreck=0.0, burn=False):
    m = Model()
    sink = wreck * 2
    for s in (-1, 1):                                        # treads: segment boxes, alternate shade = rolling links
        for k in range(-6, 7):
            f = k * 2.2 + (tread % 2) * 1.1
            if abs(f) > 13: continue
            m.box((f, s * 8.5, 3 - sink * 0.5), (2.0, 5, 6), "tread" if (k + tread) % 2 else "steelD")
        m.box((0, s * 8.5, 3.2 - sink * 0.5), (27, 5.2, 4.6), "steelD", faces="+z")
        m.box((12.5, s * 8.5, 3), (2, 5.4, 4.5), "brass", faces="+u+z")   # sprocket guard
    m.box((0, 0, 8.5 - sink), (20, 13, 7), "steel")                     # hull
    m.box((-1, 0, 12.4 - sink), (16, 11, 1.2), "steel", faces="+z+u+v")
    for s in (-1, 1): m.box((0, s * 6.6, 9 - sink), (20, 0.6, 1.4), "team", faces="+v-v")   # team trim
    m.box((9.5, 0, 7 - sink), (3, 12, 4), "brass")                       # front glacis band
    # stabiliser feet
    for fs in (-1, 1):
        for s in (-1, 1):
            hip = np.array([fs * 8, s * 6, 7 - sink]); foot = hip + np.array([fs * 4 * deploy, s * 7 * deploy, -7 + 4 * (1 - deploy)])
            foot[2] = max(foot[2], 0.5)
            if deploy > 0.05:
                m.capsule(hip, foot, 0.9, 0.7, "steel"); m.cylinder(foot - [0, 0, 0.5], 1.6 * deploy + 0.2, 0.8, "brass")
    # turret ring + tube (pivot at the ring; angle 25 deg stowed -> 68 deg deployed)
    m.cylinder((-1, 0, 13 - sink), 5, 2.5, "steel")
    m.ellipsoid((-1, 0, 16 - sink), (4.5, 4.5, 2.4), "steel")
    if wreck < 0.5:
        ang = math.radians(25 + 43 * deploy)
        base = np.array([-1, 0, 16.5 - sink]); d = np.array([math.cos(ang), 0, math.sin(ang)])
        L = 17 - recoil * 3
        m.capsule(base - d * 2, base + d * L, 2.3, 2.0, "steelD")
        for t in (0.55,): m.capsule(base + d * (L * t), base + d * (L * t + 1.2), 2.5, 2.5, "brass")
        tip = base + d * (L + 0.5)
        if flash:
            m.ellipsoid(tip + d * 1.5, (2.4, 2.4, 2.4), "flash"); m.ellipsoid(tip + d * 1.2, (1.3, 1.3, 1.3), "lamp")
    else:
        m.capsule((-1, 0, 15 - sink), (10, 4, 4), 2.2, 2.0, "steelD")    # tube fallen
    m.cylinder((-7, -4, 14 - sink), 0.4, 7, "steel")                      # whip antenna
    m.ellipsoid((-7, -4, 21.5 - sink), (0.8, 0.8, 0.8), "red" if not wreck else "dark")
    if smoke:
        for i in range(smoke): m.ellipsoid((-1 + 5 * i, 0, 30 + 3 * i), (2.5 + i, 2.5 + i, 2 + i), "stone")
    if burn:
        for p in ((3, 2, 12), (-5, -3, 10), (6, -4, 9)): m.ellipsoid(p, (1.2, 1.2, 1.8), "ember"); m.ellipsoid((p[0], p[1], p[2] + 1.5), (0.6, 0.6, 1), "hot")
    return m

def r(d, **kw): return render(model(**kw), CELL, PIVOT, facing=d, contour=3.0)

def anims(d):
    A = {}
    A["idle"] = [r(d), r(d, tread=0, recoil=0.1)]
    A["move"] = [r(d, tread=t) for t in range(4)]
    A["deploy"] = [r(d, deploy=k / 4) for k in range(5)]
    A["undeploy"] = list(reversed(A["deploy"]))
    A["deployed_idle"] = [r(d, deploy=1), r(d, deploy=1, recoil=0.1)]
    A["attack"] = [r(d, deploy=1), r(d, deploy=1, recoil=1, flash=True), r(d, deploy=1, recoil=0.6, smoke=1), r(d, deploy=1, recoil=0.3, smoke=2), r(d, deploy=1)]
    A["death"] = [r(d, burn=True), r(d, burn=True, wreck=0.4, smoke=1), r(d, wreck=1, burn=True, smoke=2), r(d, wreck=1.5)]
    return A

def build():
    out = {}
    for d in DIRS:
        for k, v in anims(d).items(): out.setdefault(k, []).append(v)
    return out
FPS = {"idle": (2, 4, True), "move": (4, 10, True), "deploy": (5, 8, False), "undeploy": (5, 8, False),
       "deployed_idle": (2, 4, True), "attack": (5, 10, False), "death": (4, 10, False)}
EVENT = {"attack": 1}
