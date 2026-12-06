"""Phase 3a previews: in-situ 1x scene, contact_sheet_phase3a.png, GIFs. Reads the built sheets via manifest.json."""
import json, os, random
from PIL import Image, ImageDraw
from common import *
from previews import up, label, BG, PV
import previews2 as P2
from previews2 import load, frames, fr, wpos, strip, on, SAND, PANEL

def A(): return P2.A
def cells(aid, key):
    a = A()[aid]; info = a[key] if key in a else a["anims"][key]; return frames(info["file"], info.get("cell", a["cell"]))

def scene3a():
    W, H = 1040, 600; im = Image.new("RGBA", (W, H), BG); rnd = random.Random(8)
    TB = frames(A()["tile_basin"]["file"], (64, 32))
    ox, oy = 520, 150
    def wp(u, v): return wpos(u, v, ox, oy)
    for j in range(-10, 22):
        for i in range(-10, 22):
            x, y = wp(i, j)
            if -64 < x < W + 64 and -32 < y < H + 32: im.alpha_composite(TB[0] if rnd.random() < .6 else TB[rnd.randint(1, 5)], (x - 32, y - 16))
    draws = []; ground = []
    def spr(u, v, img, piv, layer=1): x, y = wp(u, v); draws.append((y, layer, img, (x - piv[0], y - piv[1])))
    def gnd(u, v, img, piv): x, y = wp(u, v); ground.append((img, (x - piv[0], y - piv[1])))
    a = A()
    # home: Stake + 2 vents (one tapped by a Derrick, one bare and re-crusting) + Hardpan outcrops
    gnd(3, 3, load(a["stake"]["apron"]["file"]), (128, 64)); spr(3, 3, fr("stake", "idle"), a["stake"]["pivot"])
    V = a["node_naphtha_vent"]; vg = load(V["ground_p3"]["file"])
    gnd(0.5, 7.5, vg, (64, 32)); spr(0.5, 7.5, fr("derrick", "working", f=1), a["derrick"]["pivot"])
    gnd(7.5, 0.5, vg, (64, 32)); spr(7.5, 0.5, cells("node_naphtha_vent", "states_p3")[4], V["cell"] and V["pivot"])
    spr(-1.5, 2.5, cells("node_hardpan_large", "states")[0], a["node_hardpan_large"]["pivot"])
    spr(-2, 5, cells("node_hardpan_small", "states")[1], a["node_hardpan_small"]["pivot"])
    spr(-0.2, 1.2, fr("rigger", "quarry", "nw", 1), a["rigger"]["pivot"]); spr(-0.7, 4.4, fr("rigger", "quarry", "w", 0), a["rigger"]["pivot"])
    spr(1.6, 4.3, fr("rigger", "carry_hardpan_move", "ne", 1), a["rigger"]["pivot"])
    for (u, v, d) in ((1.34 + 0.3, 7.59, "nw"), (0.59, 8.34 + 0.3, "ne"), (-0.03, 8.38 + 0.3, "n")): spr(u, v, fr("rigger", "mine", d, 1), a["rigger"]["pivot"])
    # expansion: a built Cairn on its site + seams + a third vent; a second, empty site with the decal + armed marker
    site = load(a["expansion_site"]["file"])
    gnd(11, 8, site, (96, 48)); spr(11, 8, fr("cairn", "idle", f=1), a["cairn"]["pivot"])
    seam = frames(a["node_sinter_seam"]["states"]["file"], a["node_sinter_seam"]["cell"])
    for k, (u, v) in enumerate(((14, 6), (14, 7), (14, 9), (13, 11), (11, 11.2), (9.5, 11))):
        spr(u, v, seam[0 if k < 4 else 1], a["node_sinter_seam"]["pivot"])
    gnd(8.5, 12.5, vg, (64, 32)); spr(8.5, 12.5, cells("node_naphtha_vent", "states_p3")[0], V["pivot"])
    spr(12.6, 9.6, fr("rigger", "carry_move", "nw", 2), a["rigger"]["pivot"])
    spr(9.9, 10.1, fr("rigger", "carry_hardpan_idle", "ne", 0), a["rigger"]["pivot"])
    gnd(15, 1, site, (96, 48)); gnd(15, 1, frames(a["expansion_site"]["marker"]["file"], (192, 96))[0], (96, 48))
    for g, p in ground: im.alpha_composite(g, p)
    for _, _, g, p in sorted(draws, key=lambda t: (t[0], t[1])): im.alpha_composite(g, p)
    return im

