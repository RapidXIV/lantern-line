"""Wattle (autotiled sedge palisade, 16 px), Gate (jambed steel insert, cyan lintel, padlock pip) and Trench
(spiked cut that bugs pack into). 1-tile segments, cell 64x48, pivot 32,32 = tile centre, collision r 0.5.
Local axes (heading 0): +x = grid +u = screen SE, +y = grid +v = screen SW.
Neighbour mask bits: 1 = NE (grid v-1), 2 = SE (u+1), 4 = SW (v+1), 8 = NW (u-1)."""
import math, random
import numpy as np
from common import *
from splat import Model, render, rot_z
import bld

CELL, PIVOT = (64, 48), (32, 32)
H = 22.6
ARMS = {1: (0, -1), 2: (1, 0), 4: (0, 1), 8: (-1, 0)}

def stake_post(m, x, y, h, rnd, mat="sedge"):
    m.cylinder((x, y, 0), 1.25, h, mat, cap=False)
    m.cylinder((x, y, h), 1.25, 2.2, mat, r_top=0.2)

def wattle_model(mask, seed=0, broken=0.0):
    m = Model(); rnd = random.Random(seed * 31 + mask)
    arms = [ARMS[b] for b in (1, 2, 4, 8) if mask & b]
    hmax = 15
    stake_post(m, 0, 0, hmax + 1, rnd, "sedge")
    m.cylinder((0, 0, 9), 1.6, 1.4, "tread", cap=False)
    if not arms:
        for k in range(6):
            a = math.radians(60 * k + 15); stake_post(m, 6 * math.cos(a), 6 * math.sin(a), 11 + rnd.random() * 4, rnd)
        for z in (4.5, 9):
            pts = [np.array([6.4 * math.cos(math.radians(60 * k + 15)), 6.4 * math.sin(math.radians(60 * k + 15)), z]) for k in range(7)]
            for a, b in zip(pts, pts[1:]): m.capsule(a, b, 0.9, 0.9, "sand")
        return m
    for dx, dy in arms:
        n = 4
        for k in range(1, n + 1):
            t = k / n * (H + 0.5)
            if broken and rnd.random() < broken: continue
            jit = rnd.uniform(-0.8, 0.8)
            stake_post(m, dx * t - dy * jit, dy * t + dx * jit, 12.5 + rnd.random() * 3.5, rnd)
        for z, w in ((4.5, 0.95), (9.5, 0.95)):
            p0 = np.array([0, 0, z]); p1 = np.array([dx * (H + 0.6), dy * (H + 0.6), z + rnd.uniform(-0.4, 0.4)])
            # woven band: two offset capsules weaving round the stakes
            for s in (-1, 1):
                q0 = p0 + np.array([-dy, dx, 0]) * 0.7 * s; q1 = p1 + np.array([-dy, dx, 0]) * 0.7 * s
                m.capsule(q0 + [0, 0, 0.6 * s], q1 - [0, 0, 0.6 * s], w * 0.8, w * 0.8, "sand")
        m.cylinder((dx * H * 0.5, dy * H * 0.5, 9), 1.6, 1.2, "tread", cap=False)
    return m

def wattle(mask, broken=0.0, zclip=None):
    return render(wattle_model(mask, 0, broken), CELL, PIVOT, heading=0, contour=2.5, rim=False, zclip=zclip)

# ---------------- Gate: axis "u" (run goes NW<->SE) or "v" (NE<->SW); leaves hinge on the jambs
def gate_model(axis, open_a=0.0, locked=False):
    m = Model()
    def P(a, b, z):   # a along the run, b across
        return (a, b, z) if axis == "u" else (b, a, z)
    def S(a, b, z): return (a, b, z) if axis == "u" else (b, a, z)
    J = H - 2
    for s in (-1, 1):
        m.box(P(s * J, 0, 11.5), S(4, 5, 23), "steel")
        m.box(P(s * J, 0, 23.5), S(5, 6, 1.6), "brass")
        m.box(P(s * J, 0, 6), S(4.4, 5.4, 1.2), "team", faces="+u+v-u-v")
    m.box(P(0, 0, 25.5), S(2 * J + 5, 4, 2.6), "steel")
    m.box(P(0, 0, 27), S(2 * J - 2, 1.4, 0.5), "cyan", faces="+z")
    if locked: m.box(P(0, 2.6 if axis == "u" else 2.6, 23.4), S(3, 1.2, 3), "brass")
    leaf = J - 2.2 - 0.2
    for s in (-1, 1):
        hx = -s * (J - 2.2)       # hinge on the jamb, leaf runs toward the centre
        ang = math.radians(open_a) * s
        d = np.array([s * math.cos(ang), math.sin(ang)])
        nrm = np.array([-d[1], d[0]])
        for k, (z0, z1, mat) in enumerate(((1.5, 16, "steel"),)):
            a0 = np.array([hx, 0.0]); a1 = a0 + d * leaf
            for t in np.linspace(-0.8, 0.8, 3):
                o = nrm * t
                p00 = P(*(a0 + o), z0); p10 = P(*(a1 + o), z0); p01 = P(*(a0 + o), z1)
                m.quad(p00, p10, p01, mat, two_sided=True)
            for z, mat2 in ((5, "brass"), (12, "brass")):
                m.capsule(P(*(a0 + nrm * 1.0), z), P(*(a1 + nrm * 1.0), z), 0.5, 0.5, mat2)
                m.capsule(P(*(a0 - nrm * 1.0), z), P(*(a1 - nrm * 1.0), z), 0.5, 0.5, mat2)
            m.capsule(P(*(a1), 1.5), P(*(a1), 16), 0.7, 0.7, "steelD")
            for z in (6, 11):   # spike teeth on top edge read as the defended side
                pass
    return m

