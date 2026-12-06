"""Stake (HQ): Option B cell 208x232, pivot 104,168 (footprint centre), footprint 4x4, radius 2.0.
Landing disk (octagon plate) + command block + tapered claim-mast spire with the master surveyor-beacon:
tallest player shape. Built from lit prisms (same rules as Sconce B): lit top-left, team trim on the lip,
1 px #141A2E outline, brass rivets. Anims: idle 2@2 (beacon pulse), death 6@8. Plus apron decal 256x128."""
import random
from common import *

CELL, PIVOT = (208, 232), (104, 168)
W_, H_ = CELL
CX = 104

class Cv:
    def __init__(s, w=W_, h=H_): s.im = blank(w, h); s.px = s.im.load(); s.w, s.h = w, h
    def p(s, x, y, hx):
        if 0 <= x < s.w and 0 <= y < s.h: s.px[x, y] = rgb(hx) + (255,)
    def get(s, x, y): return s.px[x, y] if 0 <= x < s.w and 0 <= y < s.h else (0,0,0,0)

def octo(cx, cy, hw, hh, flat):
    pts = set()
    for y in range(int(cy-hh)-1, int(cy+hh)+2):
        for x in range(int(cx-hw)-1, int(cx+hw)+2):
            dx, dy = abs(x+0.5-cx), abs(y+0.5-cy)
            if dy <= hh and (dx <= flat or (dx-flat) <= (hh-dy)*2): pts.add((x, y))
    return pts

def outline(c, pts):
    for (x, y) in list(pts):
        for nx, ny in ((x+1,y),(x-1,y),(x,y+1),(x,y-1)):
            if (nx, ny) not in pts and c.get(nx, ny)[3] == 0: c.p(nx, ny, "#141A2E")

def plate(c, cx, cy, hw, hh, flat, H, top="#6688B8", lit="#9CC0E0", sideL="#3E5C8A", sideR="#26345A", trim=True, inset=None, seams=0):
    top_ = octo(cx, cy, hw, hh, flat)
    side = {(x, y+d) for (x, y) in top_ for d in range(1, H+1)} - top_
    for (x, y) in side:
        c.p(x, y, sideL if x < cx - flat*0.35 else sideR)
    for (x, y) in side:                                   # panel seams on the wall every 12 px
        if (x - cx) % 12 == 0 and (x, y-1) in side: c.p(x, y, "#141A2E" if x >= cx else "#26345A")
    for (x, y) in top_:
        c.p(x, y, lit if ((x-1, y) not in top_ or (x, y-1) not in top_) else top)
    if trim:
        for (x, y) in side:
            if (x, y-1) in top_: c.p(x, y, "#40F0E0" if x < cx-8 else "#10A0B0" if x < cx+flat else "#08506A")
            elif (x, y-2) in top_: c.p(x, y, "#10A0B0" if x < cx-8 else "#08506A" if x < cx+flat else "#26345A")
    if seams:
        for (x, y) in top_:
            if all(q in top_ for q in ((x-1, y), (x, y-1), (x+1, y), (x, y+1))):
                u, v = (x - cx) + 2 * (y - cy), (x - cx) - 2 * (y - cy)
                if u % (2 * seams) in (0, 1) or v % (2 * seams) in (0, 1): c.p(x, y, "#3E5C8A" if x > cx - hw*0.5 else top)
    if inset:
        ihw, ihh, ifl = inset
        inn = octo(cx, cy, ihw, ihh, ifl)
        for (x, y) in inn:
            if (x-1, y) not in inn or (x, y-1) not in inn: c.p(x, y, "#3E5C8A")
            elif (x+1, y) not in inn or (x, y+1) not in inn: c.p(x, y, lit)
    allp = top_ | side
    outline(c, allp)
    for (x, y) in list(allp):                              # 2 px contact shadow under the SE half
        if x >= cx and (x, y+1) not in allp: c.p(x, y+2, "#141A2E")
    return top_, side

