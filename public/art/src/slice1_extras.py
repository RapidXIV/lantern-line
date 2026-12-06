"""Phase 3B slice 1 extras (D86): command icons (Ashlar, Reface, Drop), resource icons (Pearl, Mother-pearl), minimap chips (Granuloma R1-R3,
Pearl, Mother-pearl, carrier ring, Ashlar), the dropped Mother-pearl ground highlight and the Ashlar Gate jambs (plate pillars).
palette_b only, binary alpha, same helpers as ui.py / ui2.py / barriers.py."""
import math
import numpy as np
from PIL import Image, ImageDraw
from common import *
from ui import P, outline, ic
import ui2
import splat
from splat import Model, render
import barriers
import slice1_art as S

# ------------------------------------------------------------------ command icons 24x24 (order = manifest 'order')
def icon_ashlar():
    """Ashlar build icon: a short plated wall run (model render, same recipe as the Wattle / Gate icons)"""
    return ui2.model_icon(S.ashlar_model(10), 0.42, (12, 17))

def icon_reface():
    """Reface: a sedge Wattle stub (left) -> brass arrow -> plated Ashlar block (right)"""
    im = blank(24, 24); d = ImageDraw.Draw(im)
    # wattle stub: three sedge stakes joined by a sand band
    for x, c in ((2, "#8A5418"), (4, "#D8A238"), (6, "#A8743A"), (8, "#8A5418")):
        d.line([(x, 20), (x, 12 + (x % 3))], fill=rgb(c))
    d.line([(1, 17), (9, 17)], fill=rgb("#C8B07A")); d.line([(1, 14), (9, 14)], fill=rgb("#7A6440"))
    # ashlar block: dark-slate jacket, pale Hardpan top, steel coping
    d.polygon([(14, 15), (19, 12), (23, 14), (23, 20), (19, 22), (14, 20)], fill=rgb("#26345A"))
    d.polygon([(14, 15), (19, 12), (23, 14), (19, 16)], fill=rgb("#8A90B0"))
    d.line([(14, 15), (19, 12), (23, 14)], fill=rgb("#C4D8EC")); d.line([(19, 16), (19, 22)], fill=rgb("#141A2E"))
    d.line([(14, 17), (19, 19), (23, 17)], fill=rgb("#3E5C8A"))
    # brass bent arrow over the top, pointing right
    d.line([(3, 9), (3, 5), (14, 5)], fill=rgb("#D8A238"), width=2)
    d.polygon([(13, 1), (20, 5), (13, 9)], fill=rgb("#F0C870"))
    return outline(im)

def icon_drop():
    """Drop (key D): a lilac shard falling onto a ground line, brass down chevron"""
    im = blank(24, 24); d = ImageDraw.Draw(im)
    d.polygon([(8, 2), (12, 6), (12, 14), (8, 17), (4, 14), (4, 6)], fill=rgb("#B89CFF"))
    d.polygon([(8, 2), (4, 6), (4, 14), (7, 15), (7, 5)], fill=rgb("#F4D8FF"))
    d.polygon([(8, 2), (12, 6), (12, 14), (8, 17), (9, 14), (9, 5)], fill=rgb("#8A90B0"))
    d.line([(1, 22), (14, 22)], fill=rgb("#7A3A1A")); d.line([(3, 20), (12, 20)], fill=rgb("#6A1838"))
    d.polygon([(16, 5), (21, 5), (21, 12), (23, 12), (18.5, 18), (14, 12), (16, 12)], fill=rgb("#FFB020"))
    d.line([(16, 5), (21, 5)], fill=rgb("#F0C870"))
    return outline(im)

# ------------------------------------------------------------------ resource icons 12x12 (HUD counters)
def res_pearl():
    im = blank(12, 12); d = ImageDraw.Draw(im)
    d.polygon([(6, 0), (9, 3), (9, 9), (6, 10), (3, 9), (3, 3)], fill=rgb("#B4BAD4"))
    d.polygon([(6, 0), (3, 3), (3, 9), (5, 9), (5, 2)], fill=rgb("#F4D8FF")); d.point([(6, 3)], fill=rgb("#F4D8FF"))
    d.line([(3, 10), (9, 10)], fill=rgb("#B03A5C"))
    return outline(im)
