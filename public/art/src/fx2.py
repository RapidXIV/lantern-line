"""Phase 2 FX (world space), palette_b opaque pixels only; engine supplies motion/fade.
Conventions: 'dir16' rows = screen angle i*22.5 deg clockwise from east (+x right, +y down), like fx_tracer."""
import math, random
from PIL import Image, ImageDraw
from common import *
from fx import px_, line, ellipse
from palette_b_enemy_v2 import FAMILY
QUILL_X = FAMILY["bug_quill"]["ramp"]["x"]   # D76: type-coloured Quill FX (mid)
SCUTE_W = FAMILY["bug_scute"]["ramp"]["w"]
SCUTE_X = FAMILY["bug_scute"]["ramp"]["x"]

LAMP, HALO, HOT, FLASH, EMBER, RED = "#FFFFF4", "#FFF08C", "#FFB020", "#FFA850", "#FF5A1E", "#FF3A3A"
SMK, SMK2, CR = "#4A4E6A", "#2E2A3A", "#141A2E"
BAYER = [[0, 2], [3, 1]]

def dirs16(fn, cell):
    return [[fn(i * 22.5, k) for k in range(fn.frames)] for i in range(16)]

# ---------- Hail: hitscan double-tracer (shorter, hotter than Carbine), 16 dirs x 2 frames, 24x24 pivot 12,12 = head
def hail_tracer(a, k):
    im = blank(24, 24); ux, uy = math.cos(math.radians(a)), math.sin(math.radians(a)); nx, ny = -uy, ux
    off = 1.5 if k == 0 else -1.5
    for o, L in ((off, 9), (-off, 6)):
        x0, y0 = 12 + nx * o, 12 + ny * o
        line(im, x0 - ux * L, y0 - uy * L, x0 - ux * 4, y0 - uy * 4, HOT)
        line(im, x0 - ux * 3, y0 - uy * 3, x0, y0, LAMP)
    return im
hail_tracer.frames = 2

# ---------- Lens beam: tileable segment, 16 dirs x 3 width stages (2/3/4 px), loop 4. Segment length 16 px along
# the direction; engine steps by 'step_px' per row and clips the last segment.  rows = dir*3 + stage.
def lens_seg(a, stage, k):
    im = blank(24, 24); ux, uy = math.cos(math.radians(a)), math.sin(math.radians(a)); nx, ny = -uy, ux
    w = [2, 3, 4][stage]
    core = LAMP if stage == 2 else HALO
    for t in range(-8, 9):
        for j in range(w):
            o = j - (w - 1) / 2
            col = core if abs(o) < 0.6 or (w == 2 and j == 0) else HALO
            if stage < 2 and abs(o) >= 0.6: col = HOT if (t + k) % 4 == 0 else HALO
            if stage == 2 and abs(o) > 1.2: col = HALO if (t + k * 2) % 4 else HOT
            px_(im, round(12 + ux * t + nx * o), round(12 + uy * t + ny * o), col)
        if (t + k * 3) % 8 == 0:   # crawling sparks along the beam
            px_(im, round(12 + ux * t + nx * (w / 2 + 1)), round(12 + uy * t + ny * (w / 2 + 1)), HOT)
    return im
def lens_beam():
    rows = []
    for i in range(16):
        for s in range(3): rows.append([lens_seg(i * 22.5, s, k) for k in range(4)])
    steps = [[round(16 * math.cos(math.radians(i * 22.5))), round(16 * math.sin(math.radians(i * 22.5)))] for i in range(16)]
    return rows, steps
def lens_hit():
    out = []
    for k in range(4):
        im = blank(16, 16); r = [2, 4, 5, 3][k]
        for y in range(16):
            for x in range(16):
                d = math.hypot(x + .5 - 8, (y + .5 - 8) * 1.3)
                if d < r: px_(im, x, y, LAMP if d < r * 0.4 else HALO if d < r * 0.75 else HOT)
        rnd = random.Random(k)
        for _ in range(3 + k): px_(im, rnd.randint(1, 14), rnd.randint(2, 13), EMBER if k > 1 else HOT)
        out.append(im)
    return out

