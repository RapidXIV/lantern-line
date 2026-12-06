"""Phase 3a addendum: the FRAY swarm enemy (provisional name; alternates Fibril / Ravel; id 'bug_fray'; Ryan picks the final name at approval; D73, Ryan approved Dec 5 2026 7:50 PM PT). ADDITIVE + RERUNNABLE.
Writes ONLY new files: units/bug_fray/bug_fray_{idle,move,attack,death}.png and previews/{scene_phase3a_fray_1x,contact_sheet_phase3a_fray}.png + fray_anims.gif.
--manifest also replaces ONLY the 'bug_fray' manifest entry, appends ' + Fray addendum' to the version string once, replaces the README Fray block,
and writes lantern_line_art_phase3a_fray.zip (the addendum) and rebuilds lantern_line_art_phase3a.zip (the full set). No other manifest entry and no existing PNG is touched.
RERUN ORDER (anything that rewrites the manifest / README drops this addendum, so always finish with this script):
    1. build_phase3a.py            (drops every phase-3 entry it does not own, incl. ledger + bug_fray)
    2. build_phase3a_ledger.py --manifest   (its README step truncates everything from its own block onward, i.e. the Fray block)
    3. build_phase3a_fray.py --manifest  (LAST)
Run:  cd art_final/src && python3 build_phase3a_fray.py              (art + previews only)
      cd art_final/src && python3 build_phase3a_fray.py --manifest   (also manifest + README + both zips)"""
import json, os, sys, math, random, zipfile
import numpy as np
from PIL import Image, ImageDraw
from common import *
import build_all as BA
from build_all import put
import fray as BL
from previews import up, mir, label, BG, PV
import previews2 as P2
from previews2 import load, frames, wpos, strip, on, SAND, PANEL

ADDENDUM = "phase3a-fray"
COLLISION = {"collision_radius": 0.2, "source": "specialists/phase3a_balance_delta.md §7(b)2 (the balance doc still calls it Burrlet: HP 12, dmg 3, radius 0.2, speed 4.0, same cooldown / wind-up as the Burr; D73). §7 is itself PROVISIONAL (retune on playtest data)."}
ANIMS = ("idle", "move", "attack", "death")
NFR = {a: BL.FPS[a][0] for a in ANIMS}
FX = {"attack": "fx_burr_claw", "death": "fx_stain_burr"}

def build_art():
    A = BL.build(); out = {}
    for anim, rows in A.items():
        n, fps, loop = BL.FPS[anim]; assert all(len(r) == n for r in rows) and len(rows) == 5
        out[anim] = put(sheet(rows, BL.CELL), f"units/bug_fray/bug_fray_{anim}.png")
    return out

# ------------------------------------------------------------------ checks: palette_b, binary alpha, pick-clean, pivot, bounds
def check_art():
    from scipy import ndimage
    rep = {}
    for anim, n in NFR.items():
        im = Image.open(os.path.join(ROOT, f"units/bug_fray/bug_fray_{anim}.png")).convert("RGBA")
        assert im.size == (BL.CELL[0] * n, BL.CELL[1] * 5), (anim, im.size)
        BA.check_palette(im)                                    # palette_b only + binary alpha (asserts)
        for r, d in enumerate(DIRS):
            for f in range(n):
                a = np.array(im.crop((f * 12, r * 16, f * 12 + 12, r * 16 + 16)))[..., 3]
                assert set(np.unique(a)) <= {0, 255}
                lab, k = ndimage.label(a > 0, structure=np.ones((3, 3)))
                ys, xs = np.where(a > 0)
                assert xs.min() >= 0 and xs.max() < 12 and ys.min() >= 0 and ys.max() < 16
                if anim == "death" and f == 2: assert k >= 1                  # debris frame: splat + flecks
                else: assert k == 1, f"detached pixels on pickable frame {anim}/{d}/{f}: {k} components"
                rep[(anim, d, f)] = (k, int(xs.min()), int(ys.min()), int(xs.max()), int(ys.max()))
    # pivot must be inside the cell and the ground point sits below the lowest body pixel row of idle f0 (feet on the pivot row - 1)
    assert 0 <= BL.PIVOT[0] < 12 and 0 <= BL.PIVOT[1] < 16
    return rep