def contact3a():
    a = A(); blocks = []
    sc = scene3a(); sc.save(os.path.join(PV, "scene_phase3a_1x.png"))
    blocks.append(("In-situ 1x -> shown 2x: Stake with a Derrick working the home vent (3 Riggers), second home vent re-crusting, Hardpan outcrops being quarried, "
                   "Cairn on its expansion site with seams + vent, an empty site with its survey decal and the armed-ghost marker", up(sc, 2)))
    V = a["node_naphtha_vent"]
    parts = [("vent states_p3: full/half/low/dry/recrust  2x", up(on(SAND, load(V["states_p3"]["file"])), 2)),
             ("recrust  4x", up(on(SAND, cells("node_naphtha_vent", "states_p3")[4]), 4))]
    for st in ("half", "low", "recrust"): parts.append((f"idle_{st} 3f  2x", up(on(SAND, load(V["anims"][f"idle_{st}"]["file"])), 2)))
    parts.append(("ground_p3 decal 1x", on(SAND, load(V["ground_p3"]["file"]))))
    blocks.append(("(1) Naphtha vent, map-placeable: 2,500 stock, re-crust 220 s / 12% / cap 300; Phase 2 cols 0-3 unchanged", strip(parts, maxw=2400)))
    d = a["derrick"]
    parts = [(f"{an} {i['frames']}f@{i['fps']}  2x", up(on(SAND, load(i["file"])), 2)) for an, i in d["anims"].items()]
    blocks.append((f"(2) Derrick 2x2 cell {d['cell']} pivot {d['pivot']} r={d['collision_radius']} (balance_v2); sheets include the vent cone", strip(parts, maxw=2400)))
    seq = [cells("node_naphtha_vent", "states_p3")[0]]
    seq = [_pad(seq[0], d["cell"], V["pivot"], d["pivot"])] + [fr("derrick", "construction", f=k) for k in range(3)] + [fr("derrick", "idle"), fr("derrick", "working", f=2), fr("derrick", "idle_dry")] + \
          [fr("derrick", "death", f=k) for k in (2, 5)] + [_pad(cells("node_naphtha_vent", "states_p3")[3], d["cell"], V["pivot"], d["pivot"])]
    wp = Image.open(os.path.join(ROOT, a["ui_phase3a"]["parts"]["derrick_work_point"]["file"])).convert("RGBA")
    sel = fr("derrick", "idle").copy()
    for (x, y) in d["work_points"]["px"]: sel.alpha_composite(wp, (x - 4, y - 2))
    seq.append(sel)
    blocks.append(("Derrick-on-vent stack: free vent -> construction 3 -> idle -> working -> idle_dry (vent empty) -> death -> bare vent; last = selected with 3 work-point markers  4x",
                   strip([("", up(on(SAND, sheet([seq], d["cell"])), 4))], maxw=5000)))
    # Hardpan vs rocks vs Sinter
    hl, hs = load(a["node_hardpan_large"]["states"]["file"]), load(a["node_hardpan_small"]["states"]["file"])
    cmp_ = Image.new("RGBA", (128 * 4 + 64 * 4 + 128 + 64 + 48 + 60, 84), SAND); x = 0
    for im in cells("node_hardpan_large", "states") + cells("node_hardpan_small", "states") + [load(a["rock_large"]["file"]), load(a["rock_small"]["file"]),
                                                                                            frames(a["node_sinter_seam"]["states"]["file"], a["node_sinter_seam"]["cell"])[0]]:
        cmp_.alpha_composite(im, (x, 84 - im.height)); x += im.width + 6
    parts = [("Hardpan large untouched/cut1/cut2/quarried | small x4 | rock_large | rock_small | Sinter seam   1x", cmp_), ("same 2x", up(cmp_, 2))]
    blocks.append((f"(3) Hardpan outcrops (PROVISIONAL size: small 1x1 r0.5 cell 64x48 / large 2x2 r1.0 cell 128x80): cool slabs vs smooth rocks vs warm Sinter", strip(parts, maxw=3000)))
    blocks.append(("Hardpan large states  4x", strip([("", up(on(SAND, hl), 4))], maxw=3000)))
    r = a["rigger"]
    parts = [(f"{an} {i['frames']}f@{i['fps']}  3x", up(on(SAND, load(i["file"])), 3)) for an, i in r["anims"].items() if i.get("phase") == 3]
    blocks.append(("Rigger Phase 3a: quarry (spall on frame 1), carry_hardpan idle/move  (rows s/se/e/ne/n + mirror)", strip(parts, maxw=2400)))
    c = a["cairn"]
    parts = [(f"{an} {i['frames']}f  1x", on(SAND, load(i["file"]))) for an, i in c["anims"].items()]
    blocks.append((f"(4) Cairn 3x3 cell {c['cell']} pivot {c['pivot']} r={c['collision_radius']} (balance_v2)", strip(parts, maxw=2400)))
    vs = Image.new("RGBA", (208 + 160 + 160 + 24, 232), SAND)
    vs.alpha_composite(fr("stake", "idle"), (0, 0)); vs.alpha_composite(fr("cairn", "idle", f=0), (216, 64)); vs.alpha_composite(fr("yard", "idle"), (384, 64))
    blocks.append(("Not a Stake look-alike: Stake | Cairn | Yard (3x3 for scale)  2x", strip([("", up(vs, 2))], maxw=3000)))
    e = a["expansion_site"]; mk = frames(e["marker"]["file"], (192, 96))
    withc = load(e["file"]).copy(); withc.alpha_composite(fr("cairn", "idle"), (16, -72)) if False else None
    parts = [("expansion_site decal 2x", up(on(SAND, load(e["file"])), 2)), ("cairn_site_marker f0/f1 (armed ghost) 2x", up(on(SAND, sheet([mk], (192, 96))), 2))]
    blocks.append(("Expansion site: permanent survey decal + armed-ghost marker (192x96 pivot 96,48)", strip(parts, maxw=3000)))
    U = a["ui_phase3a"]["parts"]; L = lambda k: Image.open(os.path.join(ROOT, U[k]["file"])).convert("RGBA")
    parts = [("command icons derrick/cairn 4x", up(on(PANEL, L("command_icons_p3a")), 4)), ("resource hardpan 4x", up(on(PANEL, L("resource_icons_p3a")), 4)),
             ("minimap hardpan bar / cairn / derrick / empty site 8x", up(on(BG, _row([L(k) for k in ("minimap_hardpan_bar_3x1", "minimap_cairn_4x4", "minimap_derrick_2x2", "minimap_cairn_site_4x4")])), 8)),
             ("derrick work point 4x", up(on(SAND, L("derrick_work_point")), 4))]
    blocks.append(("UI Phase 3a", strip(parts, maxw=3000)))
    Wd = max(b.width for _, b in blocks) + 40; Hd = sum(b.height + 44 for _, b in blocks) + 60
    out = Image.new("RGBA", (Wd, Hd), BG); dr = ImageDraw.Draw(out)
    label(dr, (20, 14), "Lantern Line: Phase 3a art (D46): Naphtha vent placed, Derrick, Hardpan, Cairn + expansion site  |  palette_b, Option B", big=True)
    y = 50
    for t, b in blocks: label(dr, (20, y), t); out.alpha_composite(b, (20, y + 20)); y += b.height + 44
    out.save(os.path.join(PV, "contact_sheet_phase3a.png")); return out

