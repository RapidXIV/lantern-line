"""Phase 1 FX. All opaque palette_b pixels (no alpha ramps); the engine supplies motion/fade."""
import math, random
from common import *

def px_(im, x, y, h):
    if 0 <= x < im.width and 0 <= y < im.height: im.putpixel((x, y), rgb(h) + (255,))

def line(im, x0, y0, x1, y1, h):
    n = max(abs(round(x1) - round(x0)), abs(round(y1) - round(y0)), 1)
    for k in range(n + 1): px_(im, round(x0 + (x1 - x0) * k / n), round(y0 + (y1 - y0) * k / n), h)

def ellipse(im, cx, cy, a, b, h, thick=1):
    for y in range(im.height):
        for x in range(im.width):
            e = ((x + .5 - cx) / a) ** 2 + ((y + .5 - cy) / b) ** 2
            ei = ((x + .5 - cx) / max(a - thick, .5)) ** 2 + ((y + .5 - cy) / max(b - thick * 0.6, .5)) ** 2
            if e <= 1 and ei > 1: px_(im, x, y, h)

# Carbine muzzle bloom, 3 frames 12x12 pivot 6,6 (in-sprite flash already in carbine_attack; this is the
# optional additive-free overlay for hits at range)
def muzzle():
    F = [["....X....", "...XWX...", "..XWWWX..", "XXWWWWWXX", "..XWWWX..", "...XWX...", "....X...."],
         ["X...Y...X", ".X.XXX.X.", "..XXWXX..", "YXXWWWXXY", "..XXWXX..", ".X.XXX.X.", "X...Y...X"],
         [".........", "....Y....", "...Y.Y...", "..Y...Y..", "...Y.Y...", "....Y....", "........."]]
    K = {'W': "#FFFFF4", 'X': "#FFA850", 'Y': "#FF5A1E"}
    out = []
    for f in F:
        im = blank(12, 12); place(im, f, K, 1, 2); out.append(im)
    return out

# Tracer: 16 screen directions (row i = angle i*22.5deg clockwise from east), 24x24 pivot 12,12 = head.
def tracer():
    rows = []
    for i in range(16):
        a = math.radians(i * 22.5)
        ux, uy = math.cos(a), math.sin(a)
        im = blank(24, 24)
        for k, h in ((10, "#FFA850"), (8, "#FFA850"), (6, "#FFF08C"), (4, "#FFF08C"), (2, "#FFFFF4"), (0, "#FFFFF4")):
            pass
        line(im, 12 - ux * 10, 12 - uy * 10, 12 - ux * 6, 12 - uy * 6, "#FFA850")
        line(im, 12 - ux * 5, 12 - uy * 5, 12 - ux * 2, 12 - uy * 2, "#FFF08C")
        line(im, 12 - ux * 1, 12 - uy * 1, 12, 12, "#FFFFF4")
        rows.append([im])
    return rows

# Impact spark (Carbine round hits a bug), 4 frames 16x16 pivot 8,8
def impact():
    F = [["................", "......X.........", ".......X..X.....", ".....XWWX.......", "....XWWWWX......", ".....XWWX.X.....", "......X.........", "................"],
         ["....Y.....Y.....", ".....Y...Y......", "......XXX.......", "...Y.XWWX.Y.....", "....XWWWWX......", "......XXX.......", ".....Y...Y......", "....Y.....Y....."],
         ["...Y.......Y....", "................", ".....Y...Y......", "................", "..Y...ZZ...Y....", "................", ".....Y...Y......", "...Y.......Y...."],
         ["................", "..Y.........Y...", "................", "................", ".......Z........", "................", "................", "..Y.........Y..."]]
    K = {'W': "#FFFFF4", 'X': "#FFA850", 'Y': "#FF5A1E", 'Z': "#B03A5C"}
    out = []
    for f in F:
        im = blank(16, 16); place(im, f, K, 0, 4); out.append(im)
    return out

# Burr claw slash, 3 frames 16x16 pivot 8,8: bone-white arc with a red nick
def claw():
    """three parallel rake marks swiped down-right"""
    F = [["..T..T..T.......", "...T..T..T......", "................", "................", "................", "................"],
         ["..T..T..T.......", "...T..T..T......", "....T..T..T.....", ".....T..T..T....", "......H..H..H...", "................"],
         ["................", "................", "....x..x..x.....", ".....x..x..x....", "......H..H..H...", ".......x..x..x.."]]
    out = []
    for f in F:
        im = blank(16, 16); place(im, f, BUG, 0, 4); out.append(im)
    return out