def tower(c, cx, ybot, ytop, wb, wt, tilt=0.0):
    """iso square column: lit left face, shadow right face, diamond cap. tilt shifts x with height."""
    pts = set()
    for y in range(ytop, ybot+1):
        t = (ybot - y) / max(1, ybot - ytop)
        w = round(wb + (wt - wb) * t); ox = round(tilt * (ybot - y))
        for x in range(cx - w + ox, cx + w + ox + 1):
            xx = x - ox
            if xx < cx - w + 1: h = "#9CC0E0"
            elif xx < cx: h = "#6688B8"
            elif xx == cx: h = "#3E5C8A"
            elif xx < cx + w: h = "#26345A"
            else: h = "#141A2E"
            c.p(x, y, h); pts.add((x, y))
        if (ybot - y) % 22 in (10, 11):                    # brass collar bands
            for x in range(cx - w + ox, cx + w + ox + 1):
                c.p(x, y, "#F0C870" if x - ox < cx - w + 3 else "#D8A238" if x - ox <= cx else "#A8743A")
                pts.add((x, y))
        if (ybot - y) % 22 not in (9, 10, 11, 12) and w >= 6:   # team slot on the lit face
            c.p(cx - w//2 - 1 + ox, y, "#40F0E0" if (ybot-y) % 4 else "#10A0B0")
    w = wt; ox = round(tilt * (ybot - ytop))
    cap = set()
    for dy in range(-3, 1):
        for x in range(cx - w + ox + abs(dy)*1, cx + w + ox - abs(dy)*1 + 1):
            c.p(x, ytop + dy, "#C4D8EC" if x < cx + ox else "#9CC0E0"); cap.add((x, ytop+dy))
    outline(c, pts | cap)
    return pts

BEACON = [
"........KKKKKKKKK........",
".......K234444432K.......",
"......K23WWWWWWW32K......",
".....K3WWWWWWWWWWW3K.....",
".....K3WWWWWWWWWWW3K.....",
".....K3WWWWWWWWWWW3K.....",
".....K3WWWWWWWWWWW3K.....",
".....K23WWWWWWWWW32K.....",
"......K23WWWWWWW32K......",
".......K123333321K.......",
"......KKLSSSSSSSkKK......",
".....KRBBBBBBBBBBBBK.....",
"......KLMSSSSSSSkkK......",
]
BEACON_OFF = [r.replace('W', 'k').replace('4', '1').replace('3', '1').replace('2', '1') for r in BEACON]

def halo(c, cx, cy, phase):
    import math
    for r, n, on in ((17, 20, 0), (22, 24, 1), (27, 16, 0)):
        for i in range(n):
            a = 2 * math.pi * (i + 0.5 * phase) / n
            x, y = round(cx + math.cos(a) * r), round(cy + math.sin(a) * r * 0.8)
            if (i + phase + on) % 2 == 0 and c.get(x, y)[3] == 0: c.p(x, y, "#FFF08C")
    for dx in range(-30, 31, 3):
        if c.get(cx+dx, cy)[3] == 0 and abs(dx) > 13 and (dx//3 + phase) % 2 == 0: c.p(cx+dx, cy, "#FFF08C")
    return
    pts = [(-14,-2),(14,-2),(-11,-10),(11,-10),(0,-15),(-15,6),(15,6),(-8,13),(8,13),(-18,0),(18,0),(0,-19)]
    for i, (dx, dy) in enumerate(pts):
        if (i + phase) % 2 == 0 or i < 4:
            c.p(cx+dx, cy+dy, "#FFF08C")
    if phase:
        for dx, dy in ((-20,-6),(20,-6),(0,-23),(-6,-20),(6,-20)): c.p(cx+dx, cy+dy, "#FFF08C")

def lamp(c, x, y, on=True):
    for dy in range(0, 7): c.p(x, y+dy, "#3E5C8A" if dy % 3 else "#26345A"); c.p(x+1, y+dy, "#26345A")
    c.p(x-1, y+3, "#141A2E"); c.p(x+2, y+3, "#141A2E")
    c.p(x, y-1, "#FFFFF4" if on else "#26345A"); c.p(x+1, y-1, "#FFF08C" if on else "#141A2E")
    if on: c.p(x, y-2, "#FFF08C")

def base(c, spire=1.0, tilt=0.0, beacon=True, phase=0, lamps=True):
    # landing disk: 4x4 footprint (diamond 256x128); disk 196x88, 10 px thick, cy = pivot
    plate(c, CX, 168, 98, 44, 52, 10, inset=(84, 37, 44), seams=14)
    # landing chevrons + brass rivets on the disk rim
    for x in range(CX-60, CX+61, 6):
        for q in range(3): c.p(x+q, 168+31, "#D8A238")
    for x in range(CX-60, CX+61, 6):
        for q in range(3): c.p(x+q, 168-31, "#A8743A")
    for bx, by in ((CX-92,168),(CX+92,168),(CX-50,129),(CX+50,129),(CX-50,207),(CX+50,207)):
        c.p(bx, by, "#D8A238"); c.p(bx+1, by, "#F0C870")
    if lamps:
        for lx, ly in ((CX-78,152),(CX+76,152),(CX-40,180),(CX+38,180)):
            lamp(c, lx, ly, beacon)
    # command block (garrison)
    plate(c, CX, 152, 58, 24, 30, 20, top="#6688B8", inset=(46, 18, 24), seams=10)
    # hangar door on the lit (SW) face + window slots on the shadow face
    for y in range(178, 192):
        for x in range(CX-40, CX-14):
            if y - 178 < (x - (CX-40)) * 0 + 14:
                c.p(x, y, "#141A2E" if y == 178 or x in (CX-40, CX-15) else ("#26345A" if (y % 3) else "#3E5C8A"))
    for x in range(CX-38, CX-16, 2): c.p(x, 191, "#FFB020" if (x//2) % 2 else "#141A2E")
    for wx in range(CX+12, CX+52, 9):
        for y in range(181, 186): c.p(wx, y, "#40F0E0" if beacon else "#141A2E"); c.p(wx+1, y, "#10A0B0" if beacon else "#141A2E")
    # pipes + dish on the block roof
    for x in range(CX-44, CX-24): c.p(x, 146, "#D06A30"); c.p(x, 147, "#7A3A1A" if False else "#A8743A")
    for x in range(CX+26, CX+44): c.p(x, 142, "#D06A30"); c.p(x, 143, "#A8743A")
    for y in range(112, 140):
        c.p(CX-34, y, "#C4D8EC" if y < 126 else "#9CC0E0"); c.p(CX-33, y, "#3E5C8A")
    c.p(CX-34, 111, "#FF3A3A"); c.p(CX-33, 111, "#FF3A3A") if False else None
    for y in (118, 124): c.p(CX-35, y, "#141A2E"); c.p(CX-32, y, "#141A2E")
    dish = ["..KKKK..", ".KRLLMK.", "KRLLMMSK", "KLMMSSkK", ".KKSkKK.", "...KK..."]
    place(c.im, dish, CH, CX+30, 134)
    # spire
    top = int(150 - spire * 112)
    if spire > 0:
        # buttress fins
        for i in range(34):
            y = 150 - i
            hw = max(0, (34 - i) // 2)
            for s_ in (-1, 1):
                for x in range(1, hw + 1):
                    c.p(CX + s_ * (13 + x), y, ("#9CC0E0" if x == hw else "#6688B8") if s_ < 0 else ("#141A2E" if x == hw else "#26345A"))
        tower(c, CX, 150, top, 13, 6, tilt)
        if spire >= 1.0:
            bx = CX - 12 + round(tilt * (150 - top))
            place(c.im, BEACON if beacon else BEACON_OFF, CH, bx, top - 13)
            if beacon: halo(c, CX + round(tilt*(150-top)), top - 8, phase)

FLAME = [["..Y..", ".YXY.", "YXbXY", ".YXY."],
         [".Y...", ".YY..", "YXXY.", "YXbXY", ".YXY."],
         ["...Y.", "..YY.", ".YXY.", "YXbXY", "YXXXY", ".YYY."]]
FK = {'Y': "#FF5A1E", 'X': "#FFA850", 'b': "#FFF08C"}

def fire(c, pts, rnd, n, big=False):
    for _ in range(n):
        x, y = rnd.choice(pts)
        f = FLAME[rnd.randint(0, 2 if big else 1)]
        place(c.im, f, FK, x - 2, y - len(f) + 1)

def puff(c, x, y, r):
    for dy in range(-r, r + 1):
        for dx in range(-r, r + 1):
            d = (dx*dx + dy*dy) ** .5
            if d > r: continue
            h = "#4A4E6A" if (dx + dy) < -r * 0.5 else "#2E2A3A"
            c.p(x + dx, y + dy, h)

def smoke(c, rnd, n, y0, y1, cols=None):
    """n = number of rising columns; each is a chain of overlapping puffs drifting right (wind)"""
    cols = cols or [CX - 30, CX, CX + 25, CX - 10]
    for i in range(n):
        x0 = cols[i % len(cols)] + rnd.randint(-6, 6)
        k = 16
        for j in range(k):
            t = j / (k - 1)
            puff(c, round(x0 + t * 16 + rnd.randint(-1, 1)), round(y1 - t * (y1 - y0)), 3 + round(t * 6))
        # dark outline pass is skipped: smoke stays soft against both sand and steel

def rubble(c, rnd, n, cx, cy, rx, ry):
    chunks = []
    for _ in range(n * 3):
        x = cx + rnd.randint(-rx, rx); y = cy + rnd.randint(-ry, ry)
        e = ((x-cx)/rx)**2 + ((y-cy)/ry)**2
        if e > 1: continue
        chunks.append((y - round((1 - e) * ry * 0.9), x, rnd.randint(3, 7)))
        if len(chunks) >= n: break
    mound = [(x, y) for y in range(cy - ry, cy + ry + 1) for x in range(cx - rx, cx + rx + 1)
             if ((x-cx)/rx)**2 + ((y-cy)/(ry*0.75))**2 <= 1]
    ms = set(mound)
    for (x, y) in mound:
        c.p(x, y, "#141A2E" if (x, y+1) not in ms or (x+1, y) not in ms else "#6688B8" if (x-1, y) not in ms or (x, y-1) not in ms else "#26345A")
    for (y, x, sz) in sorted(chunks):                        # back-to-front: mound builds up in the middle
        hh = max(2, sz * 2 // 3)
        for dy in range(hh + 1):
            for dx in range(sz + 1):
                if dy == 0 or dx == sz or dy == hh: h = "#141A2E" if dy == hh or dx == sz else "#9CC0E0"
                elif dy == 1 and dx < sz - 1: h = "#9CC0E0" if dx < sz // 2 else "#6688B8"
                else: h = "#3E5C8A" if dx < sz // 2 else "#26345A"
                c.p(x + dx, y + dy, h)
        if rnd.random() < 0.15: c.p(x + 1, y + 1, "#D8A238")
        if rnd.random() < 0.1: c.p(x + 2, y + 1, "#10A0B0")

def idle():
    out = []
    for ph in (0, 1):
        c = Cv(); base(c, phase=ph); out.append(c.im)
    return out

def death():
    out = []; rnd = random.Random(7)
    # f0: hit - fires break out, beacon flickers
    c = Cv(); base(c, phase=1)
    allp = [(x, y) for x in range(W_) for y in range(40, 200) if c.get(x, y)[3]]
    fire(c, allp, rnd, 8); out.append(c.im)
    # f1: beacon out, lamps dead, spire cracks (slight tilt)
    c = Cv(); base(c, beacon=False, tilt=0.04); allp = [(x, y) for x in range(W_) for y in range(40, 200) if c.get(x, y)[3]]
    fire(c, allp, rnd, 12, True); smoke(c, rnd, 2, 40, 120); out.append(c.im)
    # f2: spire leaning hard
    c = Cv(); base(c, beacon=False, tilt=0.22, spire=0.85); allp = [(x, y) for x in range(W_) for y in range(60, 200) if c.get(x, y)[3]]
    fire(c, allp, rnd, 14, True); smoke(c, rnd, 3, 20, 120); out.append(c.im)
    # f3: spire snapped - stump + debris on the roof
    c = Cv(); base(c, beacon=False, spire=0.35, lamps=False); rubble(c, rnd, 30, CX+30, 140, 40, 14)
    allp = [(x, y) for x in range(W_) for y in range(100, 200) if c.get(x, y)[3]]
    fire(c, allp, rnd, 16, True); smoke(c, rnd, 4, 30, 130); out.append(c.im)
    # f4: block caves in
    c = Cv(); plate(c, CX, 168, 98, 44, 52, 10, inset=(84, 37, 44)); plate(c, CX, 160, 58, 24, 30, 8, top="#3E5C8A", lit="#6688B8", trim=False)
    rubble(c, rnd, 60, CX, 156, 50, 20); allp = [(x, y) for x in range(W_) for y in range(110, 200) if c.get(x, y)[3]]
    fire(c, allp, rnd, 14, True); smoke(c, rnd, 4, 50, 150); out.append(c.im)
    # f5: wreck - scorched disk + rubble heap, embers
    c = Cv(); plate(c, CX, 168, 98, 44, 52, 10, top="#3E5C8A", lit="#6688B8", trim=False, inset=(84, 37, 44))
    rubble(c, rnd, 70, CX, 160, 54, 22)
    allp = [(x, y) for x in range(W_) for y in range(130, 200) if c.get(x, y)[3]]
    for _ in range(14):
        x, y = rnd.choice(allp); c.p(x, y, "#FF5A1E"); c.p(x, y - 1, "#FFA850")
    smoke(c, rnd, 2, 90, 150)
    out.append(c.im)
    return out

def apron():
    """256x128 ground decal under the Stake (pivot 128,64): stamped plating, crack grid, team-trim edge."""
    c = Cv(256, 128)
    inside = lambda x, y: abs(x + 0.5 - 128) / 128 + abs(y + 0.5 - 64) / 64 <= 1
    for y in range(128):
        for x in range(256):
            if not inside(x, y): continue
            edge = abs(x + 0.5 - 128) / 128 + abs(y + 0.5 - 64) / 64
            if edge > 0.97: h = "#10A0B0"
            elif edge > 0.94: h = "#08506A"
            else:
                u, v = (x/64 + y/32), (y/32 - x/64)          # iso grid coords (tile units)
                h = "#7A6440"
                if abs(u*2 - round(u*2)) < 0.035 or abs(v*2 - round(v*2)) < 0.035: h = "#2E2A3A"
                elif ((x // 2) + (y // 2)) % 2 == 0 and (x + y) % 2 == 0 and edge > 0.8: h = "#A08A5A"
            c.p(x, y, h)
    for (x, y) in ((128, 6), (250, 64), (128, 122), (6, 64)):
        for dx in range(-4, 5):
            c.p(x + dx, y, "#D8A238")
    return c.im

def build():
    d = idle(); dd = death()
    return {"idle": [d], "death": [dd]}

FPS = {"idle": (2, 2, True), "death": (6, 8, False)}
