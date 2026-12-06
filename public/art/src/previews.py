"""Preview images (not shipped in the zip's asset folders): in-situ scene, contact sheet, per-unit GIFs."""
import json, os, random, math
from PIL import Image, ImageDraw, ImageFont
from common import *
import rigger, carbine, burr, stake, sinter, tiles, fx, ui

PV = os.path.join(ROOT, "previews"); os.makedirs(PV, exist_ok=True)
BG = (14, 16, 32, 255); TXT = (230, 220, 196)
try: FONT = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSansMono.ttf", 14); FONTB = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSansMono-Bold.ttf", 20)
except Exception: FONT = FONTB = ImageFont.load_default()

def up(im, k): return im.resize((im.width * k, im.height * k), Image.NEAREST)
def mir(im): return im.transpose(Image.FLIP_LEFT_RIGHT)

def scene():
    """1x in-situ: 640x360 slice of the Phase 1 map"""
    W, H = 800, 450
    im = Image.new("RGBA", (W, H), BG)
    T = tiles.build()["basin"][0]; rnd = random.Random(11)
    for j in range(-16, 24):
        for i in range(-16, 24):
            x = (i - j) * 32 + 400 - 32; y = (i + j) * 16 + 40 - 16
            if -64 < x < W and -32 < y < H:
                im.alpha_composite(T[0] if rnd.random() < .6 else T[rnd.randint(1, 5)], (x, y))
    def wpos(u, v): return (round(400 + (u - v) * 32), round(40 + (u + v) * 16))   # world tile coords -> screen
    draws = []   # (sort_y, image, (x,y))
    sx, sy = wpos(5, 5)
    im.alpha_composite(stake.apron(), (sx - 128, sy - 64))
    draws.append((sy, stake.build()["idle"][0][0], (sx - 104, sy - 168)))
    SN = sinter.build()["depletion"][0]
    seams = [(11, 2, 0), (12, 3, 0), (12.5, 4.3, 1), (11.5, 1, 0), (13, 5.6, 2), (10.4, 0.3, 1)]
    for (u, v, s) in seams:
        x, y = wpos(u, v); draws.append((y, SN[s], (x - 24, y - 28)))
    for (u, v, sz, seed) in ((1.5, 9.5, "large", 2), (9, 10, "small", 1), (2, 1, "small", 5)):
        r, piv = tiles.rock(sz, seed); x, y = wpos(u, v); draws.append((y, r, (x - piv[0], y - piv[1])))
    RA = rigger.build(); CA = carbine.build(); BA = burr.build(); FX = fx.build()
    DI = {d: i for i, d in enumerate(DIRS)}
    def spr(A, anim, d, f):
        if d in ("sw", "w", "nw"): return mir(A[anim][DI[{"sw": "se", "w": "e", "nw": "ne"}[d]]][f])
        return A[anim][DI[d]][f]
    for (u, v, d, anim, f) in ((10.6, 2.4, "e", "mine", 1), (11.6, 3.6, "ne", "mine", 0), (12.0, 5.0, "n", "mine", 2),
                               (8.6, 3.4, "w", "carry_move", 1), (7.6, 4.0, "sw", "carry_move", 3)):
        x, y = wpos(u, v); draws.append((y, spr(RA, anim, d, f), (x - 12, y - 28)))
    car = [(5.5, 10.2, "s", "attack", 1), (6.6, 10.6, "sw", "attack", 3), (7.4, 9.9, "sw", "attack", 1), (4.3, 10.4, "sw", "idle", 0)]
    sel = []
    for (u, v, d, anim, f) in car:
        x, y = wpos(u, v); draws.append((y, spr(CA, anim, d, f), (x - 16, y - 36))); sel.append((x, y))
    burrs = [(8.7, 13.6, "n"), (9.6, 13.0, "nw"), (7.4, 14.4, "n"), (10.6, 14.0, "nw"), (6.8, 13.2, "ne")]
    for k, (u, v, d) in enumerate(burrs):
        x, y = wpos(u, v); draws.append((y, spr(BA, "move", d, k % 4), (x - 8, y - 17)))
    x, y = wpos(8.2, 12.6); draws.append((y, spr(BA, "death", "n", 1), (x - 8, y - 17)))
    x, y = wpos(9.4, 12.2); im.alpha_composite(FX["fx_stain_burr"][0]["still"][0][0], (x - 12, y - 8))
    # selection rings under the selected Carbines (ground layer), then sprites by y
    for (x, y) in sel[:3]:
        r, piv = ui.ring(0.30); im.alpha_composite(r, (x - piv[0], y - piv[1]))
    mx, my = wpos(6, 8.2); im.alpha_composite(FX["fx_move_marker"][0]["play"][0][1], (mx - 16, my - 8))
    fx_, fy_ = wpos(4.2, 9.4); im.alpha_composite(FX["fx_rally_flag"][0]["idle"][0][0], (fx_ - 3, fy_ - 22))
    for (_, sp, pos) in sorted(draws, key=lambda t: t[0]): im.alpha_composite(sp, pos)
    # tracers + impacts
    TR = FX["fx_tracer"][0]["dir16"]
    for (x, y), (u, v) in zip(sel[:3], ((8.7, 13.6), (9.6, 13.0), (7.4, 14.4))):
        tx, ty = wpos(u, v); ty -= 6
        a = math.degrees(math.atan2(ty - (y - 12), tx - x)) % 360; row = round(a / 22.5) % 16
        mxp, myp = x + (tx - x) * 0.55, (y - 12) + (ty - (y - 12)) * 0.55
        im.alpha_composite(TR[row][0], (round(mxp) - 12, round(myp) - 12))
        im.alpha_composite(FX["fx_impact"][0]["play"][0][1], (tx - 8, ty - 8))
    # hp bars above selected carbines + one damaged burr
    hb = ui.hp_bars()
    for (x, y), k in zip(sel[:3], (0, 0, 1)): im.alpha_composite(hb[k][0], (x - 12, y - 31))
    x, y = wpos(9.6, 13.0); b = hb[2][0].crop((0, 0, 14, 3)); im.alpha_composite(b, (x - 7, y - 14))
    return im