def _row(ims, gap=3):
    o = Image.new("RGBA", (sum(i.width + gap for i in ims), max(i.height for i in ims)), (0, 0, 0, 0)); x = 0
    for i in ims: o.alpha_composite(i, (x, 0)); x += i.width + gap
    return o

def _pad(im, cell, piv_from, piv_to):
    o = blank(*cell); o.alpha_composite(im, (piv_to[0] - piv_from[0], piv_to[1] - piv_from[1])); return o

def gif(name, seq, k, ms=83):
    out = [up(on(SAND, f), k).convert("P", palette=Image.ADAPTIVE) for f in seq]
    out[0].save(os.path.join(PV, f"{name}.gif"), save_all=True, append_images=out[1:], duration=ms, loop=0, disposal=2)

def tl(aid, anims, ticks=24):
    """time-line strip: every anim of aid side by side, sampled at 12 ticks/s"""
    a = A()[aid]; cw, ch = a["cell"]; seq = []
    for t in range(ticks):
        im = blank(cw * len(anims), ch)
        for c, an in enumerate(anims):
            i = a["anims"][an]; n, fps, loop = i["frames"], max(i["fps"], 2), i["loop"]
            f = int(t * fps / 12); f = f % n if loop else min(f % (n + 4), n - 1)
            im.alpha_composite(fr(aid, an, "s", f), (c * cw, 0))
        seq.append(im)
    return seq