def res_mother():
    im = blank(12, 12); d = ImageDraw.Draw(im)
    d.polygon([(6, 0), (10, 3), (10, 9), (6, 10), (2, 9), (2, 3)], fill=rgb("#B89CFF"))
    d.polygon([(6, 0), (2, 3), (2, 9), (4, 9), (5, 2)], fill=rgb("#F4D8FF"))
    d.polygon([(6, 0), (10, 3), (10, 9), (6, 10), (7, 8), (7, 2)], fill=rgb("#8A90B0"))
    d.line([(2, 10), (10, 10)], fill=rgb("#B03A5C"))
    return outline(im, "#B89CFF")                           # lilac outline on the mother counter (plan 14.1)

# ------------------------------------------------------------------ minimap chips
def chip(rows, key):
    h = len(rows); w = len(rows[0]); im = blank(w, h); place(im, rows, key, 0, 0); return im
RED, DARK = "#FF3A3A", "#2A0C1A"
def mm_granuloma(t):
    """hostile camp chips scaled by tier (R1 2x2, R2 3x3, R3 4x4): enemy red body, pearl-held centre (dull wine / common / mother)"""
    if t == 1: return chip(["RR", "RW"], {"R": RED, "W": "#6A1838"})
    if t == 2: return chip(["RRR", "RPR", "RRR"], {"R": RED, "P": "#F4D8FF"})
    return chip(["RRRR", "RMMR", "RMMR", "RRRR"], {"R": RED, "M": "#B89CFF"})
def mm_pearl_common(): return chip(["P"], {"P": "#F4D8FF"})
def mm_pearl_mother(): return chip(["MM", "MP"], {"M": "#B89CFF", "P": "#F4D8FF"})
def mm_carrier_ring():
    """lilac ring around the carrier's 1 px unit dot (centre left clear: the engine draws its own dot there)"""
    return chip(["MMM", "M.M", "MMM"], {"M": "#B89CFF"})
def mm_ashlar(): return chip(["A"], {"A": "#3E5C8A"})     # wall segment tick = the Gate chip steel body (#3E5C8A); own colour stays the cyan unit / structure rule