def gate(axis, open_a=0.0, locked=False):
    return render(gate_model(axis, open_a, locked), CELL, PIVOT, heading=0, contour=2.5, rim=False)

# ---------------- Trench: axis = run direction; shallow / deep; fill 0..3 (3 = Packed)
def trench_model(axis, deep=False, fill=0, seed=3):
    m = Model(); rnd = random.Random(seed)
    def P(a, b, z): return (a, b, z) if axis == "u" else (b, a, z)
    d = 12 if deep else 7; w = 12 if deep else 10; lip = 5 if deep else 3
    L = H + 0.4
    m.quad(P(-L, -w, -d), P(L, -w, -d), P(-L, w, -d), "dark")
    for s in (-1, 1):
        if s < 0: m.quad(P(-L, s * w, -d), P(L, s * w, -d), P(-L, s * w, -1.5), "tread"); m.quad(P(-L, s * w, -1.5), P(L, s * w, -1.5), P(-L, s * w, 0), "sand")
        for t in np.linspace(-L, L, 9):
            m.capsule(P(t + rnd.uniform(-1, 1), s * (w + 3.5), 0), P(t, s * (w + 1.5 + rnd.uniform(0, 1)), lip), 2.6, 1.6, "sand")
        for t in np.linspace(-L + 3, L - 3, 4 if deep else 3):          # sharpened sedge stakes leaning into the cut
            b = s * (w + 2)
            m.capsule(P(t + rnd.uniform(-1.5, 1.5), b, lip - 1), P(t, b - s * 6, lip + 4 + (2 if deep else 0)), 0.9, 0.25, "sedge")
    n = [0, 5, 10, 18][fill]
    mats = ["flesh", "fleshD", "kera", "flesh"]
    for k in range(n):
        a = rnd.uniform(-L + 3, L - 3); b = rnd.uniform(-w + 3, w - 3)
        layer = (k / max(n, 1)) * fill / 3
        z = -d + 2.5 + layer * (d - 2)
        if fill == 3: z = min(z, -1.5)
        r = rnd.uniform(2.6, 3.6)
        m.ellipsoid(P(a, b, z), (r * 1.3, r, r * 0.75) if axis == "u" else (r, r * 1.3, r * 0.75), mats[k % 4])
        if k % 3 == 0: m.capsule(P(a, b, z), P(a + rnd.uniform(-4, 4), b + rnd.uniform(-3, 3), z + 1.5), 0.5, 0.4, "kera")
    if fill == 3:
        m.quad(P(-L, -w + 1, -1.2), P(L, -w + 1, -1.2), P(-L, w - 1, -1.2), "fleshD")
        for k in range(10):
            m.ellipsoid(P(rnd.uniform(-L + 2, L - 2), rnd.uniform(-w + 2, w - 2), -0.8), (3, 2.4, 1.2), ["flesh", "fleshD", "kera"][k % 3])
    # the crust hides whatever sits below ground behind the near lip: keep a sub-ground point only if it is
    # visible over the near edge (screen y above the lip line):  b + 2*sqrt(2)*(-z) < w
    bi = 1 if axis == "u" else 0
    for i, (Pp, N) in enumerate(zip(m.P, m.N)):
        keep = (Pp[:, 2] >= -0.01) | (Pp[:, bi] + 2.83 * (-Pp[:, 2]) < w)
        m.P[i] = Pp[keep]; m.N[i] = N[keep]
        m.M_mask = getattr(m, "M_mask", []) + [keep]
    flat = np.concatenate(m.M_mask); m.M = [mm for mm, k in zip(m.M, flat) if k]
    return m

def trench(axis, deep=False, fill=0):
    return render(trench_model(axis, deep, fill), CELL, PIVOT, heading=0, contour=2.5, rim=False)

MASKS = list(range(16))
def build():
    A = {}
    A["wattle"] = [[wattle(k) for k in MASKS]]
    A["wattle_damaged"] = [[wattle(k, broken=0.45) for k in MASKS]]
    A["wattle_death"] = [[wattle(10, 0.3), wattle(10, 0.6, zclip=9), wattle(10, 0.85, zclip=4)]]
    A["gate"] = {ax: {"closed": gate(ax), "open": gate(ax, 88), "locked": gate(ax, 0, True),
                      "toggle": [gate(ax, a) for a in (0, 30, 60, 88)]} for ax in ("u", "v")}
    A["trench"] = {(ax, dp): [trench(ax, dp, f) for f in range(4)] for ax in ("u", "v") for dp in (False, True)}
    return A
