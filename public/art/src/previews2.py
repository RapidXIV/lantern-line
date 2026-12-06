"""Phase 2 previews: in-situ scene, contact_sheet_phase2.png, GIFs. Reads the built sheets via manifest.json."""
import json, os, math, random
from PIL import Image, ImageDraw
from common import *
from previews import up, mir, label, BG, TXT, FONT, FONTB, PV
import tiles

MAN = json.load(open(os.path.join(ROOT, "manifest.json"))); A = {a["id"]: a for a in MAN["assets"]}
SAND = (160, 138, 90, 255); PANEL = (34, 38, 64, 255)
_cache = {}
def load(rel):
    if rel not in _cache: _cache[rel] = Image.open(os.path.join(ROOT, rel)).convert("RGBA")
    return _cache[rel]
def frames(rel, cell, row=0):
    im = load(rel); w, h = cell; n = im.width // w
    return [im.crop((i * w, row * h, (i + 1) * w, (row + 1) * h)) for i in range(n)]
def fr(aid, anim, d="s", f=0, key="anims"):
    a = A[aid]; info = a[key][anim]; dirs = a.get("directions", ["s"])
    if info.get("rows") == 1: d = dirs[0]
    flip = False
    if d not in dirs: d, flip = {"sw": "se", "w": "e", "nw": "ne"}[d], True
    im = frames(info["file"], a["cell"], dirs.index(d))[f]
    return mir(im) if flip else im
def cellsheet(aid, part, rows=None):
    a = A[aid]; info = a[part] if part in a else a["anims"][part]; return load(info["file"])

def wpos(u, v, ox=520, oy=40): return (round(ox + (u - v) * 32), round(oy + (u + v) * 16))