def label(d, xy, s, big=False): d.text(xy, s, fill=TXT, font=FONTB if big else FONT)

def contact():
    man = json.load(open(os.path.join(ROOT, "manifest.json")))
    blocks = []   # (title, image)
    sc = scene(); sc.save(os.path.join(PV, "scene_1x.png"))
    blocks.append(("In-situ, 2x (1x crop of the Phase 1 map: Stake, Sinter field, Riggers mining/carrying, Carbines firing at Burrs, rings, HP bars, move marker, rally flag)", up(sc, 2)))
    for a in man["assets"]:
        if a.get("kind") not in ("unit", "enemy"): continue
        k = 4 if a["id"] == "bug_burr" else 3
        parts = []
        for an, info in a["anims"].items():
            parts.append((f"{an} {info['frames']}f@{info['fps']}", up(Image.open(os.path.join(ROOT, info["file"])), k)))
        w = sum(p[1].width + 16 for p in parts); h = max(p[1].height for p in parts) + 22
        im = Image.new("RGBA", (w, h), (34, 38, 64, 255)); d = ImageDraw.Draw(im); x = 0
        for t, p in parts:
            label(d, (x, 0), t); im.alpha_composite(p, (x, 20)); x += p.width + 16
        blocks.append((f"{a['id']}  cell {a['cell']} pivot {a['pivot']}  r={a['collision_radius']}  rows s/se/e/ne/n (+mirror)  {k}x", im))
    st = stake.build()
    row = sheet(st["idle"] + [], stake.CELL); row2 = sheet(st["death"], stake.CELL)
    im = Image.new("RGBA", (row2.width + row.width + 40, 232 + 22), (160, 138, 90, 255)); d = ImageDraw.Draw(im)
    label(d, (0, 0), "idle 2f@2"); im.alpha_composite(row, (0, 22)); label(d, (row.width + 40, 0), "death 6f@8")
    im.alpha_composite(row2, (row.width + 40, 22))
    blocks.append(("stake  cell 208x232 pivot 104,168  4x4  r=2.0   1x (sand bg)", im))
    sn = up(sheet(sinter.build()["depletion"], sinter.CELL), 4)
    im = Image.new("RGBA", sn.size, (160, 138, 90, 255)); im.alpha_composite(sn)
    blocks.append(("node_sinter_seam  full / 2/3 / 1/3 / empty   48x40 pivot 24,28   4x", im))
    tb = up(sheet(tiles.build()["basin"], tiles.TILE), 3)
    rocks = [tiles.rock("small", 1)[0], tiles.rock("small", 5)[0], tiles.rock("large", 2)[0]]
    w = tb.width + sum(up(r, 2).width + 10 for r in rocks) + 20
    im = Image.new("RGBA", (w, max(tb.height, 160)), (34, 38, 64, 255)); im.alpha_composite(tb, (0, 0)); x = tb.width + 20
    for r in rocks: im.alpha_composite(up(r, 2), (x, 0)); x += up(r, 2).width + 10
    blocks.append(("tile_basin variants " + " / ".join(tiles.VARIANTS) + " (3x) + rock_small, rock_small_b, rock_large (2x)", im))
    F = fx.build(); parts = []
    for slug, (anims, cell, piv, fps) in F.items():
        for a_, rows in anims.items():
            s_ = sheet(rows if slug != "fx_tracer" else [[r[0] for r in rows]], cell); parts.append((slug.replace("fx_", ""), up(s_, 4)))
    w = 0; lines = [[]]
    for t, p in parts:
        if w + p.width > 1600: lines.append([]); w = 0
        lines[-1].append((t, p)); w += p.width + 20
    H_ = sum(max(p.height for _, p in l) + 24 for l in lines)
    im = Image.new("RGBA", (1600, H_), (160, 138, 90, 255)); d = ImageDraw.Draw(im); y = 0
    for l in lines:
        x = 0
        for t, p in l: label(d, (x, y), t); im.alpha_composite(p, (x, y + 18)); x += p.width + 20
        y += max(p.height for _, p in l) + 24
    blocks.append(("FX (4x): muzzle, tracer 16 dirs, impact, burr claw, stains, charter death puff, move marker, rally flag", im))
    I = ui.icons(); B = [ui.button(s) for s in ("normal", "hover", "pressed", "unaffordable")]
    im = Image.new("RGBA", (1600, 330), (14, 16, 32, 255)); d = ImageDraw.Draw(im)
    for i, k in enumerate(ui.ICON_ORDER):
        b = B[0].copy(); b.alpha_composite(I[k], (2, 2)); im.alpha_composite(up(b, 3), (i * 90, 0)); label(d, (i * 90, 86), k)
    for i, b in enumerate(B): im.alpha_composite(up(b, 3), (i * 90, 110))
    misc = [ui.cur_default(), ui.cur_cross("#40F0E0", "#10A0B0"), ui.cur_cross("#FF3A3A", "#6A1838"), ui.cur_gather(), ui.res_sinter(), ui.res_supply()]
    for i, m in enumerate(misc): im.alpha_composite(up(m, 4), (400 + i * 72, 116))
    x = 0
    for r_ in (0.25, 0.30, 0.5, 1.0):
        r, _ = ui.ring(r_); im.alpha_composite(up(r, 2), (x, 210)); x += up(r, 2).width + 12
    r, _ = ui.ring(0.30, 1, True); im.alpha_composite(up(r, 2), (x, 210)); x += up(r, 2).width + 12
    for k_, hbar in enumerate(ui.hp_bars()): im.alpha_composite(up(hbar[0], 4), (x, 210 + k_ * 18))
    im.alpha_composite(ui.panel(), (x + 120, 200)); im.alpha_composite(ui.minimap_frame(), (x + 180, 200))
    for i, c in enumerate(ui.minimap_chips()): im.alpha_composite(up(c, 6), (x + 184 + 10 + i * 34, 220))
    blocks.append(("UI (3x/4x): command icons on buttons, button states, cursors, resource icons, rings (S1, 2x view), HP bars, panel 9-slice, minimap frame+chips", im))
    W = max(b.width for _, b in blocks) + 40
    H = sum(b.height + 44 for _, b in blocks) + 60
    out = Image.new("RGBA", (W, H), BG); d = ImageDraw.Draw(out)
    label(d, (20, 14), "LANTERN LINE - Phase 1 art (Option B, palette_b) - contact sheet", True); y = 56
    for t, b in blocks:
        label(d, (20, y), t); out.alpha_composite(b, (20, y + 20)); y += b.height + 44
    out.save(os.path.join(PV, "contact_sheet_phase1.png")); return out