# Ground stains (death leftovers, engine fades over 10 s): 24x16 pivot 12,8
def stain_burr():
    im = blank(24, 16)
    m = ["........w..........", "...w.wwwww.w..w....", "..wwwxxwwwwww......", ".wwxxwwwxwwwwww.w..", "..wwwwwwwwwxww.....",
         "w..wwwwwwwww...w...", "....w..ww..w.......", "..........w........"]
    place(im, m, BUG, 2, 4); return im
def stain_charter():
    im = blank(24, 16)
    m = [".......c.........", "....c.cccc..c....", "..ccckkKkcc.c....", ".cckKSkkKkkcc....", "..ccckkkKSkc..r..",
         "...c.ccc.cc......", "......c...c......"]
    place(im, m, {'c': "#2E2A3A", 'k': "#26345A", 'K': "#141A2E", 'S': "#3E5C8A", 'r': "#D8A238"}, 3, 4); return im

# Charter death puff (overlay on unit death frame 0-2): 4 frames 16x16 pivot 8,12
def charter_puff():
    out = []
    for fr in range(4):
        im = blank(16, 16); rnd = random.Random(fr)
        r = 2 + fr
        for y in range(16):
            for x in range(16):
                d = math.hypot(x + .5 - 8, (y + .5 - (11 - fr)) * 1.2)
                if d <= r and (fr < 2 or (x + y) % 2 == 0 or d < r - 1.5):
                    px_(im, x, y, "#FFA850" if fr == 0 and d < 1.5 else "#4A4E6A" if x + y < 8 + 11 - fr - 1 else "#2E2A3A")
        if fr < 2:
            for _ in range(4): px_(im, rnd.randint(2, 13), rnd.randint(4, 13), "#FF5A1E")
        out.append(im)
    return out

# Move-command marker: cyan ring shrinking over ~300 ms, 4 frames 32x16 pivot 16,8
def move_marker():
    out = []
    for fr, (a, b) in enumerate(((14, 7), (11, 5.5), (8, 4), (5, 2.5))):
        im = blank(32, 16)
        ellipse(im, 16, 8, a + .5, b + .5, "#10A0B0", 2 if fr < 3 else 1)
        ellipse(im, 16, 8, a + .5, b + .5, "#40F0E0", 1)
        if fr == 3: px_(im, 16, 8, "#D0FFF8")
        out.append(im)
    return out

# Rally flag (Stake rally point), 2 frames 16x24 pivot 3,22
def rally_flag():
    out = []
    for fr in range(2):
        im = blank(16, 24)
        for y in range(4, 23): px_(im, 3, y, "#C4D8EC" if y < 10 else "#9CC0E0"); px_(im, 4, y, "#3E5C8A")
        px_(im, 3, 3, "#FFFFF4"); px_(im, 4, 3, "#FFF08C")
        flag = ["2333333.", "23333333", "2333333.", "1222222.", "1222....", "11......"] if fr == 0 else \
               ["23333...", "233333333"[:8], "2333333.", "122222..", "12222...", "11......"]
        place(im, flag, CH, 5, 4)
        for x, y in ((2, 23), (3, 23), (4, 23), (5, 23)): px_(im, x, y, "#141A2E")
        out.append(im)
    return out

def build():
    return {
        "fx_carbine_muzzle": ({"play": [muzzle()]}, (12, 12), (6, 6), {"play": (3, 24, False)}),
        "fx_tracer": ({"dir16": tracer()}, (24, 24), (12, 12), {"dir16": (1, 0, False)}),
        "fx_impact": ({"play": [impact()]}, (16, 16), (8, 8), {"play": (4, 20, False)}),
        "fx_burr_claw": ({"play": [claw()]}, (16, 16), (8, 8), {"play": (3, 14, False)}),
        "fx_stain_burr": ({"still": [[stain_burr()]]}, (24, 16), (12, 8), {"still": (1, 0, False)}),
        "fx_stain_charter": ({"still": [[stain_charter()]]}, (24, 16), (12, 8), {"still": (1, 0, False)}),
        "fx_charter_death_puff": ({"play": [charter_puff()]}, (16, 16), (8, 12), {"play": (4, 12, False)}),
        "fx_move_marker": ({"play": [move_marker()]}, (32, 16), (16, 8), {"play": (4, 13, False)}),
        "fx_rally_flag": ({"idle": [rally_flag()]}, (16, 24), (3, 22), {"idle": (2, 3, True)}),
    }
