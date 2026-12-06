"""Phase 2 nodes: Naphtha vent (2x2, 96x64, pivot 48,40), Sedge stand (1x1, 64x48, pivot 32,32),
Welt spawn decal (2x2, 128x64, pivot 64,32)."""
import math, random
import numpy as np
from PIL import Image, ImageDraw
from common import *
from splat import Model, render

T = 45.25
# ---------------- Naphtha vent: dark crust cone, black throat, dull-copper seep. Fixed stock 600 (D31, no Derrick in P2)
VENT_CELL, VENT_PIV = (96, 64), (48, 40)
VENT_STATES = ["full", "half", "low", "dry"]
def vent_model(state, ph=0):
    m = Model(); rnd = random.Random(11)
    lvl = {"full": 3, "half": 2, "low": 1, "dry": 0}[state]
    m.cylinder((0, 0, 0), 30, 4, "tread", r_top=24, cap=False)
    m.cylinder((0, 0, 4), 24, 7, "tread", r_top=12, cap=False)
    m.cylinder((0, 0, 11), 12, 1.5, "dark", r_top=10.5, cap=False)
    m.cylinder((0, 0, 12.4), 9.5, 0.2, "dark")                       # throat
    for k in range(7):                                                # crust plates / cinder lumps on the cone
        a = rnd.uniform(0, 2 * math.pi); rr = rnd.uniform(18, 27)
        m.ellipsoid((rr * math.cos(a), rr * math.sin(a), 3), (3.5, 2.6, 2), "stone" if k % 3 else "tread")
    # seep streams: dull copper rivulets running down the lit S/SE faces into a pool
    n = [0, 2, 3, 4][lvl]
    for k in range(n):
        a = math.radians(20 + 32 * k)
        p0 = np.array([11 * math.cos(a), 11 * math.sin(a), 11.6]); p1 = np.array([24 * math.cos(a), 24 * math.sin(a), 4.2]); p2 = np.array([31 * math.cos(a + 0.1), 31 * math.sin(a + 0.1), 0.6])
        m.capsule(p0, p1, 0.8, 1.0, "copper"); m.capsule(p1, p2, 1.0, 1.3, "copper")
    if lvl:
        R = [0, 5, 8, 11][lvl]
        m.cylinder((27, 21, 0), R, 0.5, "dark")
        m.cylinder((27, 21, 0), R + 1.2, 0.3, "copper", cap=False)
        m.ellipsoid((27 - R * 0.3, 21 - R * 0.3, 0.7), (R * 0.35, R * 0.2, 0.2), "copper")      # oily sheen
        m.cylinder((0, 0, 12.0), 8, 0.6, "copper")                                               # throat brim
        if ph: m.ellipsoid((rnd.uniform(-3, 3), rnd.uniform(-3, 3), 13.2), (1.6, 1.6, 1.2), "copper")   # bubble
    else:
        for k in range(5):
            a = rnd.uniform(0, 2 * math.pi); m.capsule((8 * math.cos(a), 8 * math.sin(a), 11.6), (20 * math.cos(a), 20 * math.sin(a), 5.5), 0.4, 0.3, "dark")
    return m

def vent(state, ph=0): return render(vent_model(state, ph), VENT_CELL, VENT_PIV, heading=0, contour=2.5, rim=False)

# ---------------- Sedge stand (gatherable reed clump; depletes then regrows per gameplay)
SEDGE_CELL, SEDGE_PIV = (64, 48), (32, 32)
SEDGE_STATES = ["dense", "thinned", "stubble", "regrowing"]
def blade(m, base, h, lean, mat, w=1.1):
    b = np.array(base, float); tip = b + np.array([lean[0], lean[1], h])
    side = np.array([-lean[1], lean[0], 0.0]); side = side / (np.linalg.norm(side) + 1e-6) * w
    if not np.any(side): side = np.array([w, 0, 0])
    m.tri(b - side, b + side, tip, mat)
def sedge_model(state, ph=0):
    m = Model(); rnd = random.Random(7)
    clumps = [(-12, -10), (2, -15), (14, -4), (-15, 4), (0, 0), (12, 12), (-4, 14), (8, -8), (-8, -2)]
    keep = {"dense": 9, "thinned": 5, "stubble": 9, "regrowing": 9}[state]
    for i, (cx, cy) in enumerate(clumps):
        m.ellipsoid((cx, cy, 0.2), (4.5, 4.5, 0.5), "olive")
        if i >= keep: continue
        nb = 9
        for k in range(nb):
            a = 2 * math.pi * k / nb + rnd.uniform(-0.3, 0.3); r = rnd.uniform(0.5, 2.5)
            base = (cx + r * math.cos(a), cy + r * math.sin(a), 0.5)
            if state in ("dense", "thinned"):
                h = rnd.uniform(15, 24); sway = 1.2 * math.sin(ph * math.pi + cx * 0.3)
                blade(m, base, h, (4.5 * math.cos(a) + sway, 4.5 * math.sin(a)), "sedge" if k % 3 else "sand", 1.6)
                if k == 0 and h > 15: m.ellipsoid((base[0] + 2 * math.cos(a), base[1] + 2 * math.sin(a), h + 1), (0.9, 0.9, 2.2), "sedge")
            elif state == "stubble":
                blade(m, base, rnd.uniform(2, 4), (0.4 * math.cos(a), 0.4 * math.sin(a)), "sedge", 0.9)
            else:
                blade(m, base, rnd.uniform(2, 4), (0.4 * math.cos(a), 0.4 * math.sin(a)), "sedge", 0.9)
                if k % 2 == 0: blade(m, base, rnd.uniform(5, 8), (0.9 * math.cos(a), 0.9 * math.sin(a)), "olive", 0.8)
    return m