# ------------------------------------------------------------------ dropped Mother-pearl ground highlight (2@2), 56x28, pivot 28,14
HL_CELL, HL_PIV = (56, 28), (28, 14)
def pearl_highlight(f=0):
    """dashed lilac ellipse on the ground (the 0.6 click radius = 27 x 13.6 px half-axes) + four #F4D8FF ticks; f1 shifts the dash phase.
    Binary alpha, ground decal drawn UNDER the pearl, never a click target."""
    im = blank(*HL_CELL); px = im.load(); cx, cy = HL_PIV[0] - 0.5, HL_PIV[1] - 0.5; a, b = 26.5, 13.0
    pts = []
    for k in range(720):
        t = 2 * math.pi * k / 720; q = (int(round(cx + a * math.cos(t))), int(round(cy + b * math.sin(t))))
        if not pts or pts[-1] != q: pts.append(q)
    for i, (x, y) in enumerate(pts):
        if ((i + 3 * f) // 3) % 2 == 0: px[x, y] = rgb("#B89CFF") + (255,)
    for (x, y) in ((int(cx + a), int(cy)), (int(cx - a), int(cy)), (int(cx), int(cy + b)), (int(cx), int(cy - b))):
        for dx in (0, 1):
            if 0 <= x + dx < HL_CELL[0]: px[x + dx, y] = rgb("#F4D8FF") + (255,)
    return im

# ------------------------------------------------------------------ Gate x Ashlar (plate-pillar jambs), cell 64x48 pivot 32,32, same frames as the Phase 2 Gate
# Pillar bulk (J / JW / JA) kept: at 1x the jambs meet the neighbouring Ashlar arms at the designed seam;
# the adjacent segments' caps (pale Hardpan tops + brass bosses) stay fully visible, so no 1 px side trim.
J = 18.2; JW, JA = 8.8, 12.0          # jamb centre along the run, jamb length along / across the run
# Rest-state id band: #08506A (tc-shadow), V≈42%. The only palette teal in the 40-50% value window, and
# dimmer than the Phase 2 Gate's team / emissive-cyan band (#10A0B0 / #40F0E0). Bright cyan is engine-only
# (hover / selected outlines); the lock state reads from the existing brass padlock pip, with no extra tint.
TEAL_REST = "#08506A"
def _gate_ramps():
    return {**splat.RAMPS, "teal_rest": dict(r=[TEAL_REST, TEAL_REST], out="#141A2E", rim=None)}
def gate_ashlar_model(axis, open_a=0.0, locked=False):
    def Pp(a, b, z): return (a, b, z) if axis == "u" else (b, a, z)
    def Sz(a, b, z): return (a, b, z) if axis == "u" else (b, a, z)
    m = Model(); HJ = S.WALL_Z + 3.0
    for s in (-1, 1):
        m.box(Pp(s * J, 0, 1.0), Sz(JW + 2.4, JA + 2.4, 2.0), "stone", faces="+u+v+z")                  # footing
        m.box(Pp(s * J, 0, HJ / 2), Sz(JW, JA, HJ), "steelD", faces="+u+v")                              # plate pillar (Ashlar jacket)
        m.box(Pp(s * J, 0, HJ - 0.5), Sz(JW - 2.6, JA - 2.6, 1.0), "pan", faces="+z")                    # Hardpan core cap
        for (ea, eb, la, lb) in ((JW / 2 - 0.7, 0, 1.4, JA), (-JW / 2 + 0.7, 0, 1.4, JA), (0, JA / 2 - 0.7, JW, 1.4), (0, -JA / 2 + 0.7, JW, 1.4)):
            m.box(Pp(s * J + ea, eb, HJ + 0.1), Sz(la, lb, 0.8), "steel", faces="+z+u+v")                  # steel coping
        m.box(Pp(s * J, 0, 7 * S.K()), Sz(JW + 0.4, JA + 0.4, 1.2), "teal_rest", faces="+u+v-u-v")        # dim teal base band (Gate id, rest)
        m.box(Pp(s * J, 0, HJ + 1.0), Sz(3.4, 3.4, 0.8), "brass", faces="+z")                            # brass boss
        for t in (0.0,):
            m.box(Pp(s * J, JA / 2 + 0.2, HJ / 2), Sz(0.7, 0.5, HJ - 1), "dark", faces="+v" if axis == "u" else "+u")
    m.box(Pp(0, 0, HJ + 2.7), Sz(2 * J - 2.0, 5.0, 2.6), "steel")                                         # lintel
    m.box(Pp(0, 0, HJ + 4.1), Sz(2 * J - 5.0, 1.4, 0.5), "teal_rest", faces="+z")                          # dim teal lintel seam (rest)
    if locked: m.box(Pp(0, 2.8, HJ + 2.6), Sz(3, 1.2, 3), "brass")                                        # padlock pip (lock reads from this glyph; no extra tint)
    Jin = J - JA * 0 - JW / 2                                                                             # jamb inner face along the run
    leaf = Jin - 0.8 - 0.2
    for s in (-1, 1):
        hx = -s * (Jin - 0.8)
        ang = math.radians(open_a) * s
        d = np.array([s * math.cos(ang), math.sin(ang)]); nrm = np.array([-d[1], d[0]])
        a0 = np.array([hx, 0.0]); a1 = a0 + d * leaf
        for t in np.linspace(-0.8, 0.8, 3):
            o = nrm * t
            m.quad(Pp(*(a0 + o), 1.5), Pp(*(a1 + o), 1.5), Pp(*(a0 + o), 16), "steel", two_sided=True)
        for z, mat2 in ((5, "brass"), (12, "brass")):
            m.capsule(Pp(*(a0 + nrm * 1.0), z), Pp(*(a1 + nrm * 1.0), z), 0.5, 0.5, mat2)
            m.capsule(Pp(*(a0 - nrm * 1.0), z), Pp(*(a1 - nrm * 1.0), z), 0.5, 0.5, mat2)
        m.capsule(Pp(*a1, 1.5), Pp(*a1, 16), 0.7, 0.7, "steelD")
    return m

def gate_ashlar(axis, open_a=0.0, locked=False):
    return render(gate_ashlar_model(axis, open_a, locked), barriers.CELL, barriers.PIVOT, heading=0, contour=2.5, rim=False, ramps=_gate_ramps())

def gate_ashlar_sheets(axis):
    return {"states": [[gate_ashlar(axis), gate_ashlar(axis, 88), gate_ashlar(axis, 0, True)]],
            "toggle": [[gate_ashlar(axis, a) for a in (0, 30, 60, 88)]]}