def gifs3a():
    gif("derrick_anims", tl("derrick", list(A()["derrick"]["anims"].keys()), 48), 2)
    gif("cairn_anims", tl("cairn", list(A()["cairn"]["anims"].keys()), 48), 1)
    V = A()["node_naphtha_vent"]; seq = []
    for t in range(24):
        im = blank(96 * 4, 64); x = 0
        for an in ("idle", "idle_half", "idle_low", "idle_recrust"):
            i = V["anims"][an]; f = int(t * i["fps"] / 12) % i["frames"]
            im.alpha_composite(frames(i["file"], V["cell"])[f], (x, 0)); x += 96
        seq.append(im)
    gif("node_naphtha_vent_p3_idles", seq, 3)
    hl = cells("node_hardpan_large", "states"); hs = cells("node_hardpan_small", "states"); seq = []
    for k in range(4):
        im = blank(128 + 64, 80); im.alpha_composite(hl[k], (0, 0)); im.alpha_composite(hs[k], (128, 16)); seq.append(im)
    gif("node_hardpan_states", seq, 3, ms=700)
    r = A()["rigger"]; an3 = [k for k, v in r["anims"].items() if v.get("phase") == 3]; seq = []
    for t in range(24):
        im = blank(len(an3) * 24, 8 * 32)
        for c, an in enumerate(an3):
            i = r["anims"][an]; f = int(t * i["fps"] / 12) % i["frames"]
            for rr, d in enumerate(["s", "se", "e", "ne", "n", "nw", "w", "sw"]): im.alpha_composite(fr("rigger", an, d, f), (c * 24, rr * 32))
        seq.append(im)
    gif("rigger_phase3a_anims", seq, 4)
    e = A()["expansion_site"]; mk = frames(e["marker"]["file"], (192, 96)); base = load(e["file"]); seq = []
    for k in range(2):
        im = base.copy(); im.alpha_composite(mk[k]); seq.append(im)
    gif("expansion_site_marker", seq, 2, ms=250)

def main():
    P2.MAN = json.load(open(os.path.join(ROOT, "manifest.json"))); P2.A = {x["id"]: x for x in P2.MAN["assets"]}
    contact3a(); gifs3a(); print("previews ok")