def sedge(state, ph=0): return render(sedge_model(state, ph), SEDGE_CELL, SEDGE_PIV, heading=0, contour=2.0, rim=False)

# ---------------- Welt: Cicatrix spawn scar (ground decal); idle 2@2, pulse 6@10, announced ring overlay 2@4
WELT_CELL, WELT_PIV = (128, 64), (64, 32)
def welt_model(glow=0.0, ph=0):
    m = Model(); rnd = random.Random(21)
    for k in range(11):        # radiating scar ridges
        a = 2 * math.pi * k / 11 + rnd.uniform(-0.15, 0.15); L = rnd.uniform(36, 50)
        p0 = np.array([7 * math.cos(a), 7 * math.sin(a), 1.0]); p1 = np.array([L * math.cos(a + 0.15), L * math.sin(a + 0.15), 0.2])
        m.capsule(p0, (p0 + p1) / 2 + [0, 0, 1.2], 3.0, 2.2, "flesh" if k % 2 else "fleshD")
        m.capsule((p0 + p1) / 2 + [0, 0, 1.2], p1, 1.8, 0.8, "fleshD")
    for k in range(6):
        a = 2 * math.pi * k / 6 + 0.3; m.ellipsoid((11 * math.cos(a), 11 * math.sin(a), 2.0), (4.5, 3.4, 2.6), "kera" if k % 2 else "flesh")
    m.cylinder((0, 0, 0), 8.5, 3.2, "flesh", r_top=6.5, cap=False)
    m.cylinder((0, 0, 3.1), 6.5, 0.2, "bugvoid")
    if glow:
        m.cylinder((0, 0, 3.3), 3 + 3.5 * glow, 0.2, "red")
        m.cylinder((0, 0, 3.4), 1.5 + 3.5 * glow, 0.2, "pink")
        if glow > 0.5: m.cylinder((0, 0, 3.5), 2 * glow, 0.2, "pearl")
        for k in range(11):
            if (k * 7) % 11 < glow * 11:
                a = 2 * math.pi * k / 11; m.capsule((9 * math.cos(a), 9 * math.sin(a), 2.6), ((9 + 14 * glow) * math.cos(a), (9 + 14 * glow) * math.sin(a), 2.3), 0.7, 0.5, "pink")
    if ph:   # idle: wet glints shift
        for k in range(4):
            a = 2 * math.pi * k / 4 + 0.8; m.ellipsoid((17 * math.cos(a), 17 * math.sin(a), 2.2), (0.8, 0.8, 0.6), "pink")
    return m
def welt(glow=0.0, ph=0): return render(welt_model(glow, ph), WELT_CELL, WELT_PIV, heading=0, contour=2.0, rim=False)

def welt_ring(k):
    """announced: 2 px red pulse ring around the decal (two sizes, loop 2@4)."""
    im = Image.new("RGBA", WELT_CELL, (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    rx, ry = (56, 28) if k == 0 else (60, 30)
    c = WELT_PIV
    d.ellipse((c[0] - rx, c[1] - ry, c[0] + rx - 1, c[1] + ry - 1), outline="#FF3A3A", width=2)
    if k == 1: d.ellipse((c[0] - rx + 4, c[1] - ry + 2, c[0] + rx - 5, c[1] + ry - 3), outline="#6A1838", width=1)
    return im

def build():
    return {
        "vent_states": [[vent(s) for s in VENT_STATES]],
        "vent_idle": [[vent("full", 0), vent("full", 1), vent("full", 0)]],
        "sedge_states": [[sedge(s) for s in SEDGE_STATES]],
        "sedge_idle": [[sedge("dense", 0), sedge("dense", 1)]],
        "welt_idle": [[welt(0, 0), welt(0, 1)]],
        "welt_pulse": [[welt(g, k % 2) for k, g in enumerate((0.2, 0.5, 0.8, 1.0, 0.7, 0.35))]],
        "welt_announced": [[welt_ring(0), welt_ring(1)]],
    }
