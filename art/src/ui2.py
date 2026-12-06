"""Phase 2 UI: command / upgrade icons (24x24), resources (12x12), build ghosts, range rings, wave plate parts,
minimap chips, trench meter. palette_b only, opaque pixels."""
import math
from PIL import Image, ImageDraw
from common import *
from ui import P, outline, ic, icon_from_sprite, chunk
from splat import Model, render
import bld, sconce, barriers, gaff, mortar

def model_icon(m, scale, piv=(12, 19), heading=0, facing=None, fit=22, keep=1.0):
    """render into a big canvas, shrink the model scale until it fits `fit` px, then centre it (bottom-weighted)."""
    k = scale * 2.5
    for _ in range(40):
        big = render(m, (96, 96), (48, 70), heading=None if facing else heading, facing=facing, contour=0, rim=False, scale=k)
        bb = big.getbbox()
        if bb and keep < 1: bb = (bb[0], bb[1], bb[2], bb[1] + int((bb[3] - bb[1]) * keep))
        if keep < 1 and bb:
            sub = big.crop(bb); b2 = sub.getbbox(); bb = (bb[0] + b2[0], bb[1] + b2[1], bb[0] + b2[2], bb[1] + b2[3])
        if bb and bb[2] - bb[0] <= fit and bb[3] - bb[1] <= fit: break
        k *= 0.93
    crop = big.crop(bb); im = blank(24, 24)
    im.alpha_composite(crop, ((24 - crop.width) // 2, (24 - crop.height + 1) // 2 + 1)); return im
def bld_icon(name, scale):
    fn, n = bld.MODELS[name]; return model_icon(fn(), scale, (12, 18))
def sconce_icon(v):
    m = sconce.model(v, pad=False); return model_icon(m, 0.6, facing="se")
def wattle_icon():
    m = barriers.wattle_model(10); return model_icon(m, 0.42, (12, 17))
def gate_icon(locked=False, open_a=0):
    m = barriers.gate_model("u", open_a, locked); return model_icon(m, 0.42, (12, 18))
def trench_icon(deep):
    m = barriers.trench_model("u", deep, 0); return model_icon(m, 0.42, (12, 14))

def icon_back():
    im, d = ic(); d.polygon([(4, 12), (11, 5), (11, 9), (19, 9), (19, 15), (11, 15), (11, 19)], fill=rgb("#9CC0E0"))
    d.line([(11, 9), (19, 9)], fill=rgb("#C4D8EC")); return outline(im)
def icon_build():
    im, d = ic()   # brass wrench over a steel plate
    d.rectangle([3, 13, 14, 20], fill=rgb("#3E5C8A")); d.line([(3, 13), (14, 13)], fill=rgb("#6688B8"))
    d.line([(8, 16), (18, 6)], fill=rgb("#D8A238"), width=3)
    d.polygon([(15, 3), (21, 3), (21, 9), (18, 9), (18, 6), (15, 6)], fill=rgb("#D8A238")); d.point([(16, 4), (17, 4)], fill=rgb("#F0C870"))
    return outline(im)
def icon_salvage():
    im, d = ic()   # crate split by a down arrow + return-chip
    d.rectangle([3, 9, 13, 19], fill=rgb("#6688B8")); d.rectangle([3, 9, 13, 10], fill=rgb("#9CC0E0"))
    d.line([(3, 9), (13, 19)], fill=rgb("#141A2E")); d.line([(13, 9), (3, 19)], fill=rgb("#26345A"))
    d.polygon([(15, 4), (21, 4), (21, 12), (23, 12), (18, 18), (13, 12), (15, 12)], fill=rgb("#FFB020"))
    return outline(im)
def icon_repair():
    im, d = ic()
    d.line([(4, 20), (13, 11)], fill=rgb("#9CC0E0"), width=3)
    d.ellipse([11, 3, 21, 13], fill=rgb("#C4D8EC")); d.polygon([(15, 2), (22, 2), (22, 9), (17, 8)], fill=(0, 0, 0, 0))
    d.line([(12, 9), (14, 11)], fill=rgb("#6688B8"))
    for (x, y, c) in ((6, 6, "#FFFFF4"), (5, 8, "#FFF08C"), (8, 5, "#FFF08C"), (4, 4, "#40F0E0"), (9, 8, "#FFB020")): d.point([(x, y)], fill=rgb(c))
    return outline(im)
def icon_lock(locked=True):
    im, d = ic()
    d.arc([7, 2, 16, 13], 180, 360, fill=rgb("#C4D8EC"), width=2)
    if not locked: d.rectangle([14, 6, 16, 10], fill=(0, 0, 0, 0)); d.arc([13, 0, 22, 11], 180, 360, fill=rgb("#C4D8EC"), width=2)
    d.rectangle([5, 9, 18, 20], fill=rgb("#D8A238")); d.rectangle([5, 9, 18, 10], fill=rgb("#F0C870"))
    d.rectangle([11, 13, 12, 17], fill=rgb("#141A2E"))
    if locked: d.point([(17, 19)], fill=rgb("#40F0E0"))
    return outline(im)
def icon_brace():
    im = blank(24, 24)
    g = gaff.build()["brace"][0][1]
    ys = [y for y in range(g.height) for x in range(g.width) if g.getpixel((x, y))[3]]; xs = [x for y in range(g.height) for x in range(g.width) if g.getpixel((x, y))[3]]
    crop = g.crop((min(xs), min(ys), max(xs) + 1, max(ys) + 1)); im.alpha_composite(crop, ((24 - crop.width) // 2, 24 - crop.height - 1))
    return im
def sprite_icon(src):
    ys = [y for y in range(src.height) for x in range(src.width) if src.getpixel((x, y))[3]]; xs = [x for y in range(src.height) for x in range(src.width) if src.getpixel((x, y))[3]]
    crop = src.crop((min(xs), min(ys), max(xs) + 1, max(ys) + 1))
    if crop.width > 24 or crop.height > 24: crop = crop.crop((max(0, (crop.width - 24) // 2), max(0, crop.height - 24), max(0, (crop.width - 24) // 2) + 24, crop.height))
    im = blank(24, 24); im.alpha_composite(crop, ((24 - crop.width) // 2, 24 - crop.height)); return im
def icon_flare():
    im, d = ic()
    d.line([(12, 22), (12, 10)], fill=rgb("#FFB020")); d.point([(11, 18), (13, 15)], fill=rgb("#4A4E6A"))
    for k in range(8):
        a = k / 8 * 2 * math.pi; d.line([(12 + 3 * math.cos(a), 7 + 3 * math.sin(a)), (12 + 6 * math.cos(a), 7 + 6 * math.sin(a))], fill=rgb("#FFF08C" if k % 2 else "#FFB020"))
    d.rectangle([11, 6, 13, 8], fill=rgb("#FFFFF4")); return outline(im)
def icon_deploy(down=True):
    im, d = ic()
    d.rectangle([5, 12, 18, 16], fill=rgb("#3E5C8A")); d.line([(5, 12), (18, 12)], fill=rgb("#6688B8"))
    d.line([(10, 12), (17, 3) if down else (19, 9)], fill=rgb("#26345A"), width=3)
    if down:
        for x in (5, 18): d.line([(x, 16), (x + (-2 if x < 10 else 2), 21)], fill=rgb("#D8A238"), width=2)
        d.polygon([(10, 18), (14, 18), (12, 21)], fill=rgb("#40F0E0"))
    else:
        d.rectangle([4, 17, 19, 19], fill=rgb("#141A2E"))
        d.polygon([(10, 21), (14, 21), (12, 18)], fill=rgb("#40F0E0"))
    return outline(im)
def icon_attack_ground():
    im, d = ic()
    d.ellipse([2, 10, 21, 20], outline=rgb("#FF3A3A")); d.ellipse([7, 13, 16, 17], outline=rgb("#FFB020"))
    d.line([(12, 2), (12, 13)], fill=rgb("#E6DCC4"), width=2); d.polygon([(9, 10), (15, 10), (12, 14)], fill=rgb("#E6DCC4"))
    return outline(im)
def upgrade_badge(icon, col):
    im = icon.copy()
    for (x, y) in ((18, 1), (19, 1), (20, 1), (21, 1), (18, 2), (21, 2), (19, 3), (20, 3)): P(im, x + 1, y, col)
    P(im, 20, 1, "#FFFFF4"); return im

# ---------- resources 12x12
def res_naphtha():
    im = blank(12, 12); d = ImageDraw.Draw(im)
    d.polygon([(6, 0), (10, 6), (10, 8), (8, 10), (4, 10), (2, 8), (2, 6)], fill=rgb("#7A3A1A"))
    d.polygon([(6, 2), (8, 6), (8, 8), (6, 9), (4, 8)], fill=rgb("#D06A30")); d.point([(5, 6), (5, 7)], fill=rgb("#FFA850"))
    d.point([(4, 4)], fill=rgb("#141A2E")); return outline(im)
def res_sedge():
    im = blank(12, 12); d = ImageDraw.Draw(im)
    for x, c in ((3, "#8A5418"), (5, "#D8A238"), (7, "#A8743A"), (9, "#8A5418")): d.line([(x, 10), (x + (x - 6) // 3, 1 + abs(x - 6) // 2)], fill=rgb(c))
    d.rectangle([2, 6, 10, 7], fill=rgb("#4A2A10")); return outline(im, "#2E2A3A")

# ---------- build ghosts: footprint diamonds (n x n tiles), valid / invalid / warning; 1 px edge + Bayer fill
GHOST = {"valid": ("#40E070", "#40E070"), "invalid": ("#FF3A3A", "#FF3A3A"), "warning": ("#FFB020", "#FFB020")}
def ghost(n, kind):
    W, H = 64 * n, 32 * n; im = blank(W, H); edge, fill = GHOST[kind]
    cx, cy = W / 2, H / 2
    for y in range(H):
        for x in range(W):
            e = abs(x + .5 - cx) / (W / 2) + abs(y + .5 - cy) / (H / 2)
            if e > 1: continue
            if e > 1 - 2.2 / (H / 2) * 0.5: P(im, x, y, edge)
            elif (x % 4 == 0 and y % 2 == 0 and (x // 4 + y // 2) % 2 == 0): P(im, x, y, fill)
            # tile grid inside multi-tile ghosts
            u = (x + .5 - cx) / 32 + (y + .5 - cy) / 16; v = (y + .5 - cy) / 16 - (x + .5 - cx) / 32
            if n > 1 and (abs((u + n) / 2 - round((u + n) / 2)) < 0.03 or abs((v + n) / 2 - round((v + n) / 2)) < 0.03) and (x + y) % 3 == 0: P(im, x, y, edge)
    return im

# ---------- range rings (S=1). Dashed teal = own attack range; dashed pink = enemy threat; dotted gold = lamp vision;
# solid red + Bayer hatch = Mortar dead zone; nested = splash preview.
def ring_px(R, style, w=2):
    a, b = 45.25 * R, 22.63 * R; W, H = int(2 * a) + 6, int(2 * b) + 6; cx, cy = W / 2, H / 2
    im = blank(W, H); per = 2 * math.pi
    lite, dark = {"own": ("#40F0E0", "#10A0B0"), "threat": ("#FFA0B0", "#B03A5C"), "vision": ("#FFF08C", "#D8A238"),
                  "dead": ("#FF3A3A", "#6A1838"), "splash": ("#FFB020", "#FF5A1E")}[style]
    for y in range(H):
        for x in range(W):
            dx, dy = x + .5 - cx, y + .5 - cy
            e = (dx / a) ** 2 + (dy / b) ** 2
            ei = (dx / (a - w)) ** 2 + (dy / max(b - w * 0.6, 0.5)) ** 2
            on = e <= 1 and ei > 1
            ang = math.atan2(dy / b, dx / a); arc = (ang % per) * a       # ~px along the ring
            if on:
                if style in ("own", "threat") and (arc // 8) % 2: continue
                if style == "vision" and (arc // 3) % 3: continue
                P(im, x, y, lite if dy < b * 0.35 else dark)
            elif style == "dead" and e <= 1 and (x % 4 == 0 and y % 2 == 0 and (x // 4 + y // 2) % 2 == 0):
                P(im, x, y, dark)
    return im, (W // 2, H // 2)
def splash_preview(radii):
    R = max(radii); base, piv = ring_px(R, "splash", 1)
    for r in sorted(radii)[:-1]:
        im, p = ring_px(r, "splash", 1); base.alpha_composite(im, (piv[0] - p[0], piv[1] - p[1]))
    return base, piv
RINGS = {"gaff_attack": (1.625, "own"), "carbine_attack": (5.3, "own"), "sconce_attack": (7.0, "own"),
         "sconce_upgraded_attack": (8.0, "own"), "mortar_attack": (11.45, "own"), "mortar_deadzone": (3.45, "dead"),
         "quill_threat": (6.35, "threat"), "scute_threat": (0.75 + 1.0, "threat"), "burr_threat": (0.25 + 0.5, "threat"),
         "sconce_lamp_vision": (8.0, "vision")}

# ---------- wave plate parts
def bell(hot=False):
    im = blank(16, 16); d = ImageDraw.Draw(im)
    d.polygon([(8, 2), (12, 5), (13, 11), (14, 12), (2, 12), (3, 11), (4, 5)], fill=rgb("#D8A238" if not hot else "#FFB020"))
    d.line([(5, 6), (5, 10)], fill=rgb("#F0C870")); d.rectangle([7, 13, 9, 14], fill=rgb("#A8743A"))
    if hot:
        for (x, y) in ((1, 4), (0, 7), (15, 4), (15, 7)): P(im, x, y, "#FFF08C")
    return outline(im)
def edge_arrow(k):
    im = blank(16, 16); d = ImageDraw.Draw(im)
    o = k
    d.polygon([(2 + o, 3), (13 + o, 8), (2 + o, 13), (5 + o, 8)], fill=rgb("#FF3A3A")); d.line([(3 + o, 4), (12 + o, 8)], fill=rgb("#FFA0B0"))
    return outline(im)
def pip(kind):
    im = blank(8, 8); d = ImageDraw.Draw(im)
    if kind == "elite": d.polygon([(4, 0), (7, 4), (4, 7), (0, 4)], fill=rgb("#FFB020")); d.point([(4, 2)], fill=rgb("#FFFFF4"))
    elif kind == "boss": d.polygon([(0, 6), (1, 1), (3, 4), (4, 0), (5, 4), (7, 1), (7, 6)], fill=rgb("#FF3A3A")); d.line([(1, 6), (6, 6)], fill=rgb("#FFB020"))
    elif kind == "hardened":   # bone plate pip (Hardened affix, W5)
        d.rectangle([1, 2, 6, 6], fill=rgb("#E6DCC4")); d.line([(1, 2), (6, 2)], fill=rgb("#FFFFF4")); d.line([(1, 4), (6, 4)], fill=rgb("#B03A5C"))
    return outline(im)
def chip(text_px, col):
    """HIGH / LOW ground chip, 20x8; 3x5 pixel glyphs"""
    G = {"H": ["1.1", "1.1", "111", "1.1", "1.1"], "I": ["111", ".1.", ".1.", ".1.", "111"], "G": [".11", "1..", "1.1", "1.1", ".11"],
         "L": ["1..", "1..", "1..", "1..", "111"], "O": [".1.", "1.1", "1.1", "1.1", ".1."], "W": ["1.1", "1.1", "1.1", "111", "1.1"]}
    w = 4 * len(text_px) + 3; im = blank(w, 9)
    for y in range(9):
        for x in range(w): P(im, x, y, "#141A2E" if x in (0, w - 1) or y in (0, 8) else "#26345A")
    for i, ch in enumerate(text_px):
        for yy, r in enumerate(G[ch]):
            for xx, c in enumerate(r):
                if c == "1": P(im, 2 + i * 4 + xx, 2 + yy, col)
    return im
def trench_meter(frac):
    im = blank(24, 3)
    for x in range(24):
        for y in range(3): P(im, x, y, "#0E1020")
    for x in range(1, 23): P(im, x, 1, "#2A0C1A")
    for x in range(1, 1 + round(22 * frac)): P(im, x, 1, "#B03A5C")
    return im
def gate_chip(state):
    im = blank(5, 5); col = {"open": "#40F0E0", "closed": "#3E5C8A", "locked": "#D8A238"}[state]
    for x in range(5):
        for y in range(5): P(im, x, y, col if (state != "open" or x in (0, 4)) else (0, 0, 0, 0) if False else col)
    if state == "open":
        for y in range(5): P(im, 2, y, "#141A2E"); P(im, 1, y, "#141A2E"); P(im, 3, y, "#141A2E")
    if state == "locked": P(im, 2, 2, "#141A2E")
    return im
def minimap_chips2():
    n = blank(3, 3); [P(n, x, y, "#7A3A1A") for x in range(3) for y in range(3)]; P(n, 1, 1, "#D06A30")
    s = blank(3, 3); [P(s, x, y, "#D8A238") for x in range(3) for y in range(3) if y >= abs(x - 1)]
    w = blank(3, 3); [P(w, x, y, "#FF3A3A") for x in range(3) for y in range(3)]; P(w, 1, 1, "#2A0C1A")
    h = blank(1, 1); P(h, 0, 0, "#B4BAD4")
    return {"naphtha_3x3": n, "sedge_3x3": s, "welt_3x3": w, "high_ground_1x1": h}

def icons():
    G = gaff.build()["idle"][0][0]; M = mortar.build()["deployed_idle"][0][0]
    I = {"billet": bld_icon("billet", 0.30), "yard": bld_icon("yard", 0.17), "range": bld_icon("range", 0.17), "pit": bld_icon("pit", 0.17),
         "sconce": sconce_icon("base"), "wattle": wattle_icon(), "gate": gate_icon(), "trench": trench_icon(False), "trench_deep": trench_icon(True),
         "gaff": sprite_icon(G), "mortar": model_icon(mortar.model(deploy=1.0), 0.55, facing="se"),
         "back": icon_back(), "build": icon_build(), "salvage": icon_salvage(), "repair": icon_repair(),
         "lock": icon_lock(True), "unlock": icon_lock(False), "brace": icon_brace(), "flare": icon_flare(),
         "deploy": icon_deploy(True), "undeploy": icon_deploy(False), "attack_ground": icon_attack_ground()}
    U = {"hail": upgrade_badge(sconce_icon("hail"), "#FFB020"), "lens": upgrade_badge(sconce_icon("lens"), "#FFB020"),
         "pitch": upgrade_badge(sconce_icon("pitch"), "#FFB020")}
    return I, U
ICON_ORDER2 = ["billet", "yard", "range", "pit", "sconce", "wattle", "gate", "trench", "trench_deep", "gaff", "mortar", "back", "build",
               "salvage", "repair", "lock", "unlock", "brace", "flare", "deploy", "undeploy", "attack_ground"]
UPGRADE_ORDER = ["hail", "lens", "pitch"]
CARDS2 = {"rigger": ["move", "stop", "hold", "attack", "gather", "return", "build", "repair"],
          "build_card": ["billet", "yard", "range", "sconce", "wattle", "back"],
          "build_card_phase3": ["pit", "trench", "trench_deep"],
          "yard": ["gaff", "rally", "salvage", "cancel"], "gaff": ["move", "stop", "hold", "attack", "patrol", "brace"],
          "range": ["carbine", "rally", "salvage", "cancel"], "stake": ["rigger", "flare", "rally", "cancel"],
          "sconce": ["hail", "lens", "pitch", "salvage", "cancel"], "wattle": ["gate", "salvage"], "gate": ["lock", "unlock", "salvage"],
          "pit": ["mortar", "rally", "salvage", "cancel"], "mortar": ["move", "stop", "hold", "attack", "deploy", "undeploy", "attack_ground"]}