# ---------- Pitch: lobbed glob (4 frame tumble, 8x8), impact splash 4, ground-fire pool loop 4 at r 1.25 (113x57) with 2 px lip
def pitch_glob():
    F = [[".hh.", "hfFh", "hFFh", ".he."], [".hh.", "hFfh", "hFFe", ".hh."], [".hh.", "hFFh", "efFh", ".hh."], [".eh.", "hFFh", "hfFh", ".hh."]]
    K = {'h': HOT, 'f': LAMP, 'F': FLASH, 'e': EMBER}
    out = []
    for f in F:
        im = blank(8, 8); place(im, f, K, 2, 2); px_(im, 1, 6, EMBER); out.append(im)
    return out
def pitch_splash():
    out = []
    for k in range(4):
        im = blank(32, 24); rnd = random.Random(k + 40)
        r = [4, 8, 11, 12][k]
        ellipse(im, 16, 16, r + .5, r / 2 + .5, EMBER if k > 1 else HOT, 2)
        if k < 3:
            for _ in range(10):
                a = rnd.uniform(math.pi, 2 * math.pi); d = rnd.uniform(2, r)
                px_(im, round(16 + d * math.cos(a)), round(14 + d * math.sin(a) * 0.9), [LAMP, HOT, FLASH][k])
        if k == 0:
            for y in range(13, 19):
                for x in range(12, 21): px_(im, x, y, FLASH if (x + y) % 2 else HOT)
        out.append(im)
    return out
def pitch_pool():
    W, H = 113 + 4, 57 + 4; cx, cy = W / 2, H / 2; a, b = 113 / 2, 57 / 2
    out = []
    for k in range(4):
        im = blank(W, H); rnd = random.Random(7)
        for y in range(H):
            for x in range(W):
                e = math.hypot((x + .5 - cx) / a, (y + .5 - cy) / b)
                wob = 0.04 * math.sin(math.atan2(y - cy, x - cx) * 7 + k * 1.6)
                if e > 1 + wob: continue
                if e > 1 + wob - 0.06: px_(im, x, y, EMBER if (x + k) % 3 else HOT); continue          # 2 px fire lip
                n = math.sin(x * 0.31 + k * 1.7) + math.sin(y * 0.53 - k * 1.1) + math.sin((x + y) * 0.17)
                if n > 1.5: px_(im, x, y, HALO if n > 2.3 else HOT)
                elif n > 0.4: px_(im, x, y, EMBER if BAYER[y % 2][x % 2] < 3 else HOT)
                elif n > -0.6 and BAYER[y % 2][x % 2] < 2: px_(im, x, y, EMBER)
                elif BAYER[y % 2][x % 2] < 2: px_(im, x, y, "#6A1838" if e < 0.7 else "#2E2A3A")   # scorched oil
        # flame tongues (rise 2-5 px), shifting per frame
        for j in range(26):
            t = j / 26 * 2 * math.pi + k * 0.4; x = round(cx + a * 0.85 * math.cos(t)); y = round(cy + b * 0.85 * math.sin(t))
            hgt = 2 + (j * 7 + k * 3) % 4
            for d in range(hgt): px_(im, x, y - d, LAMP if d == hgt - 1 and j % 3 == 0 else HOT if d > 0 else EMBER)
        out.append(im)
    return out
def pitch_jet():
    """jet from the wide nozzle, 8 turret facings (s,se,e,ne,n,nw,w,sw) x 4 frames, 32x24, pivot 16,12 = nozzle mouth"""
    ang = {"s": 112, "se": 45, "e": 0, "ne": -28, "n": -68, "nw": -152, "w": 180, "sw": 135}
    rows = []
    for d in ["s", "se", "e", "ne", "n", "nw", "w", "sw"]:
        a = math.radians(ang[d]); ux, uy = math.cos(a), math.sin(a) * 0.6 + 0.35
        n = math.hypot(ux, uy); ux, uy = ux / n, uy / n
        row = []
        for k in range(4):
            im = blank(32, 24); L = [5, 9, 12, 7][k]
            for t in range(L):
                w = 1 + t // 4
                for o in range(-w, w + 1):
                    col = LAMP if t < 2 and o == 0 else HALO if abs(o) < w * 0.5 else HOT if t < L - 2 else EMBER
                    if k == 3 and (t + o) % 2: continue
                    px_(im, round(16 + ux * t - uy * o), round(12 + uy * t + ux * o), col)
            row.append(im)
        rows.append(row)
    return rows