# ------------------------------------------------------------------ preview helpers
def bl_frames(anim, d="s"):
    flip = False
    if d not in DIRS: d, flip = {"sw": "se", "w": "e", "nw": "ne"}[d], True
    fr_ = frames(f"units/bug_fray/bug_fray_{anim}.png", BL.CELL, DIRS.index(d))
    return [mir(x) for x in fr_] if flip else fr_
def unit_fr(aid, anim, d, f=0): return P2.fr(aid, anim, d, f)

D8 = ["s", "se", "e", "ne", "n", "nw", "w", "sw"]
def facing8(dx, dy):
    """screen vector -> 8-way facing name (s = screen-down)"""
    ang = math.degrees(math.atan2(dx, dy)) % 360          # 0 = down, 90 = right (east), 180 = up
    return D8[int(((ang + 22.5) % 360) // 45)]

def poisson(rnd, n, cx, cy, rmax, dmin, stretch=1.0):
    pts = []; tries = 0
    while len(pts) < n and tries < 20000:
        tries += 1; r = rmax * math.sqrt(rnd.random()); t = rnd.random() * 6.2832
        p = (cx + r * math.cos(t), cy + r * math.sin(t) * stretch)
        if all((p[0]-q[0]) ** 2 + (p[1]-q[1]) ** 2 >= dmin * dmin for q in pts): pts.append(p)
    return pts

def draw_scene(W, H, clump, burrs, rnd_seed=8, carb=(), riggers=(), attackers=(), size_title=None, tiles_box=(-8, 24)):
    """clump / burrs: lists of (u, v); everything walks toward the Carbines at `target` (world u,v)."""
    im = Image.new("RGBA", (W, H), BG); rnd = random.Random(rnd_seed); a = P2.A
    TB = frames(a["tile_basin"]["file"], (64, 32)); ox, oy = W // 2, 110
    wp = lambda u, v: wpos(u, v, ox, oy)
    lo, hi = tiles_box
    for j in range(lo, hi):
        for i in range(lo, hi):
            x, y = wp(i, j)
            if -64 < x < W + 64 and -32 < y < H + 32: im.alpha_composite(TB[0] if rnd.random() < .6 else TB[rnd.randint(1, 5)], (x - 32, y - 16))
    draws = []
    def spr(u, v, img, piv): x, y = wp(u, v); draws.append((y, img, (x - piv[0], y - piv[1])))
    tgt = carb[len(carb) // 2] if carb else (0, 0)
    frnd = random.Random(3)
    for (u, v) in clump:
        x0, y0 = wp(u, v); x1, y1 = wp(*tgt); d = facing8(x1 - x0, y1 - y0)
        spr(u, v, bl_frames("move", d)[frnd.randrange(4)], BL.PIVOT)
    for (u, v) in attackers:
        x0, y0 = wp(u, v); x1, y1 = wp(*tgt); d = facing8(x1 - x0, y1 - y0)
        spr(u, v, bl_frames("attack", d)[1], BL.PIVOT)
    for (u, v) in burrs:
        x0, y0 = wp(u, v); x1, y1 = wp(*tgt); d = facing8(x1 - x0, y1 - y0)
        spr(u, v, unit_fr("bug_burr", "move", d, frnd.randrange(4)), a["bug_burr"]["pivot"])
    for (u, v) in carb:
        spr(u, v, unit_fr("carbine", "idle", "ne", 0), a["carbine"]["pivot"])
    for (u, v) in riggers:
        spr(u, v, unit_fr("rigger", "idle", "ne", 0), a["rigger"]["pivot"])
    for _, g, p in sorted(draws, key=lambda t: t[0]): im.alpha_composite(g, p)
    return im

def scene_fray():
    W, H = 1040, 600; rnd = random.Random(30)
    centres = poisson(rnd, 15, 10.6, 7.4, 1.9, 0.85)                     # 15 spawn PAIRS = 30 Frays (one Burr-sized cord frays into two tassels)
    clump = [q for (u, v) in centres for q in ((u - 0.16, v + 0.16), (u + 0.16, v - 0.16))]   # partners 0.45 tile apart (collision r 0.2, centres >= 0.4)
    burrs = poisson(random.Random(4), 6, 14.0, 7.0, 1.3, 0.8)            # several Burrs beside them
    carb = [(4.6, 5.2), (5.2, 6.2), (4.2, 6.4)]; riggers = [(3.2, 5.0)]
    im = draw_scene(W, H, clump, burrs, carb=carb, riggers=riggers, attackers=[(6.4, 5.9), (6.0, 6.7)])
    d = ImageDraw.Draw(im)
    label(d, (14, 10), "1x: 30 FRAYS as 15 spawn pairs (centre) beside 6 BURRS (right) vs 3 Carbines + Rigger")
    return im

def swarm_strip(n, seed, scale):
    """a W10-style clump of n Frays (in spawn pairs) at 1x on sand, shown at `scale`"""
    rnd = random.Random(seed); cs = poisson(rnd, n // 2, 0, 0, 2.5 * math.sqrt(n / 30), 0.8, stretch=0.8); pts = [q for (u, v) in cs for q in ((u - 0.16, v + 0.16), (u + 0.16, v - 0.16))]
    W, H = 340, 170; ox, oy = 170, 88
    im = Image.new("RGBA", (W, H), SAND); frnd = random.Random(seed + 1); draws = []
    for (u, v) in pts:
        x, y = round(ox + (u - v) * 32), round(oy + (u + v) * 16)
        draws.append((y, bl_frames("move", "se" if frnd.random() < .6 else frnd.choice(D8))[frnd.randrange(4)], (x - BL.PIVOT[0], y - BL.PIVOT[1])))
    for _, g, p in sorted(draws, key=lambda t: t[0]): im.alpha_composite(g, p)
    return up(im, scale), len(pts)

def sheet_view(anim, scale, mirrored=False):
    im = load(f"units/bug_fray/bug_fray_{anim}.png"); n = NFR[anim]
    rows = [bl_frames(anim, d) for d in (D8 if mirrored else DIRS)]
    out = Image.new("RGBA", (12 * n, 16 * len(rows)), SAND)
    for r, fr_ in enumerate(rows):
        for c, f in enumerate(fr_): out.alpha_composite(f, (c * 12, r * 16))
    return up(out, scale)

def contact_fray(rep):
    blocks = []; sc = scene_fray(); sc.save(os.path.join(PV, "scene_phase3a_fray_1x.png"))
    a = P2.A
    padw = lambda im: (lambda b: (b.alpha_composite(im, (0, 0)), b)[1])(Image.new("RGBA", (max(im.width, 120), im.height), PANEL))
    row1 = [(f"{an} {NFR[an]}f @{BL.FPS[an][1]}", padw(on(SAND, load(f"units/bug_fray/bug_fray_{an}.png")))) for an in ANIMS]
    blocks.append(("ALL SHEETS at 1x (cell 12x16, pivot 6,13; rows = s, se, e, ne, n; cols = frames; mirror flag draws sw / w / nw)", strip(row1, maxw=2400)))
    blocks.append(("ALL FACINGS x ANIMS at 4x (rows s, se, e, ne, n; death f2 is the only debris frame)", strip([(f"{an} ({NFR[an]}f)", sheet_view(an, 4)) for an in ANIMS], maxw=2400)))
    row = [(d, up(on(SAND, bl_frames("idle", d)[0]), 4)) for d in D8]
    blocks.append(("8 FACINGS at 4x (idle f0): s, se, e, ne, n + MIRRORED nw, w, sw (the NW rim light is baked into the 5 drawn rows; mirrored rows are lit from the NE, same as every Phase 1 mirror unit)", strip(row, maxw=2400)))
    row = [(f"{d}: Burr | Fray", up(on(SAND, (lambda b, c, g: (b.alpha_composite(c, (0, 0)), b.alpha_composite(g, (18, 4)), b)[2])(Image.new("RGBA", (32, 22), SAND), unit_fr("bug_burr", "idle", d, 0), bl_frames("idle", d)[0])), 4)) for d in DIRS]
    blocks.append(("BURR vs FRAY side by side at 4x (idle f0). Fray: a wound KNOT with a looped top cord and a rust bead on its front, and 6 trailing 1 px FILAMENTS as legs (they splay, whip and trail behind the travel direction); Burr: a plated body with 6 jointed legs and a head", strip(row, maxw=2400)))
    # scale reference at 1x and 4x: Rigger | Carbine | Burr | Fray
    refs = Image.new("RGBA", (150, 42), SAND); x = 4
    for aid in ("rigger", "carbine", "bug_burr"):
        f = unit_fr(aid, "idle", "s", 0); refs.alpha_composite(f, (x, 42 - f.height - 2)); x += f.width + 8
    f = bl_frames("idle", "s")[0]; refs.alpha_composite(f, (x, 42 - f.height - 2)); x += f.width + 8
    refs.alpha_composite(f, (x, 42 - f.height - 2)); refs.alpha_composite(unit_fr("bug_burr", "idle", "s", 0), (x + 12 + 4, 42 - 20 - 2))
    blocks.append(("SCALE: Rigger | Carbine | Burr | Fray (then Fray + Burr again) at 1x and 4x, all idle f0 facing s", strip([("1x", refs), ("4x", up(refs, 4))], maxw=2400)))
    row = []; counts = []
    for n, seed in ((30, 5), (46, 6), (60, 7)):
        im, k = swarm_strip(n, seed, 2); row.append((f"clump of {k} Frays (1x on sand, shown 2x)", im)); counts.append(k)
    blocks.append(("SWARM READABILITY: clumps of ~30 / ~46 / ~60 Frays (in spawn pairs), move frames, mixed facings (each body stays a separate dark-outlined blob)", strip(row, maxw=2400)))
    mix = [(f"{an} f{f}", up(on(SAND, bl_frames(an, "se")[f]), 8)) for an, fs in (("idle", 2), ("move", 4), ("attack", 3), ("death", 3)) for f in range(fs)]
    blocks.append(("se facing, every frame at 8x: idle 0-1, move 0-3, attack 0-2 (frame 1 = filaments lash forward, event frame), death 0-2", strip(mix, maxw=2400)))
    pal = sorted({"#%02X%02X%02X" % c[:3] for an in ANIMS for c in load(f"units/bug_fray/bug_fray_{an}.png").get_flattened_data() if c[3]})
    sw = Image.new("RGBA", (len(pal) * 34, 34), PANEL)
    for i, h in enumerate(pal): ImageDraw.Draw(sw).rectangle((i * 34 + 2, 2, i * 34 + 31, 31), fill=rgb(h) + (255,))
    blocks.append((f"PALETTE CHECK: {len(pal)} colours used, all in palette_b + palette_b_enemy_v2 (64); binary alpha; every walk / attack / idle frame = one 8-connected blob ({sum(1 for k in rep.values() if k[0]==1)} of {len(rep)} frames; the remaining {len(rep)-sum(1 for k in rep.values() if k[0]==1)} are the death-f2 debris frames, one per facing)", sw))
    blocks.append(("In-situ scene (the 1x file previews/scene_phase3a_fray_1x.png) shown 2x", up(sc, 2)))
    Wd = max(b.width for _, b in blocks) + 40; Hd = sum(b.height + 44 for _, b in blocks) + 60
    out = Image.new("RGBA", (Wd, Hd), BG); dr = ImageDraw.Draw(out)
    label(dr, (20, 14), "Lantern Line: Phase 3a addendum: FRAY (name final, D76), walking tassel of coral fibrin filaments, ~60% of a Burr, collision r 0.2 (Balance to confirm)  |  palette_b + enemy_v2, Option B", big=True)
    y = 50
    for t, b in blocks: label(dr, (20, y), t); out.alpha_composite(b, (20, y + 20)); y += b.height + 44
    out.save(os.path.join(PV, "contact_sheet_phase3a_fray.png")); return out

def gif_fray():
    """Fray (left of each pair) next to the Burr (right) at 4x; every anim at its manifest fps (14 fps base tick), facings s / se / e"""
    tick = 1000 // 14; seq = []; cols = ("idle", "move", "attack", "death")
    for t in range(56):
        im = Image.new("RGBA", (4 * 160, 3 * 88), SAND)
        for ci, an in enumerate(cols):
            n, fps, loop = BL.FPS[an]
            bn, bfps, bloop = {"idle": (2, 6, True), "move": (4, 14, True), "attack": (3, 14, False), "death": (3, 12, False)}[an]
            def idx(n, fps, loop):
                k = int(t * tick * fps / 1000) if an != "attack" and an != "death" else int((t % 28) * tick * fps / 1000)
                return k % n if loop else min(k, n - 1)
            for ri, d in enumerate(("s", "se", "e")):
                x = ci * 160; y = ri * 88
                im.alpha_composite(up(bl_frames(an, d)[idx(n, fps, loop)], 4), (x + 4, y + 4))
                im.alpha_composite(up(unit_fr("bug_burr", an, d, idx(bn, bfps, bloop)), 4), (x + 4 + 52 + 8, y + 4 - 0))
        seq.append(im.convert("P", palette=Image.ADAPTIVE))
    seq[0].save(os.path.join(PV, "fray_anims.gif"), save_all=True, append_images=seq[1:], duration=tick, loop=0, disposal=2)

# ------------------------------------------------------------------ manifest / README / zips
def fray_entry(files):
    e = {"id": "bug_fray", "kind": "enemy", "cell": list(BL.CELL), "pivot": list(BL.PIVOT), "directions": list(DIRS), "mirror": True,
         "footprint": None, "collision_radius": COLLISION["collision_radius"], "size_source": COLLISION["source"],
         "stats_ref": "D73 / phase3a_balance_delta.md §7 (the doc calls it Burrlet): HP 12, damage 3, speed 4.0, same cooldown and wind-up as the Burr; two Frays replace one Burr slot, spawned in pairs",
         "display_name": {"provisional": "Fray", "alternates": ["Fibril", "Ravel"], "note": "Ryan picks the name at approval; a rename = file names + this key"},
         "anims": {}, "mirror_map": dict(MIRROR_MAP)}
    for an in ANIMS:
        n, fps, loop = BL.FPS[an]; e["anims"][an] = {"file": files[an], "frames": n, "fps": fps, "loop": loop}
    e["anims"]["attack"]["event_frame"] = 1
    e["notes"] = ("Fray (provisional; alternates Fibril / Ravel), the swarm enemy. Lore: a walking tassel of loose fibrin filaments that never wound into a Burr's legs; one Burr-sized cord frays into two tassels, so they spawn in pairs. "
                  "Drawn as a small wound knot (6x5 px core with a wrap band, a looped top cord and a rust bead on the front, the Burr's head keratin) with 6 trailing 1 px filaments as legs that splay and whip while it scuttles, "
                  "sweep back behind the travel direction on the side views, tuck then lash forward on attack, and unravel into loose fibres on death. About 60% of a Burr: cell 12x16 / pivot 6,13 (Burr 16x20 / 8,17; ground point 3 px above the cell bottom in both), "
                  "knot 6x5, whole sprite 10-12 x 13 px vs the Burr's 16 x 12. Same 5 drawn facings + mirror flag, same anims, frame counts, fps and event frame as the Burr (idle 2@6, move 4@14, attack 3@14 loop=false event 1, death 3@12 loop=false). "
                  "Wine / rose palette_b family of the Burr (#6A1838 #B03A5C #E0607A #FFA0B0 + keratin), binary alpha. Pick-clean (D58/D60/D68): every idle / move / attack frame and death f0-f1 is ONE 8-connected blob (each filament starts inside the knot, no detached pixels); "
                  "death f2 holds the only debris (loose fibres on the ground, not pickable once dead). "
                  "FX reuse (no new FX drawn): spawn fx_burr_claw on attack frame 1 at the target (scale to ~0.75 if it overpowers a 12 px body); fx_stain_burr on death f2 is OPTIONAL at swarm counts (273 bodies at W10): use a smaller / shared stain or skip it and cap stains, engine call. "
                  "Spawn in pairs 0.45 tile apart (two bodies at collision_radius 0.2 do not overlap); the 28x28 px minimum click pad applies per body, so overlapping pads in a clump should resolve to the front-most (largest pivot y) body.")
    e["phase"] = 3; e["addendum"] = ADDENDUM
    return e
MIRROR_MAP = {"sw": "se", "w": "e", "nw": "ne"}

def update_manifest(files):
    p = os.path.join(ROOT, "manifest.json"); M = json.load(open(p))
    assert str(M["version"]).startswith("phase3a-2"), M["version"]
    M["assets"] = [a for a in M["assets"] if a.get("id") != "bug_fray"]
    M["assets"].append(fray_entry(files))
    if "Fray addendum" not in M["version"]: M["version"] = M["version"] + " + Fray addendum"
    with open(p, "w") as f: json.dump(M, f, indent=1)

README_MARK = "### Phase 3a addendum: Fray"
README_TXT = f"""{README_MARK} (swarm enemy, id `bug_fray`, provisional name Fray, alternates Fibril / Ravel; D73, Ryan approved Dec 5 2026 7:50 PM PT; Ryan picks the final name at art approval)
Built by `src/build_phase3a_fray.py` (art in `src/fray.py`, same grid, palette and facing rules as `src/burr.py`). Additive and rerunnable: it writes only `units/bug_fray/*` and its own previews, replaces only the `bug_fray` manifest entry, appends ` + Fray addendum` to the version string once, and never touches an existing PNG. The PNGs are deterministic, so a rerun is byte-identical. A rename = rename the files and the manifest key.
**Rerun order** (anything that rewrites the manifest drops this entry; this script goes LAST): `build_phase3a.py` (drops every phase-3 entry it does not own) -> `build_phase3a_ledger.py --manifest` (its README step truncates from its own block onward, which removes this block) -> `build_phase3a_fray.py --manifest`.
- **bug_fray** (kind enemy, cell 12x16, pivot 6,13, phase 3, addendum `{ADDENDUM}`): 5 drawn facings (s, se, e, ne, n) + mirror flag (sw / w / nw), same anims, frame counts, fps and event frame as the Burr: idle 2@6, move 4@14, attack 3@14 (loop false, event frame 1), death 3@12 (loop false). Files `units/bug_fray/bug_fray_<anim>.png`, rows = facings, cols = frames.
  - Look (Lore): not a small Burr but a walking tassel of loose fibrin filaments that never wound into a Burr's legs. A wound knot with a looped top cord and a rust bead on its front, and 6 trailing 1 px filaments as legs that splay and whip when it scuttles, tuck and lash on attack, and unravel into loose fibres on death. One Burr-sized cord frays into two tassels, so they spawn in pairs. Same wine / rose palette_b family as the Burr.
  - Size: ~60% of a Burr. Knot 6x5 px, whole sprite 10-12 x 13 px vs the Burr's 16 x 12. Ground point = footprint centre = pivot (6,13), same 3 px above the cell bottom as the Burr.
  - Collision: radius 0.2 (balance delta section 7, which is itself PROVISIONAL and still calls it Burrlet), no footprint. HP 12, damage 3, speed 4.0, two per Burr slot (D73). Collision never derives from sprite size.
  - Picking: binary alpha, every idle / move / attack frame (and death f0-f1) is one solid 8-connected blob, filaments always start inside the knot; debris (loose fibres) is on death f2 only (not pickable once dead).
  - FX: reuses `fx_burr_claw` (attack f1) and optionally `fx_stain_burr` (death f2). No new FX drawn. At swarm counts the engine should shrink or share the stain.
- Previews: `previews/scene_phase3a_fray_1x.png` (30 Frays as 15 spawn pairs next to 6 Burrs, 3 Carbines, 1 Rigger), `previews/contact_sheet_phase3a_fray.png` (all facings and anims at 1x / 4x, Burr vs Fray, scale row, 30 / 46 / 60 clumps, palette check), `previews/fray_anims.gif`.
- Zips: `lantern_line_art_phase3a_fray.zip` (the addendum: Fray PNGs, source, manifest, README, previews) and the full `lantern_line_art_phase3a.zip` (rebuilt).
"""

def update_readme():
    p = os.path.join(ROOT, "README.md"); s = open(p).read()
    if README_MARK in s: s = s[:s.index(README_MARK)].rstrip() + "\n\n"
    elif not s.endswith("\n"): s += "\n\n"
    else: s += "\n"
    open(p, "w").write(s + README_TXT)

def zip_addendum():
    out = os.path.join(ROOT, "lantern_line_art_phase3a_fray.zip")
    names = ["manifest.json", "README.md", "src/fray.py", "src/build_phase3a_fray.py", "previews/scene_phase3a_fray_1x.png",
             "previews/contact_sheet_phase3a_fray.png", "previews/fray_anims.gif"] + [f"units/bug_fray/bug_fray_{a}.png" for a in ANIMS]
    with zipfile.ZipFile(out, "w", zipfile.ZIP_DEFLATED) as z:
        for n in sorted(names, key=lambda s: (s.count("/"), s)): z.write(os.path.join(ROOT, n), n)
    return out

def main():
    manifest = "--manifest" in sys.argv
    files = build_art(); rep = check_art()
    print("frames checked:", len(rep), "(one blob each except death f2 debris)")
    contact_fray(rep); gif_fray()
    print("art + previews ok; palette-checked sheets:", BA.check_count)
    if manifest:
        update_manifest(files); update_readme()
        import build_phase3a as B3
        print(zip_addendum()); print(B3.zip_all())
        zip_addendum()          # again after the full zip so the addendum carries the final manifest / README (identical content)

if __name__ == "__main__":
    main()
