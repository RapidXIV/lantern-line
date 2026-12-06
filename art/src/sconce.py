"""Sconce family (2x2, Option B cell 96x104, pivot 48,72, r 1.0). Turrets: 8 UNIQUE facing rows (art_v5), no mirror.
Base = hex pad (84 wide, cyan lip) + mast + surveyor beacon + short gun. Upgrades change the top third:
Hail = multi-barrel shot drum (bristling, horizontal); Lens = vertical coil + dish ABOVE the beacon (thinnest,
brightest idle); Pitch = squat naphtha pot with a wide downward nozzle (fattest, no long barrel)."""
import math, random
import numpy as np
from common import *
from splat import Model, render, rot_y
import bld

CELL, PIVOT = (96, 104), (48, 72)
DIRS8 = ["s", "se", "e", "ne", "n", "nw", "w", "sw"]

def base(m, ph=0, on=True, lens=False, bz=0.0, pad=True):
    if pad: _pad(m)
    _mast(m, ph, on, lens, bz)
def _pad(m):
    m.prism((0, 0, 0), 42, 8, "steel", sides=6, rot=30)
    m.prism((0, 0, 5.5), 42.5, 1.6, "team", sides=6, rot=30, top_mat="team")
    m.prism((0, 0, 8), 33, 0.8, "steelD", sides=6, rot=30, top_mat="steel")
    for k in range(6):
        a = math.radians(30 + 60 * k); m.box((37 * math.cos(a), 37 * math.sin(a), 8.3), (2.2, 2.2, 0.6), "brass", faces="+z")
def _mast(m, ph, on, lens, bz):
    m.box((0, 0, 8 + 13), (9, 9, 26), "steel")
    m.box((0, 0, 13), (10, 10, 2), "brass")
    if bz: m.box((0, 0, 26 + bz / 2), (6, 6, bz + 2), "steel")
    m.cylinder((0, 0, 34 + bz), 5.5, 2, "steel")
    m.ellipsoid((0, 0, 39.5 + bz), (4.4, 4.4, 4.6), "lamp" if on else "dark")
    for k in range(4):
        a = math.radians(45 + 90 * k); m.capsule((5 * math.cos(a), 5 * math.sin(a), 35 + bz), (5 * math.cos(a), 5 * math.sin(a), 44 + bz), 0.7, 0.7, "team")
    m.cylinder((0, 0, 44 + bz), 5.8, 1.6, "steel")
    if on and not lens:
        for k in range(10):
            a = math.radians(36 * k + 18 * ph); rr = 9 + 2 * ph
            if (k + ph) % 2 == 0: m.ellipsoid((rr * math.cos(a), rr * math.sin(a), 39.5 + bz + (k % 3) - 1), (0.6, 0.6, 0.6), "halo")

def head_base(m, recoil=0.0, flash=False):
    m.box((0, 0, 30), (14, 12, 8), "steel")
    m.box((-1, 0, 34.4), (12, 10, 1), "steelD", faces="+z")
    L = 21 - recoil * 3
    m.capsule((5, 0, 31), (L, 0, 31), 1.5, 1.3, "steel")
    m.ellipsoid((L - 1.5, 0, 31), (0.9, 2.0, 2.0), "brass")
    m.ellipsoid((8, 0, 31), (1.2, 2.6, 2.6), "brass")
    m.box((0, 6.3, 30), (10, 0.6, 2), "team", faces="+v-v")
    if flash: m.ellipsoid((L + 4, 0, 31), (4, 3.2, 3.2), "flash"); m.ellipsoid((L + 2.5, 0, 31), (2, 1.8, 1.8), "lamp")

def head_hail(m, spin=0, flash=-1):
    m.box((-2, 0, 30), (16, 18, 11), "steel")
    m.box((-2, 0, 36), (14, 16, 1), "steelD", faces="+z")
    m.box((-4, 10.5, 29), (10, 3, 7), "brass")                         # ammo drum box / belt feed
    for k in range(6):
        a = math.radians(60 * k + spin * 20)
        y, z = 4.0 * math.cos(a), 31 + 4.0 * math.sin(a)
        m.capsule((6, y, z), (26, y, z), 1.15, 1.1, "steel")
        if k == flash: m.ellipsoid((30, y, z), (3.6, 3, 3), "flash"); m.ellipsoid((28.5, y, z), (1.8, 1.6, 1.6), "lamp")
    m.capsule((6, 0, 31), (26, 0, 31), 1.6, 1.6, "steelD")
    m.ellipsoid((9, 0, 31), (1.0, 5.6, 5.6), "brass")
    m.ellipsoid((22, 0, 31), (0.8, 5.3, 5.3), "brass")

def head_lens(m, pulse=0, beam=False, glow=0):
    m.box((0, 0, 30), (10, 10, 6), "steel")
    m.capsule((0, 0, 52), (0, 0, 72), 1.4, 1.4, "steel")
    for k in range(6):
        z = 55 + k * 2.6
        m.cylinder((0, 0, z), 4.3 - k * 0.15, 1.2, "copper" if k % 2 else "team", cap=False)
        if (k + glow) % 2 == 0 or pulse: m.cylinder((0, 0, z), 4.5 - k * 0.15, 0.6, "cyan", cap=False)
    R = rot_y(-38)                                                        # dish tilted toward the facing
    m.ellipsoid((1, 0, 76), (1.6, 9, 9), "steelD", rot=R)
    m.ellipsoid((2.2, 0, 76.4), (0.8, 8, 8), "brass", rot=R)
    m.ellipsoid((3.0, 0, 76.8), (0.6, 4.6, 4.6), "halo", rot=R)
    m.ellipsoid((4.2, 0, 77.4), (1.6, 2.4 + pulse * 0.7, 2.4 + pulse * 0.7), "lamp")
    if pulse >= 2: m.ellipsoid((5.6, 0, 77.8), (1.2, 1.4, 1.4), "flash")