# ---------- Mortar: shell 3x3 (2 frame spin), boom 6 frames at the 50% radius (r 1.0 -> 91x45) + shock ring,
# incoming-impact ring (1 px flicker) at the max splash r 1.5
def mortar_shell():
    A = blank(8, 8); place(A, [".M.", "MRM", ".K."], CH, 2, 2); px_(A, 3, 1, HOT)
    B = blank(8, 8); place(B, ["MR.", "RMK", ".K."], CH, 2, 2); px_(B, 5, 2, HOT)
    return [A, B]
def mortar_boom():
    W, H = 96, 64; cx, cy = 48, 40; out = []
    for k in range(6):
        im = blank(W, H); rnd = random.Random(k)
        R = [6, 14, 22, 30, 36, 40][k]
        # shock ring on the ground (91x45 at k=5)
        ra = [10, 22, 32, 40, 44, 45.5][k]
        ellipse(im, cx, cy, ra, ra / 2, HALO if k < 2 else LAMP if k < 3 else "#C8B07A", 1 if k > 2 else 2)
        # fireball / dust column
        fr = [6, 11, 14, 13, 12, 10][k]; cyb = cy - [2, 6, 10, 14, 17, 20][k]
        for y in range(H):
            for x in range(W):
                d = math.hypot(x + .5 - cx, (y + .5 - cyb) * 1.15)
                if d < fr + rnd.random() * 1.5:
                    if k < 2: col = LAMP if d < fr * 0.5 else HALO if d < fr * 0.8 else HOT
                    elif k < 4: col = HOT if d < fr * 0.35 else EMBER if d < fr * 0.6 else SMK if x - cx + y - cyb < 0 else SMK2
                    else: col = SMK if (x - cx + y - cyb) < -2 else SMK2
                    if k >= 4 and BAYER[y % 2][x % 2] < (k - 3): continue
                    px_(im, x, y, col)
        if 1 <= k <= 3:
            for _ in range(10):
                a = rnd.uniform(math.pi * 1.05, math.pi * 1.95); d = R * rnd.uniform(0.6, 1)
                px_(im, round(cx + d * math.cos(a)), round(cy + d * math.sin(a) * 0.6), [HOT, EMBER, "#7A6440"][k - 1])
        out.append(im)
    return out
def incoming_ring():
    r = 1.5; a, b = 45.25 * r, 22.63 * r; W, H = int(2 * a) + 4, int(2 * b) + 4
    out = []
    for k in range(2):
        im = blank(W, H)
        if k == 0: ellipse(im, W / 2, H / 2, a, b, RED, 1)
        else:
            ellipse(im, W / 2, H / 2, a, b, "#6A1838", 1)
            ellipse(im, W / 2, H / 2, a * 0.2, b * 0.2, RED, 1)
        out.append(im)
    return out

# ---------- Quill: keratin spike bolt 16 dirs (16x16, pivot 8,8 = tip), impact 2
def quill_spike(a, k):
    im = blank(16, 16); ux, uy = math.cos(math.radians(a)), math.sin(math.radians(a))
    line(im, 8 - ux * 6, 8 - uy * 6, 8 - ux * 2, 8 - uy * 2, "#7A3A1A")
    line(im, 8 - ux * 2, 8 - uy * 2, 8, 8, "#E6DCC4")
    px_(im, round(8 - ux * 4 - uy), round(8 - uy * 4 + ux), QUILL_X); px_(im, round(8 - ux * 6), round(8 - uy * 6), "#2A0C1A")
    return im
quill_spike.frames = 1
def quill_hit():
    F = [["...E...", ".E.W.E.", "..WWW..", "EWWWWWE", "..WWW..", ".E.W.E.", "...E..."], ["E.....E", "...x...", ".x...x.", "...x...", ".x...x.", "...x...", "E.....E"]]
    out = []
    for f in F:
        im = blank(12, 12); place(im, f, {'E': QUILL_X, 'W': "#E6DCC4", 'x': "#7A3A1A"}, 2, 2); out.append(im)
    return out

