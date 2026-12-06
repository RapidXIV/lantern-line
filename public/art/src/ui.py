"""Phase 1 UI kit (virtual px; engine draws UI at integer scale). palette_b only, opaque pixels."""
import math
from PIL import ImageDraw
from common import *
import rigger, carbine

def P(im, x, y, h):
    if 0 <= x < im.width and 0 <= y < im.height: im.putpixel((x, y), rgb(h) + (255,))

def outline(im, h="#141A2E"):
    src = im.copy().load(); W, H = im.size
    for y in range(H):
        for x in range(W):
            if src[x, y][3] == 0 and any(0 <= x+a < W and 0 <= y+b < H and src[x+a, y+b][3] for a, b in ((1,0),(-1,0),(0,1),(0,-1))):
                P(im, x, y, h)
    return im

# ---------- selection rings: footprint ellipse (r tiles -> 90.5r x 45.25r px) + 2 px each side
RING_R = {"r025": 0.25, "r030": 0.30, "r050": 0.50, "r100": 1.0, "r150": 1.5, "r200": 2.0}
def ring(r, scale=1, hostile=False):
    w = round(90.5 * r) + 4; h = round(45.25 * r) + 4
    W, H = (w + 2) * scale, (h + 2) * scale
    im = blank(W, H); cx, cy = W / 2, H / 2
    a, b = w * scale / 2, h * scale / 2
    lite, dark = ("#FF3A3A", "#6A1838") if hostile else ("#40F0E0", "#10A0B0")
    t = 2 * scale if r <= 0.5 else 2 * scale
    for y in range(H):
        for x in range(W):
            e = ((x + .5 - cx) / a) ** 2 + ((y + .5 - cy) / b) ** 2
            ei = ((x + .5 - cx) / (a - t)) ** 2 + ((y + .5 - cy) / (b - t * 0.6)) ** 2
            if e <= 1 and ei > 1:
                P(im, x, y, lite if (y + .5) < cy + (b - t) * 0.35 else dark)   # front arc darker: reads as a ground ring
    return im, (W // 2, H // 2)

# ---------- HP bar parts: 3 px tall bar = 1 px ui-bg frame + 1 px fill, ends capped. Sheet: rows full/66/33/empty, 24 wide
HP = {"green": "#40E070", "amber": "#FFB020", "red": "#FF3A3A"}
def hp_bars():
    out = []
    for frac, col in ((1.0, HP["green"]), (0.6, HP["amber"]), (0.3, HP["red"]), (0.0, HP["red"])):
        im = blank(24, 3)
        for x in range(24):
            for y in range(3): P(im, x, y, "#0E1020")
        for x in range(1, 1 + round(22 * frac)): P(im, x, 1, col)
        out.append([im])
    return out

# ---------- HUD 9-slices
def topbar():
    im = blank(48, 16)
    for y in range(16):
        for x in range(48): P(im, x, y, "#0E1020")
    for x in range(48): P(im, x, 14, "#3E5C8A"); P(im, x, 15, "#141A2E"); P(im, x, 13, "#08506A")
    for x in (4, 43): P(im, x, 14, "#D8A238")
    return im
def panel():
    """48x48, slice 16/16/16; steel frame, team-trim inner line, brass corner rivets"""
    im = blank(48, 48)
    for y in range(48):
        for x in range(48):
            edge = min(x, y, 47 - x, 47 - y)
            P(im, x, y, "#141A2E" if edge == 0 else ("#6688B8" if (x < 2 or y < 2) else "#3E5C8A") if edge == 1 else
                       "#26345A" if edge == 2 else "#10A0B0" if edge == 3 else "#0E1020")
    for (x, y) in ((5, 5), (42, 5), (5, 42), (42, 42)): P(im, x, y, "#D8A238"); P(im, x + 1, y, "#F0C870")
    return im
def minimap_frame():
    im = blank(168, 88)
    for y in range(88):
        for x in range(168):
            edge = min(x, y, 167 - x, 87 - y)
            if edge < 4:
                P(im, x, y, ["#141A2E", "#6688B8" if x < 2 or y < 2 else "#3E5C8A", "#26345A", "#10A0B0"][edge])
    return im

# ---------- command buttons 28x28: normal, hover, pressed, unaffordable (hidden = not drawn)
def button(state):
    im = blank(28, 28)
    fill = {"normal": "#26345A", "hover": "#3E5C8A", "pressed": "#141A2E", "unaffordable": "#26345A"}[state]
    lit, shd = ("#6688B8", "#141A2E") if state != "pressed" else ("#141A2E", "#6688B8")
    if state == "hover": lit = "#40F0E0"
    for y in range(28):
        for x in range(28):
            if x in (0, 27) or y in (0, 27): P(im, x, y, "#0E1020")
            elif x == 1 or y == 1: P(im, x, y, lit)
            elif x == 26 or y == 26: P(im, x, y, shd)
            else:
                P(im, x, y, fill)
                if state == "unaffordable" and (x + y) % 4 == 0: P(im, x, y, "#6A1838")
    return im

# ---------- 24x24 command icons
def ic(): im = blank(24, 24); return im, ImageDraw.Draw(im)
def icon_move():
    im, d = ic()
    d.polygon([(5, 18), (14, 9), (11, 6), (19, 4), (17, 12), (15, 10), (6, 19)], fill=rgb("#E6DCC4"))
    d.line([(6, 19), (15, 10)], fill=rgb("#9CC0E0")); return outline(im)
def icon_stop():
    im, d = ic()
    d.polygon([(8, 3), (15, 3), (20, 8), (20, 15), (15, 20), (8, 20), (3, 15), (3, 8)], fill=rgb("#FF3A3A"))
    d.polygon([(8, 3), (15, 3), (20, 8), (3, 8)], fill=rgb("#FF5A1E"))
    d.rectangle([7, 10, 16, 13], fill=rgb("#E6DCC4")); return outline(im)
def icon_hold():
    im, d = ic()
    d.polygon([(4, 4), (19, 4), (19, 12), (12, 20), (4, 12)], fill=rgb("#6688B8"))
    d.polygon([(4, 4), (11, 4), (11, 19), (4, 12)], fill=rgb("#9CC0E0"))
    d.line([(11, 6), (11, 17)], fill=rgb("#40F0E0")); d.line([(12, 6), (12, 17)], fill=rgb("#10A0B0")); return outline(im)
def icon_attack():
    im, d = ic()
    d.ellipse([4, 4, 19, 19], outline=rgb("#FFB020")); d.ellipse([5, 5, 18, 18], outline=rgb("#D8A238"))
    for (a, b, c, e) in ((11, 1, 12, 7), (11, 16, 12, 22), (1, 11, 7, 12), (16, 11, 22, 12)): d.rectangle([a, b, c, e], fill=rgb("#E6DCC4"))
    d.rectangle([10, 10, 13, 13], fill=rgb("#FF3A3A")); return outline(im)
def icon_patrol():
    im, d = ic()
    d.arc([3, 5, 20, 18], 200, 340, fill=rgb("#40F0E0"), width=2); d.arc([3, 5, 20, 18], 20, 160, fill=rgb("#10A0B0"), width=2)
    d.polygon([(17, 3), (21, 8), (15, 9)], fill=rgb("#40F0E0")); d.polygon([(6, 20), (2, 15), (8, 14)], fill=rgb("#10A0B0"))
    return outline(im)
def chunk(d, x, y):
    d.polygon([(x, y + 3), (x + 3, y), (x + 8, y + 1), (x + 9, y + 5), (x + 5, y + 8), (x + 1, y + 7)], fill=rgb("#7A3A1A"))
    d.line([(x + 1, y + 3), (x + 3, y + 1), (x + 7, y + 1)], fill=rgb("#C88050"))
    d.point([(x + 3, y + 6), (x + 7, y + 4)], fill=rgb("#FF5A1E"))
    d.point([(x + 4, y + 4), (x + 5, y + 4), (x + 6, y + 6)], fill=rgb("#D06A30"))
def icon_gather():
    im, d = ic(); chunk(d, 11, 13)
    d.line([(4, 19), (13, 6)], fill=rgb("#A8743A"), width=2)
    d.polygon([(8, 4), (12, 3), (17, 6), (19, 10), (15, 7), (11, 6)], fill=rgb("#D06A30")); d.line([(9, 4), (12, 3)], fill=rgb("#F0C870"))
    return outline(im)
def icon_return():
    im, d = ic(); chunk(d, 3, 3)
    d.polygon([(10, 13), (17, 13), (17, 10), (21, 16), (17, 21), (17, 18), (10, 18)], fill=rgb("#FFB020"))
    d.line([(10, 13), (17, 13)], fill=rgb("#F0C870")); return outline(im)
def icon_from_sprite(sprite, box):
    im = blank(24, 24); crop = sprite.crop(box); im.alpha_composite(crop, ((24 - crop.width) // 2, (24 - crop.height) // 2)); return im
def icon_rally():
    im, d = ic()
    d.rectangle([6, 3, 7, 21], fill=rgb("#9CC0E0")); d.line([(7, 3), (7, 21)], fill=rgb("#3E5C8A"))
    d.polygon([(8, 4), (19, 7), (8, 12)], fill=rgb("#40F0E0")); d.line([(8, 10), (16, 8)], fill=rgb("#10A0B0"))
    d.rectangle([3, 20, 11, 21], fill=rgb("#26345A")); return outline(im)
def icon_cancel():
    im, d = ic()
    d.line([(5, 5), (18, 18)], fill=rgb("#FF3A3A"), width=4); d.line([(18, 5), (5, 18)], fill=rgb("#FF3A3A"), width=4)
    d.line([(5, 5), (11, 11)], fill=rgb("#FFA850")); return outline(im)

def icons():
    R = rigger.build()["idle"][0][0]; C = carbine.build()["idle"][0][0]
    return {"move": icon_move(), "stop": icon_stop(), "hold": icon_hold(), "attack": icon_attack(), "patrol": icon_patrol(),
            "gather": icon_gather(), "return": icon_return(),
            "rigger": icon_from_sprite(R, (0, 7, 24, 31)), "carbine": icon_from_sprite(C, (4, 12, 28, 36)),
            "rally": icon_rally(), "cancel": icon_cancel()}
ICON_ORDER = ["move", "stop", "hold", "attack", "patrol", "gather", "return", "rigger", "carbine", "rally", "cancel"]

# ---------- resource icons 12x12
def res_sinter():
    im = blank(12, 12); d = ImageDraw.Draw(im); chunk(d, 1, 2); return outline(im)
def res_supply():
    im = blank(12, 12); d = ImageDraw.Draw(im)
    d.rectangle([1, 3, 10, 10], fill=rgb("#6688B8")); d.rectangle([1, 3, 10, 4], fill=rgb("#9CC0E0"))
    d.rectangle([1, 6, 10, 6], fill=rgb("#D8A238")); d.rectangle([5, 3, 6, 10], fill=rgb("#3E5C8A")); return outline(im)

# ---------- cursors 16x16 (hotspots in manifest)
def cur_default():
    m = ["K...........", "KK..........", "KTK.........", "KTTK........", "KTTTK.......", "KTTTTK......", "KTTTTTK.....", "KTTTTTTK....",
         "KTTTTTTTK...", "KTTTTKKKKK..", "KTTKTK......", "KTK.KTK.....", "KK..KTK.....", "K....KTK....", ".....KK....."]
    im = blank(16, 16); place(im, m, {'K': "#141A2E", 'T': "#E6DCC4"}, 0, 0)
    for (x, y) in ((1, 2), (1, 3), (1, 4)): P(im, x, y, "#FFFFF4")
    return im
def cur_cross(col, dark):
    im = blank(16, 16)
    for t in range(16):
        if t < 5 or t > 10:
            P(im, t, 7, col); P(im, 7, t, col)
    for (x, y) in ((7, 7),): P(im, x, y, col)
    for (a, b) in ((2, 2), (12, 2), (2, 12), (12, 12)):
        for k in range(3):
            P(im, a + (k if a < 7 else 2 - k), b, col if (a, b) else dark); P(im, a if a < 7 else a + 2, b + (k if b < 7 else -k + 2), col)
    return outline(im)
def cur_gather():
    im = blank(16, 16); d = ImageDraw.Draw(im)
    d.line([(2, 13), (10, 5)], fill=rgb("#A8743A"), width=2)
    d.polygon([(6, 3), (9, 2), (13, 5), (14, 9), (11, 6), (8, 5)], fill=rgb("#D06A30")); d.point([(9, 2), (10, 2)], fill=rgb("#F0C870"))
    return outline(im)

# ---------- minimap chips (drawn by the minimap at map scale; palette_b equivalents of §13 values)
def minimap_chips():
    out = []
    s = blank(4, 4); [P(s, x, y, "#7A3A1A") for x in range(4) for y in range(4)]; [P(s, x, 0, "#C88050") for x in range(4)]; P(s, 1, 1, "#D06A30"); P(s, 2, 2, "#FF5A1E"); out.append(s)
    st = blank(5, 5); [P(st, x, y, "#FFF08C") for x in range(5) for y in range(5)]
    [P(st, x, y, "#40F0E0") for x in range(1, 4) for y in range(1, 4)]; P(st, 2, 2, "#FFFFF4"); out.append(st)
    u = blank(1, 1); P(u, 0, 0, "#40F0E0"); out.append(u)
    b = blank(3, 3); [P(b, x, y, "#40F0E0") for x in range(3) for y in range(3)]; out.append(b)
    e = blank(1, 1); P(e, 0, 0, "#FF3A3A"); out.append(e)
    return out