def gifs():
    for slug, mod, k in (("rigger", rigger, 4), ("carbine", carbine, 4), ("bug_burr", burr, 5)):
        A = mod.build(); cw, ch = mod.CELL
        anims = list(A.keys()); dirs8 = ["s", "se", "e", "ne", "n", "nw", "w", "sw"]
        frames = []
        for t in range(24):
            im = Image.new("RGBA", (len(anims) * cw, 8 * ch), (160, 138, 90, 255))
            for c, an in enumerate(anims):
                n, fps, loop = mod.FPS[an]
                f = int(t * fps / 12)
                f = f % n if loop else min(f % (n + 4), n - 1)
                for r, d in enumerate(dirs8):
                    src = A[an][DIRS.index(d)] if d in DIRS else [mir(x) for x in A[an][DIRS.index({"sw": "se", "w": "e", "nw": "ne"}[d])]]
                    im.alpha_composite(src[f], (c * cw, r * ch))
            frames.append(up(im, k).convert("P", palette=Image.ADAPTIVE))
        frames[0].save(os.path.join(PV, f"{slug}_anims.gif"), save_all=True, append_images=frames[1:], duration=83, loop=0, disposal=2)
    st = stake.build(); fr = [up(Image.alpha_composite(Image.new("RGBA", stake.CELL, (160, 138, 90, 255)), f), 2).convert("P", palette=Image.ADAPTIVE)
                              for f in st["idle"][0] * 2 + st["death"][0]]
    fr[0].save(os.path.join(PV, "stake_anims.gif"), save_all=True, append_images=fr[1:], duration=[500] * 4 + [125] * 5 + [1000], loop=0)

if __name__ == "__main__":
    contact(); gifs(); print("ok")