def scene2():
    W, H = 1040, 600
    im = Image.new("RGBA", (W, H), BG)
    TB = [frames(A["tile_basin"]["file"], (64, 32))]
    TB = TB[0]; rnd = random.Random(5)
    high = {(u, v) for u in range(6, 12) for v in range(-6, 0)} - {(6, -1), (11, -6)} | {(7, 0)}
    ramp = {(12, -3): "se"}
    cliff = frames(A["tile_cliff"]["file"], (64, 48)); ramps = frames(A["tile_ramp"]["file"], (64, 48))
    TERR = {id(x) for x in cliff + ramps}
    draws = []
    for j in range(-14, 24):
        for i in range(-14, 24):
            x, y = wpos(i, j)
            if not (-64 < x < W + 64 and -48 < y < H + 32): continue
            if (i, j) in high:
                m = 0
                if (i, j - 1) not in high: m |= 1
                if (i + 1, j) not in high: m |= 2
                if (i, j + 1) not in high: m |= 4
                if (i - 1, j) not in high: m |= 8
                draws.append((y - 0.5, 0, cliff[m], (x - 32, y - 32)))
            else:
                im.alpha_composite(TB[0] if rnd.random() < .6 else TB[rnd.randint(1, 5)], (x - 32, y - 16))
                if (i, j) in ramp: draws.append((y - 0.6, 0, ramps[["se", "sw", "ne", "nw"].index(ramp[(i, j)])], (x - 32, y - 32)))
    ground = []   # decals drawn after terrain, before sprites
    def spr(u, v, img, piv, z=0, layer=1):
        x, y = wpos(u, v); draws.append((y, layer, img, (x - piv[0], y - piv[1] - z)))
    # --- base: Stake + buildings
    st = A["stake"]; x, y = wpos(5, 5); ground.append((load(st["apron"]["file"]), (x - 128, y - 64)))
    spr(5, 5, fr("stake", "idle"), st["pivot"])
    spr(9.5, 2, fr("yard", "idle"), A["yard"]["pivot"]); spr(1, 7.5, fr("range", "produce", f=1), A["range"]["pivot"])
    spr(12.5, 6, fr("billet", "idle"), A["billet"]["pivot"])
    spr(14.5, 8.5, fr("pit", "idle"), A["pit"]["pivot"])
    # --- high ground: Mortar deployed, Sconce Lens
    spr(7, -2.5, fr("mortar", "attack", "s", 1), A["mortar"]["pivot"], z=16)
    spr(10, -1.5, fr("sconce_lens", "fire", "sw", 1), A["sconce_lens"]["pivot"], z=16)
    # --- defensive line along v = 11..12: Wattle run with a Gate, Sconces behind
    run = [(u, 12) for u in range(4, 14)]; S = set(run)
    wat = frames(A["wattle"]["autotile"]["file"], (64, 48)); gate = frames(A["gate_u"]["states"]["file"], (64, 48))
    for (u, v) in run:
        m = (1 if (u, v - 1) in S else 0) | (2 if (u + 1, v) in S else 0) | (4 if (u, v + 1) in S else 0) | (8 if (u - 1, v) in S else 0)
        img = gate[1] if (u, v) == (8, 12) else wat[m]
        spr(u, v, img, (32, 32))
    spr(5.5, 10.5, fr("sconce_hail", "fire", "s", 0), A["sconce"]["pivot"])
    spr(11.5, 10.5, fr("sconce_pitch", "fire", "s", 0), A["sconce"]["pivot"])
    spr(8.5, 10.2, fr("sconce", "idle", "s", 0), A["sconce"]["pivot"])
    # Gaffs braced at the gate, Carbines behind
    for (u, v, d, an, f) in ((7.6, 12.9, "s", "brace", 0), (8.5, 13.0, "s", "brace", 1), (9.3, 12.6, "sw", "attack", 1)):
        spr(u, v, fr("gaff", an, d, f), A["gaff"]["pivot"])
    for (u, v, d, f) in ((7.0, 11.2, "s", 1), (9.8, 11.4, "sw", 1)):
        spr(u, v, fr("carbine", "attack", d, f), A["carbine"]["pivot"])
    # Riggers: one repairing the Hail sconce, one carrying sedge
    spr(6.3, 11.6, fr("rigger", "repair", "ne", 1), A["rigger"]["pivot"])
    spr(15.2, 5.6, fr("rigger", "carry_sedge_move", "w", 1), A["rigger"]["pivot"])
    # Trench in front of the wall, packed with bugs
    tr = frames(A["trench"]["states"]["file"], (64, 48), A["trench"]["states"]["rows"].index("u_shallow"))
    for k, u in enumerate(range(5, 12)):
        spr(u, 14.5, tr[[0, 1, 2, 3, 2, 1, 0][k]], (32, 32), layer=0)
    # Sedge stands + Naphtha vent (east), Welt + wave (south)
    sd = frames(A["node_sedge"]["states"]["file"], (64, 48))
    for (u, v, s) in ((17, 3, 0), (18, 4, 0), (17.5, 5.2, 1), (18.8, 2.4, 2), (16.2, 4.4, 3)): spr(u, v, sd[s], (32, 32))
    vent = frames(A["node_naphtha_vent"]["states"]["file"], (96, 64)); spr(17.5, 13, vent[0], A["node_naphtha_vent"]["pivot"])
    x, y = wpos(9, 21); ground.append((fr("welt", "pulse", f=3), (x - 64, y - 32))); ground.append((fr("welt", "announced", f=0), (x - 64, y - 32)))
    for (u, v, d, f) in ((7.5, 16.5, "n", 1), (8.6, 17.0, "nw", 3), (10.2, 16.4, "nw", 2), (6.3, 17.4, "ne", 0)):
        spr(u, v, fr("bug_burr", "move", d, f), A["bug_burr"]["pivot"])
    spr(9.6, 18.4, fr("bug_scute", "move", "n", 2), A["bug_scute"]["pivot"])
    spr(11.8, 18.0, fr("bug_scute_hardened", "move", "nw", 4), A["bug_scute"]["pivot"])
    spr(6.0, 19.2, fr("bug_quill", "attack", "ne", 2), A["bug_quill"]["pivot"])
    spr(12.6, 16.2, fr("bug_quill", "move", "nw", 1), A["bug_quill"]["pivot"])
    # ground FX: pitch pool, mortar boom target ring
    pp = frames(A["fx_pitch_pool"]["anims"]["loop"]["file"], A["fx_pitch_pool"]["cell"]); x, y = wpos(11.6, 16.6); ground.append((pp[1], (x - 58, y - 30)))
    ir = frames(A["fx_incoming_impact"]["anims"]["flicker"]["file"], A["fx_incoming_impact"]["cell"]); x, y = wpos(9.2, 19.4); ground.append((ir[0], (x - ir[0].width // 2, y - ir[0].height // 2)))
    # rings for the selected Mortar (dead zone + range arc)
    dz = load(A["ui_phase2"]["parts"]["ring_mortar_deadzone"]["file"]); x, y = wpos(7, -2.5); ground.append((dz, (x - dz.width // 2, y - dz.height // 2 - 16)))
    terr = [t for t in draws if t[1] == 0 and t[2].size == (64, 48) and t[3] is not None and id(t[2]) in TERR]
    rest = [t for t in draws if not (id(t[2]) in TERR)]
    for (_, _, img, pos) in sorted(terr, key=lambda t: t[0]): im.alpha_composite(img, pos)
    for g, pos in ground: im.alpha_composite(g, pos)
    for (_, _, img, pos) in sorted(rest, key=lambda t: (t[0], t[1])): im.alpha_composite(img, pos)
    # air FX
    boom = frames(A["fx_mortar_boom"]["anims"]["play"]["file"], A["fx_mortar_boom"]["cell"]); x, y = wpos(8.2, 18.8); im.alpha_composite(boom[2], (x - 48, y - 40))
    sh = frames(A["fx_mortar_shell"]["anims"]["fly"]["file"], (8, 8)); x, y = wpos(4, 8); im.alpha_composite(sh[0], (x - 4, y - 90))
    # Lens beam from the high-ground Sconce to the Scute
    bx, by = wpos(10, -1.5); bx -= 4; by -= 16 + 62; tx, ty = wpos(9.6, 18.4); ty -= 22
    a = math.degrees(math.atan2(ty - by, tx - bx)) % 360; row = round(a / 22.5) % 16
    lb = A["fx_lens_beam"]; segs = frames(lb["anims"]["dir16x3"]["file"], (24, 24), row * 3 + 2); step = lb["step_px"][row]
    L = math.hypot(tx - bx, ty - by); sl = math.hypot(*step); n = int(L / sl); ux, uy = (tx - bx) / L, (ty - by) / L
    for k in range(n): im.alpha_composite(segs[k % 4], (round(bx + ux * sl * (k + .5)) - 12, round(by + uy * sl * (k + .5)) - 12))
    lh = frames(A["fx_lens_hit"]["anims"]["play"]["file"], (16, 16)); im.alpha_composite(lh[2], (tx - 8, ty - 8))
    # Hail tracers + quill spike
    sx_, sy_ = wpos(5.5, 10.5); sy_ -= 34
    for (u, v) in ((7.5, 16.5), (6.3, 17.4)):
        tx, ty = wpos(u, v); ty -= 6; a = math.degrees(math.atan2(ty - sy_, tx - sx_)) % 360; row = round(a / 22.5) % 16
        ht = frames(A["fx_hail_tracer"]["anims"]["dir16"]["file"], (24, 24), row)
        im.alpha_composite(ht[0], (round(sx_ + (tx - sx_) * .6) - 12, round(sy_ + (ty - sy_) * .6) - 12))
        im.alpha_composite(frames(A["fx_impact"]["anims"]["play"]["file"], (16, 16))[1], (tx - 8, ty - 8))
    qx, qy = wpos(6.0, 19.2); qy -= 24; tx, ty = wpos(7.3, 13.3); ty -= 20
    a = math.degrees(math.atan2(ty - qy, tx - qx)) % 360; row = round(a / 22.5) % 16
    im.alpha_composite(frames(A["fx_quill_spike"]["anims"]["dir16"]["file"], (16, 16), row)[0], (round(qx + (tx - qx) * .5) - 8, round(qy + (ty - qy) * .5) - 8))
    # Pitch jet from the Pitch sconce, glob in flight
    pj = frames(A["fx_pitch_jet"]["anims"]["dir8"]["file"], (32, 24), 0); x, y = wpos(11.5, 10.5); im.alpha_composite(pj[1], (x - 16 + 4, y - 12 - 22))
    gl = frames(A["fx_pitch_glob"]["anims"]["fly"]["file"], (8, 8)); im.alpha_composite(gl[0], (x + 8, y + 40))
    # UI overlays: Welt edge arrow, wave plate
    ea = frames(A["ui_phase2"]["parts"]["welt_edge_arrow"]["file"], (16, 16)); im.alpha_composite(ea[0].rotate(-90), (W // 2 - 8, H - 18))
    return im

def strip(parts, bg=PANEL, maxw=1800, gap=16):
    lines = [[]]; w = 0
    for t, p in parts:
        if w + p.width > maxw and lines[-1]: lines.append([]); w = 0
        lines[-1].append((t, p)); w += p.width + gap
    H_ = sum(max(p.height for _, p in l) + 24 for l in lines); W_ = max(sum(p.width + gap for _, p in l) for l in lines)
    im = Image.new("RGBA", (W_, H_), bg); d = ImageDraw.Draw(im); y = 0
    for l in lines:
        x = 0
        for t, p in l: label(d, (x, y), t); im.alpha_composite(p, (x, y + 20)); x += p.width + gap
        y += max(p.height for _, p in l) + 24
    return im
def on(bgc, im):
    b = Image.new("RGBA", im.size, bgc); b.alpha_composite(im); return b

def contact2():
    blocks = []
    sc = scene2(); sc.save(os.path.join(PV, "scene_phase2_1x.png"))
    blocks.append(("In-situ 1x -> shown 2x: plateau + 16 px cliff + ramp, Mortar deployed on high ground (dead-zone ring), Lens beam, Hail/Pitch firing over a Wattle+Gate line, Gaffs bracing, Rigger repairing / carrying Sedge, Trench filling, Welt announced, Scute / Hardened Scute / Quill / Burr wave, Pitch pool, Mortar boom", up(sc, 2)))
    for aid in ("gaff", "bug_quill", "bug_scute", "bug_scute_hardened", "mortar"):
        a = A[aid]; k = 3 if a["cell"][0] <= 32 else 2
        parts = [(f"{an} {i['frames']}f@{i['fps']}", up(on(SAND, load(i["file"])), k)) for an, i in a["anims"].items()]
        blocks.append((f"{aid}  cell {a['cell']} pivot {a['pivot']} r={a['collision_radius']}  rows s/se/e/ne/n (+mirror)  {k}x" + ("  [phase-3-ready]" if a.get("status") else ""), strip(parts)))
    a = A["rigger"]
    parts = [(f"{an} {i['frames']}f@{i['fps']}", up(on(SAND, load(i["file"])), 3)) for an, i in a["anims"].items() if i.get("phase") == 2]
    blocks.append(("rigger Phase 2 states (repair/build weld, gather_sedge, carry_sedge idle/move)  3x", strip(parts)))
    for aid in ("yard", "range", "pit", "billet"):
        a = A[aid]
        parts = [(f"{an} {i['frames']}f", on(SAND, load(i["file"]))) for an, i in a["anims"].items()]
        blocks.append((f"{aid}  {a['footprint'][0]}x{a['footprint'][1]}  cell {a['cell']} pivot {a['pivot']} r={a['collision_radius']}  1x" + ("  [phase-3-ready]" if a.get("status") else ""), strip(parts, maxw=2400)))
    parts = []
    for aid in ("sconce", "sconce_hail", "sconce_lens", "sconce_pitch"):
        parts.append((f"{aid} idle (8 facings)", on(SAND, load(A[aid]["anims"]["idle"]["file"]))))
    blocks.append(("Sconce family: 2x2 cell 96x104 pivot 48,72 r=1.0, 8 unique facing rows (s,se,e,ne,n,nw,w,sw)  1x", strip(parts, maxw=2400)))
    parts = []
    for aid in ("sconce", "sconce_hail", "sconce_lens", "sconce_pitch"):
        a = A[aid]; parts.append((f"{aid.replace('sconce_', '')} fire (row se) + death + constr.", up(on(SAND, Image.new("RGBA", (1, 1))), 1)))
        row = [fr(aid, "fire", "se", f) for f in range(a["anims"]["fire"]["frames"])] + [fr(aid, "death", f=f) for f in range(4)]
        if "construction" in a["anims"]: row += [fr(aid, "construction", f=f) for f in range(3)]
        parts[-1] = (parts[-1][0], up(on(SAND, sheet([row], a["cell"])), 2))
    blocks.append(("Sconce anims  2x", strip(parts, maxw=2400)))
    w = A["wattle"]; g = A["gate_u"]; gv = A["gate_v"]; t = A["trench"]
    parts = [("wattle autotile masks 0-15", up(on(SAND, load(w["autotile"]["file"])), 2)), ("wattle damaged", up(on(SAND, load(w["damaged"]["file"])), 2)),
             ("wattle death", up(on(SAND, load(w["anims"]["death"]["file"])), 2)),
             ("gate_u closed/open/locked", up(on(SAND, load(g["states"]["file"])), 2)), ("gate_u toggle", up(on(SAND, load(g["anims"]["toggle"]["file"])), 2)),
             ("gate_v states", up(on(SAND, load(gv["states"]["file"])), 2)),
             ("trench rows u/v shallow/deep x empty,1/3,2/3,packed", up(on(SAND, load(t["states"]["file"])), 2))]
    blocks.append(("Barriers 64x48 pivot 32,32 r=0.5  2x  (trench = phase-3-ready)", strip(parts, maxw=2400)))
    parts = [("naphtha vent full/half/low/dry", up(on(SAND, load(A["node_naphtha_vent"]["states"]["file"])), 2)),
             ("sedge dense/thinned/stubble/regrowing", up(on(SAND, load(A["node_sedge"]["states"]["file"])), 2)),
             ("welt idle", up(on(SAND, load(A["welt"]["anims"]["idle"]["file"])), 2)), ("welt pulse", up(on(SAND, load(A["welt"]["anims"]["pulse"]["file"])), 2)),
             ("welt announced overlay", up(on(SAND, load(A["welt"]["anims"]["announced"]["file"])), 2))]
    blocks.append(("Nodes + Welt  2x", strip(parts, maxw=2400)))
    parts = [("plateau tops", up(load(A["tile_plateau"]["file"]), 2)), ("cliff autotile masks 0-15", up(load(A["tile_cliff"]["file"]), 2)),
             ("ramps se/sw/ne/nw", up(load(A["tile_ramp"]["file"]), 2))]
    blocks.append(("Terrain (high ground) 64x48 pivot 32,32 (low-ground centre), top drawn 16 px up  2x", strip(parts, maxw=2400)))
    parts = []
    for a in MAN["assets"]:
        if a["kind"] != "fx" or a.get("phase") != 2: continue
        for an, i in a["anims"].items():
            im = load(i["file"])
            if i.get("rows", 1) > 2: im = sheet([[frames(i["file"], a["cell"], r)[0] for r in range(0, i["rows"], max(1, i["rows"] // 8))]], a["cell"])
            k = 1 if a["cell"][0] > 64 else 3
            parts.append((a["id"].replace("fx_", ""), up(on(SAND, im), k)))
    blocks.append(("FX Phase 2 (small at 3x, large at 1x; dir sheets show every other direction)", strip(parts, maxw=2400)))
    U = A["ui_phase2"]["parts"]
    from ui import button
    b0 = button("normal"); ic = frames(U["command_icons_p2"]["file"], (24, 24)); ug = frames(U["upgrade_icons"]["file"], (24, 24))
    parts = []
    for nm, im in list(zip(U["command_icons_p2"]["order"], ic)) + list(zip(U["upgrade_icons"]["order"], ug)):
        b = b0.copy(); b.alpha_composite(im, (2, 2)); parts.append((nm, up(b, 3)))
    blocks.append(("Command + upgrade icons on buttons  3x", strip(parts, maxw=2400, gap=12)))
    parts = [("resources", up(load(U["resource_icons_p2"]["file"]), 4))]
    for n in (1, 2, 3): parts.append((f"ghost {n}x{n} valid/invalid/warning", up(on(SAND, load(U[f"ghost_{n}x{n}"]["file"])), 1 if n > 1 else 2)))
    for k in ("wave_bell", "welt_edge_arrow", "wave_pips", "ground_chip_high", "ground_chip_low", "trench_meter", "gate_chips"):
        parts.append((k, up(load(U[k]["file"]), 4)))
    for k in ("minimap_naphtha_3x3", "minimap_sedge_3x3", "minimap_welt_3x3"): parts.append((k.replace("minimap_", "mm "), up(load(U[k]["file"]), 8)))
    blocks.append(("UI parts", strip(parts, maxw=2400)))
    parts = []
    for k in ("gaff_attack", "carbine_attack", "quill_threat", "mortar_deadzone", "sconce_attack", "sconce_upgraded_attack", "sconce_lamp_vision", "mortar_splash_preview", "pitch_pool_preview"):
        rk = "ring_" + k; im = load(U[rk]["file"]); s = 1 if im.width > 400 else 2
        parts.append((f"{k} R={U[rk].get('R_tiles', U[rk].get('radii_tiles'))}", up(on(SAND, im), s)))
    blocks.append(("Range rings S=1 (mortar_attack R 11.45 = 1042x523 not shown)", strip(parts, maxw=2400)))
    W = max(b.width for _, b in blocks) + 40; H = sum(b.height + 44 for _, b in blocks) + 60
    out = Image.new("RGBA", (W, H), BG); d = ImageDraw.Draw(out)
    label(d, (20, 14), "LANTERN LINE - Phase 2 art kit (Option B, palette_b) - contact sheet", True); y = 56
    for t, b in blocks:
        label(d, (20, y), t); out.alpha_composite(b, (20, y + 20)); y += b.height + 44
    out.save(os.path.join(PV, "contact_sheet_phase2.png")); return out

def gif_unit(aid, k=3, name=None):
    a = A[aid]; cw, ch = a["cell"]; anims = list(a["anims"].keys()); dirs8 = ["s", "se", "e", "ne", "n", "nw", "w", "sw"]
    out = []
    for t in range(24):
        im = Image.new("RGBA", (len(anims) * cw, 8 * ch), SAND)
        for c, an in enumerate(anims):
            i = a["anims"][an]; n, fps, loop = i["frames"], max(i["fps"], 2), i["loop"]
            f = int(t * fps / 12); f = f % n if loop else min(f % (n + 4), n - 1)
            for r, d in enumerate(dirs8):
                if i.get("rows") == 1 and r > 0: continue
                im.alpha_composite(fr(aid, an, d, f), (c * cw, r * ch))
        out.append(up(im, k).convert("P", palette=Image.ADAPTIVE))
    out[0].save(os.path.join(PV, f"{name or aid}_anims.gif"), save_all=True, append_images=out[1:], duration=83, loop=0, disposal=2)

def gifs2():
    for aid, k in (("gaff", 3), ("bug_quill", 3), ("bug_scute", 2), ("bug_scute_hardened", 2), ("mortar", 2), ("sconce", 1), ("sconce_hail", 1), ("sconce_lens", 1), ("sconce_pitch", 1)):
        gif_unit(aid, k)
    # rigger phase-2 states
    a = A["rigger"]; cw, ch = a["cell"]; an2 = [k for k, v in a["anims"].items() if v.get("phase") == 2]; out = []
    for t in range(24):
        im = Image.new("RGBA", (len(an2) * cw, 8 * ch), SAND)
        for c, an in enumerate(an2):
            i = a["anims"][an]; f = int(t * i["fps"] / 12) % i["frames"]
            for r, d in enumerate(["s", "se", "e", "ne", "n", "nw", "w", "sw"]): im.alpha_composite(fr("rigger", an, d, f), (c * cw, r * ch))
        out.append(up(im, 4).convert("P", palette=Image.ADAPTIVE))
    out[0].save(os.path.join(PV, "rigger_phase2_anims.gif"), save_all=True, append_images=out[1:], duration=83, loop=0, disposal=2)
    for aid in ("yard", "range", "pit", "billet"):
        a = A[aid]; seq = []
        for an in ("idle", "produce", "construction", "death"):
            if an not in a["anims"]: continue
            i = a["anims"][an]
            for f in range(i["frames"]): seq.append((fr(aid, an, f=f), {"idle": 500, "produce": 166, "construction": 400, "death": 125}[an]))
        imgs = [up(on(SAND, s), 2).convert("P", palette=Image.ADAPTIVE) for s, _ in seq]
        imgs[0].save(os.path.join(PV, f"{aid}_anims.gif"), save_all=True, append_images=imgs[1:], duration=[d for _, d in seq[:-1]] + [1000], loop=0, disposal=2)
    # welt + pitch pool + lens beam loops
    for aid, an in (("welt", "pulse"), ("fx_pitch_pool", "loop"), ("fx_mortar_boom", "play")):
        a = A[aid]; i = a["anims"][an]; fs = frames(i["file"], a["cell"])
        imgs = [up(on(SAND, f), 2).convert("P", palette=Image.ADAPTIVE) for f in fs]
        imgs[0].save(os.path.join(PV, f"{aid}_{an}.gif"), save_all=True, append_images=imgs[1:], duration=int(1000 / max(i["fps"], 1)), loop=0, disposal=2)

if __name__ == "__main__":
    contact2(); gifs2(); print("ok")