# ---------- Scute crush (heavy claw slam: 3 deep gouges + dust), 3 frames 24x16 pivot 12,10
def scute_crush():
    out = []
    for k in range(3):
        im = blank(24, 16)
        for j in range(3):
            x0 = 6 + j * 5
            for t in range(7):
                if k == 0 and t > 3: break
                px_(im, x0 + t // 2, 2 + t, "#E6DCC4" if k < 2 else SCUTE_X); px_(im, x0 + t // 2 + 1, 2 + t, SCUTE_W)
        if k >= 1:
            ellipse(im, 12, 12, 9 + k * 1.5, 3 + k * 0.5, "#C8B07A" if k == 1 else "#A08A5A", 1)
        out.append(im)
    return out

# ---------- Gaff hook slash: 3 frames 24x16 pivot 12,10 (steel arc, cyan edge)
def gaff_slash():
    out = []
    for k in range(3):
        im = blank(24, 16); a0, a1 = [(200, 250), (200, 320), (280, 340)][k]
        for ang in range(a0, a1, 4):
            a = math.radians(ang)
            px_(im, round(12 + 9 * math.cos(a)), round(10 + 6 * math.sin(a)), "#C4D8EC")
            px_(im, round(12 + 8 * math.cos(a)), round(10 + 5.3 * math.sin(a)), "#40F0E0" if k < 2 else "#10A0B0")
        if k == 1: px_(im, 20, 6, LAMP); px_(im, 21, 5, HALO)
        out.append(im)
    return out

# ---------- Stake Flare (F): rocket from the beacon, burst, hanging star; 6 frames 48x64 pivot 24,60
def flare():
    out = []
    for k in range(6):
        im = blank(48, 64); rnd = random.Random(k + 3)
        if k < 2:
            y = 56 - k * 22
            line(im, 24, y, 24, y + 8, HOT); px_(im, 24, y - 1, LAMP); px_(im, 23, y + 9, SMK); px_(im, 25, y + 11, SMK)
        else:
            cy = 14; r = [6, 10, 12, 13][k - 2]
            for t in range(16):
                a = t / 16 * 2 * math.pi
                for d in range(r - 3, r + 1):
                    if (d + t + k) % 2 == 0: px_(im, round(24 + d * math.cos(a)), round(cy + d * math.sin(a) * 0.8 + (k - 2)), HALO if d < r - 1 else HOT)
            for yy in range(cy - 2, cy + 3):
                for xx in range(22, 27): px_(im, xx, yy + (k - 2), LAMP if abs(xx - 24) + abs(yy - cy) < 3 else HALO)
        out.append(im)
    return out

# ---------- building debris burst (spawn on structure death frame 1), 5 frames 48x40 pivot 24,32
def debris():
    out = []; rnd = random.Random(9)
    parts = [(rnd.uniform(-1, 1) * 3, -rnd.uniform(2, 5), rnd.choice(["#3E5C8A", "#26345A", "#D8A238", "#6688B8"])) for _ in range(14)]
    for k in range(5):
        im = blank(48, 40); t = k * 1.2
        for vx, vy, c in parts:
            x = 24 + vx * t * 2; y = 30 + vy * t + 0.9 * t * t
            if y < 38:
                px_(im, round(x), round(y), c); px_(im, round(x) + 1, round(y), CR)
        if k < 2: ellipse(im, 24, 32, 6 + k * 6, 3 + k * 3, HOT if k == 0 else EMBER, 1)
        out.append(im)
    return out

# ---------- Rigger weld sparks (repair/build), 3 frames 12x12 pivot 6,8
def weld():
    out = []
    for k in range(3):
        im = blank(12, 12); rnd = random.Random(k + 70)
        px_(im, 6, 8, LAMP); px_(im, 5, 8, HALO)
        for _ in range(5): px_(im, rnd.randint(1, 10), rnd.randint(1, 10), [HALO, HOT, EMBER][rnd.randint(0, 2)])
        out.append(im)
    return out

# ---------- stains for the new bugs (engine fades over 10 s)
def stain(w, h, n, seed):
    im = blank(w, h); rnd = random.Random(seed)
    for y in range(h):
        for x in range(w):
            e = ((x + .5 - w / 2) / (w / 2 - 1)) ** 2 + ((y + .5 - h / 2) / (h / 2 - 1)) ** 2 + 0.25 * math.sin(x * 0.9 + y * 1.7)
            if e < 1: px_(im, x, y, "#6A1838" if e > 0.55 or (x + y) % 3 else "#2A0C1A")
    for _ in range(n): px_(im, rnd.randint(2, w - 3), rnd.randint(1, h - 2), "#7A3A1A")
    return im

def build():
    lb, steps = lens_beam()
    return {
        "fx_hail_tracer": ({"dir16": dirs16(hail_tracer, (24, 24))}, (24, 24), (12, 12), {"dir16": (2, 24, True)}),
        "fx_lens_beam": ({"dir16x3": lb}, (24, 24), (12, 12), {"dir16x3": (4, 12, True)}, {"step_px": steps,
            "notes": "rows = dir*3 + width stage (0: 2 px lamp-gold, 1: 3 px, 2: 4 px lamp-core). Ramp stage up while channeling; reset to 0 on retarget. Lay segments from the dish emitter every step_px[dir] and clip at the target."}),
        "fx_lens_hit": ({"play": [lens_hit()]}, (16, 16), (8, 8), {"play": (4, 12, True)}),
        "fx_pitch_glob": ({"fly": [pitch_glob()]}, (8, 8), (4, 4), {"fly": (4, 12, True)}),
        "fx_pitch_jet": ({"dir8": pitch_jet()}, (32, 24), (16, 12), {"dir8": (4, 16, False)}, {"directions": ["s", "se", "e", "ne", "n", "nw", "w", "sw"]}),
        "fx_pitch_splash": ({"play": [pitch_splash()]}, (32, 24), (16, 16), {"play": (4, 12, False)}),
        "fx_pitch_pool": ({"loop": [pitch_pool()]}, (117, 61), (58, 30), {"loop": (4, 8, True)}, {"radius_tiles": 1.25, "notes": "ground decal r 1.25 (113x57) + 2 px fire lip; loop for the 4 s pool life, then stop."}),
        "fx_mortar_shell": ({"fly": [mortar_shell()]}, (8, 8), (4, 4), {"fly": (2, 10, True)}, {"notes": "3x3 shell; move along a parabolic arc in code (apex ~ 0.35 x distance px); 1 px dark shadow dot on the ground under it."}),
        "fx_mortar_boom": ({"play": [mortar_boom()]}, (96, 64), (48, 40), {"play": (6, 12, False)}, {"radius_tiles": 1.0, "notes": "shock ring reaches 91x45 (r 1.0 = the 50% splash radius) on frame 5."}),
        "fx_incoming_impact": ({"flicker": [incoming_ring()]}, tuple(incoming_ring()[0].size), (incoming_ring()[0].size[0] // 2, incoming_ring()[0].size[1] // 2), {"flicker": (2, 8, True)}, {"radius_tiles": 1.5, "notes": "1 px red flicker at the Mortar target during shell flight (max splash r 1.5)."}),
        "fx_quill_spike": ({"dir16": dirs16(quill_spike, (16, 16))}, (16, 16), (8, 8), {"dir16": (1, 0, False)}),
        "fx_quill_hit": ({"play": [quill_hit()]}, (12, 12), (6, 6), {"play": (2, 12, False)}),
        "fx_scute_crush": ({"play": [scute_crush()]}, (24, 16), (12, 10), {"play": (3, 12, False)}),
        "fx_gaff_hook": ({"play": [gaff_slash()]}, (24, 16), (12, 10), {"play": (3, 16, False)}),
        "fx_stake_flare": ({"play": [flare()]}, (48, 64), (24, 60), {"play": (6, 8, False)}, {"notes": "Stake Flare (F): spawn at the target point; frames 0-1 rise, 2-5 burst + hanging star (hold frame 5 while the reveal lasts, flicker 5/4)."}),
        "fx_building_debris": ({"play": [debris()]}, (48, 40), (24, 32), {"play": (5, 10, False)}),
        "fx_weld_sparks": ({"play": [weld()]}, (12, 12), (6, 8), {"play": (3, 12, True)}),
        "fx_stain_scute": ({"still": [[stain(40, 22, 6, 1)]]}, (40, 22), (20, 11), {"still": (1, 0, False)}),
        "fx_stain_quill": ({"still": [[stain(26, 14, 4, 2)]]}, (26, 14), (13, 7), {"still": (1, 0, False)}),
    }