def head_pitch(m, flare=0, recoil=0.0):
    m.ellipsoid((-2, 0, 32), (12, 12, 9.5), "steelD")
    m.cylinder((-2, 0, 38), 9, 3.5, "copper", r_top=6)
    m.cylinder((-2, 0, 41.5), 3, 2, "brass")
    for s in (-1, 1): m.capsule((-10, s * 9, 26), (-4, s * 11, 38), 1.1, 1.1, "copper")     # naphtha lines
    m.box((-2, 0, 32), (22, 25, 1.2), "brass", faces="+z+u+v")
    r = recoil * 2
    m.capsule((7 - r, 0, 30), (17 - r, 0, 23), 3.0, 5.6, "steelD")
    m.ellipsoid((17.4 - r, 0, 22.8), (1.0, 6.2, 5.8), "brass", rot=rot_y(35))
    m.ellipsoid((18.6 - r, 0, 22), (0.8, 4.2, 4.0), "ember" if not flare else "hot")
    if flare:
        m.ellipsoid((24 - r, 0, 18.5), (5.5, 6, 4.5), "flash"); m.ellipsoid((21.5 - r, 0, 20), (3, 3.5, 2.6), "hot"); m.ellipsoid((20 - r, 0, 21), (1.6, 2, 1.6), "lamp")

HEADS = {"base": head_base, "hail": head_hail, "lens": head_lens, "pitch": head_pitch}

HEAD_K, MOUNT = 1.6, 23.0
def model(variant, ph=0, on=True, pad=True, **hk):
    m = Model(); base(m, ph, on, lens=(variant == "lens"), bz=14.0 if variant == "pitch" else 0.0, pad=pad)
    if variant == "lens": hk.setdefault("glow", ph)
    h = Model(); HEADS[variant](h, **hk)
    o = np.array([0, 0, 30.0])
    for P, N in zip(h.P, h.N):
        Q = P - o
        if variant == "lens":      # the coil/dish column stays slim and sits right above the beacon
            hi = Q[:, 2] > 15
            Q = np.where(hi[:, None], Q * np.array([1.25, 1.25, 1.0]) + np.array([0, 0, -9.0]), Q * HEAD_K)
        else:
            Q = Q * HEAD_K
        m.P.append(Q + np.array([0, 0, MOUNT])); m.N.append(N)
    m.M += h.M
    return m

def r(variant, d, **kw):
    zc = kw.pop("zclip", None)
    return render(model(variant, **kw), CELL, PIVOT, facing=d, contour=3.0, rim=False, zclip=zc)

FIRE = {
 "base": [dict(recoil=1, flash=True), dict(recoil=0.6), dict(recoil=0.2)],
 "hail": [dict(spin=0, flash=0), dict(spin=1, flash=2), dict(spin=2, flash=4)],
 "lens": [dict(pulse=1, beam=True), dict(pulse=2, beam=True), dict(pulse=3, beam=True), dict(pulse=2, beam=True)],
 "pitch": [dict(flare=1, recoil=1), dict(flare=0, recoil=0.6), dict(flare=0, recoil=0.2)],
}
def death(variant):
    W, H = CELL; rnd = random.Random(5); out = []
    for k, (zc, fires, smoke, rub) in enumerate(((None, 5, 1, 0), (30, 8, 2, 10), (16, 8, 2, 25), (9, 0, 1, 35))):
        im = r(variant, "s", on=False, zclip=zc); c = bld._C(im)
        if rub: bld.ST.rubble(c, rnd, rub, 48, 66, 26, 9)
        pts = [(x, y) for x in range(W) for y in range(20, H) if c.get(x, y)[3]]
        if fires and pts: bld.ST.fire(c, pts, rnd, fires, k > 0)
        if smoke: bld.ST.smoke(c, rnd, smoke, 4, 60, [38, 50, 60])
        out.append(c.im)
    return out

def construction():
    out = []
    for frac in (0.15, 0.5, 0.85):
        im = r("base", "s", on=False, zclip=4 + frac * 46)
        out.append(scaffold2(im, frac))
    return out
def scaffold2(im, frac):
    m = Model(); h = 10 + 40 * frac
    for k in range(6):
        a = math.radians(30 + 60 * k); m.cylinder((40 * math.cos(a), 40 * math.sin(a), 0), 0.8, h, "brass")
    for z in np.arange(10, h, 12):
        for k in range(6):
            a, b = math.radians(30 + 60 * k), math.radians(90 + 60 * k)
            p0 = np.array([40 * math.cos(a), 40 * math.sin(a), z]); p1 = np.array([40 * math.cos(b), 40 * math.sin(b), z])
            m.capsule(p0, p1, 0.4, 0.4, "brass")
    sc = render(m, CELL, PIVOT, heading=0, contour=0, rim=False); out = im.copy(); out.alpha_composite(sc); return out

def build(variant):
    A = {}
    A["idle"] = [[r(variant, d, ph=0), r(variant, d, ph=1)] for d in DIRS8]
    A["fire"] = [[r(variant, d, ph=k % 2, **kw) for k, kw in enumerate(FIRE[variant])] for d in DIRS8]
    A["death"] = [death(variant)]
    if variant == "base": A["construction"] = [construction()]
    return A
FPS = {"idle": (2, 2, True), "fire": (3, 12, True), "death": (4, 8, False), "construction": (3, 0, False)}
FPS_LENS = {"fire": (4, 12, True)}
