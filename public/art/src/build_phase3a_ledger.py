"""Phase 3a addendum (phase3a-2): the Ledger (3x3 assay hall, approved by Ryan Dec 5 2026 7:19 PM PT). ADDITIVE + RERUNNABLE.
Writes ONLY new files: buildings/ledger/*, ui/icons/command_icons_phase3a_ledger.png, ui/minimap/minimap_ledger_3x3.png,
previews/contact_sheet_phase3a_ledger.png, previews/scene_phase3a_ledger_1x.png (+ ledger_anims.gif).
--manifest also appends the 'ledger' + 'ui_phase3a_ledger' entries (dropping any previous copy of those two ids only), and adds a README
section and rebuilds lantern_line_art_phase3a.zip. No other manifest entry and no existing PNG is touched.
Run:  cd art_final/src && python3 build_phase3a_ledger.py            (art + previews)
      cd art_final/src && python3 build_phase3a_ledger.py --manifest (also manifest + README + zip; do this after build_phase3a.py, never before)"""
import json, os, sys, random, zipfile
import numpy as np
from PIL import Image, ImageDraw
from common import *
import build_all as BA
from build_all import put
import ledger3 as LD
from previews import up, label, BG, PV
import previews2 as P2
from previews2 import load, frames, wpos, strip, on, SAND, PANEL

LEDGER_SIZE = {"footprint": [3, 3], "collision_radius": 1.5, "source": "balance_v2 §2 (3x3 structures r 1.5; Ledger / Pit / Yard / Range / Cairn class)"}
LORE = "Assay hall that gates Lens; research opens later."
ADDENDUM = "phase3a-2"
ICON_FILE = "ui/icons/command_icons_phase3a_ledger.png"; CHIP_FILE = "ui/minimap/minimap_ledger_3x3.png"
FRAME = {"idle": 2, "construction": 3, "death": 6}

def build_art():
    out = {}
    for anim, rows in LD.ledger_anims().items():
        n, fps, loop = LD.LEDGER_FPS[anim]; assert len(rows[0]) == n
        out[anim] = put(sheet(rows, LD.LEDGER_CELL), f"buildings/ledger/ledger_{anim}.png")
    put(sheet([[LD.icon_ledger()]], (24, 24)), ICON_FILE)
    put(LD.minimap_chip_ledger(), CHIP_FILE)
    return out

# ------------------------------------------------------------------ checks (binary alpha, palette, pick-clean, pivot)
def check_art():
    from scipy import ndimage
    rep = []
    for anim, n in FRAME.items():
        im = Image.open(os.path.join(ROOT, f"buildings/ledger/ledger_{anim}.png")).convert("RGBA")
        assert im.size == (LD.LEDGER_CELL[0] * n, LD.LEDGER_CELL[1]), (anim, im.size)
        BA.check_palette(im)                                           # palette_b only + binary alpha (asserts)
        for f in range(n):
            a = np.array(im.crop((f * 160, 0, f * 160 + 160, 168)))[..., 3]
            assert set(np.unique(a)) <= {0, 255}
            lab, k = ndimage.label(a > 0, structure=np.ones((3, 3)))
            ys, xs = np.where(a > 0)
            rep.append((anim, f, k, int(xs.min()), int(ys.min()), int(xs.max()), int(ys.max())))
            if anim != "death": assert k == 1, f"detached pixels on pickable frame {anim}/{f}: {k} components"
            else: assert k == 1 or f >= 2, (anim, f, k)
    return rep

# ------------------------------------------------------------------ previews
def ghost(im, tint, alpha=0.5):
    """placement ghost as the engine draws it: sprite blended 50% with a green/red wash, ~65% opaque"""
    a = np.array(im).astype(float); t = np.array(tint, float)
    rgb_ = a[..., :3] * (1 - alpha) + t * alpha; out = np.zeros_like(a); out[..., :3] = rgb_; out[..., 3] = np.where(a[..., 3] > 0, 170, 0)
    return Image.fromarray(out.astype(np.uint8), "RGBA")

def outline_1px(im, col=(230, 220, 196, 255)):
    a = np.array(im)[..., 3] > 0; o = np.zeros_like(a)
    o[1:, :] |= a[:-1, :]; o[:-1, :] |= a[1:, :]; o[:, 1:] |= a[:, :-1]; o[:, :-1] |= a[:, 1:]
    edge = o & ~a; out = Image.new("RGBA", im.size, (0, 0, 0, 0)); px = out.load()
    for y, x in zip(*np.where(edge)): px[int(x), int(y)] = col
    return out

def ledger_frames(anim): return frames(f"buildings/ledger/ledger_{anim}.png", LD.LEDGER_CELL)
A_ = lambda: P2.A

def scene_ledger():
    W, H = 1040, 600; im = Image.new("RGBA", (W, H), BG); rnd = random.Random(8); a = A_()
    TB = frames(a["tile_basin"]["file"], (64, 32)); ox, oy = 520, 150
    wp = lambda u, v: wpos(u, v, ox, oy)
    for j in range(-10, 22):
        for i in range(-10, 22):
            x, y = wp(i, j)
            if -64 < x < W + 64 and -32 < y < H + 32: im.alpha_composite(TB[0] if rnd.random() < .6 else TB[rnd.randint(1, 5)], (x - 32, y - 16))
    draws = []; ground = []
    def spr(u, v, img, piv, layer=1): x, y = wp(u, v); draws.append((y, layer, img, (x - piv[0], y - piv[1])))
    def gnd(u, v, img, piv): x, y = wp(u, v); ground.append((img, (x - piv[0], y - piv[1])))
    def fr_(aid, anim, f=0): i = a[aid]["anims"][anim]; return frames(i["file"], a[aid]["cell"])[f]
    gnd(3, 3, load(a["stake"]["apron"]["file"]), (128, 64)); spr(3, 3, fr_("stake", "idle"), a["stake"]["pivot"])
    vg = load(a["node_naphtha_vent"]["ground_p3"]["file"]); gnd(0.5, 7.5, vg, (64, 32)); spr(0.5, 7.5, fr_("derrick", "working", 1), a["derrick"]["pivot"])
    gnd(11, 8, load(a["expansion_site"]["file"]), (96, 48)); spr(11, 8, fr_("cairn", "idle", 1), a["cairn"]["pivot"])
    spr(6, 11, fr_("yard", "idle", 0), a["yard"]["pivot"])                                  # a Phase 2 3x3 for scale
    spr(9, 3.5, ledger_frames("idle")[1], LD.LEDGER_PIV)                                     # THE LEDGER (idle f1)
    for (u, v, d, f) in ((10.9, 5.3, "ne", 1), (7.3, 5.4, "n", 0)):
        spr(u, v, frames(a["rigger"]["anims"]["idle"]["file"], a["rigger"]["cell"], 0)[f], a["rigger"]["pivot"])
    # green / red ghost test (what the placement ghost looks like on sand): free site vs overlapping the Cairn
    g0 = ledger_frames("idle")[0]
    spr(15, 3, ghost(g0, (64, 224, 112)), LD.LEDGER_PIV, 2); spr(13, 7.5, ghost(g0, (255, 58, 58)), LD.LEDGER_PIV, 2)
    spr(16.2, 8.8, ghost(ledger_frames("construction")[0], (64, 224, 112)), LD.LEDGER_PIV, 2)
    for g, p in ground: im.alpha_composite(g, p)
    for _, _, g, p in sorted(draws, key=lambda t: (t[0], t[1])): im.alpha_composite(g, p)
    d = ImageDraw.Draw(im)
    label(d, (14, 10), "1x: Stake, Derrick, Cairn, Yard, LEDGER (right of Stake)  |  ghosts: green / red (overlaps Cairn) / build")
    return im

def contact_ledger(man_entry=None):
    blocks = []; sc = scene_ledger(); sc.save(os.path.join(PV, "scene_phase3a_ledger_1x.png"))
    # 1x strip: every state side by side on sand
    row1 = []
    for an, n in FRAME.items():
        row1.append((f"{an} {n}f", on(SAND, load(f"buildings/ledger/ledger_{an}.png"))))
    blocks.append(("ALL STATES at 1x (cell 160x168, pivot 80,120): idle 2@2 | construction 3 (state set) | death 6@8", strip(row1, maxw=3600)))
    cells = lambda an: ledger_frames(an)
    blocks.append(("idle f0 / f1 at 4x (f1: retort glow flips, shard glint, slit windows alternate)", strip([(f"idle f{i}", up(on(SAND, c), 4)) for i, c in enumerate(cells("idle"))], maxw=3600)))
    blocks.append(("construction cols 0/1/2 at 4x (0-33 / 33-66 / 66-100 % build progress)", strip([(f"construction col {i}", up(on(SAND, c), 4)) for i, c in enumerate(cells("construction"))], maxw=3600)))
    blocks.append(("death f0-f2 at 4x (6 frames @ 8 fps; debris, fire and smoke on death frames only)", strip([(f"death f{i}", up(on(SAND, c), 4)) for i, c in enumerate(cells("death")[:3])], maxw=3600)))
    blocks.append(("death f3-f5 at 4x", strip([(f"death f{i + 3}", up(on(SAND, c), 4)) for i, c in enumerate(cells("death")[3:])], maxw=3600)))
    # ghost + pick overlay row (1x and 4x)
    g0 = cells("idle")[0]; gp = [("solid 1x", on(SAND, g0)), ("green ghost 1x", on(SAND, ghost(g0, (64, 224, 112)))), ("red ghost 1x", on(SAND, ghost(g0, (255, 58, 58)))),
                                   ("1px alpha outline 1x", on(SAND, outline_1px(g0))), ("green ghost 4x", up(on(SAND, ghost(g0, (64, 224, 112))), 4)),
                                   ("red ghost + outline 4x", up(on(SAND, ghost(g0, (255, 58, 58), 0.5)), 4))]
    gp[-1] = (gp[-1][0], up(on(SAND, Image.alpha_composite(ghost(g0, (255, 58, 58)), outline_1px(g0))), 4))
    blocks.append(("GHOST / outline test: placement ghost = idle f0 tinted 50% (construction col 0 while building). Outline traces the outer silhouette only (single component, no interior holes)", strip(gp, maxw=3600)))
    padw = lambda im: (lambda b: (b.alpha_composite(im, (0, 0)), b)[1])(Image.new("RGBA", (max(im.width, 120), im.height), PANEL))
    ic = Image.open(os.path.join(ROOT, ICON_FILE)).convert("RGBA"); ch = Image.open(os.path.join(ROOT, CHIP_FILE)).convert("RGBA")
    blocks.append(("UI: build icon 24x24 (1x, 4x, 8x)  |  minimap chip 3x3 (1x, 8x, 16x)  |  vs Cairn / Derrick icons 1x",
                   strip([("icon 1x", padw(on(PANEL, ic))), ("icon 4x", padw(up(on(PANEL, ic), 4))), ("icon 8x", up(on(PANEL, ic), 8)), ("chip 1x", padw(on(PANEL, ch))), ("chip 8x", padw(up(on(PANEL, ch), 8))), ("chip 16x", padw(up(on(PANEL, ch), 16))),
                          ("derrick+cairn icons 4x", up(on(PANEL, load("ui/icons/command_icons_phase3a.png")), 4))], maxw=3600)))
    blocks.append(("In-situ scene (the 1x file previews/scene_phase3a_ledger_1x.png) shown 2x", up(sc, 2)))
    Wd = max(b.width for _, b in blocks) + 40; Hd = sum(b.height + 44 for _, b in blocks) + 60
    out = Image.new("RGBA", (Wd, Hd), BG); dr = ImageDraw.Draw(out)
    label(dr, (20, 14), "Lantern Line: Phase 3a addendum (phase3a-2): LEDGER, assay hall, 3x3 r1.5  |  palette_b, Option B  |  lore: " + LORE, big=True)
    y = 50
    for t, b in blocks: label(dr, (20, y), t); out.alpha_composite(b, (20, y + 20)); y += b.height + 44
    out.save(os.path.join(PV, "contact_sheet_phase3a_ledger.png")); return out

def gif_ledger():
    seq = []
    idle = ledger_frames("idle"); cons = ledger_frames("construction"); death = ledger_frames("death")
    for t in range(48):
        im = blank(160 * 3, 168); im.alpha_composite(idle[(t * 2 // 12) % 2], (0, 0)); im.alpha_composite(cons[min(2, t // 4)] if t < 12 else cons[2], (160, 0))
        d = min(5, t // 8); im.alpha_composite(death[d], (320, 0)); seq.append(up(on(SAND, im), 1).convert("P", palette=Image.ADAPTIVE))
    seq[0].save(os.path.join(PV, "ledger_anims.gif"), save_all=True, append_images=seq[1:], duration=83, loop=0, disposal=2)

# ------------------------------------------------------------------ manifest / README / zip
def ledger_entry(files):
    e = {"id": "ledger", "kind": "building", "cell": list(LD.LEDGER_CELL), "pivot": list(LD.LEDGER_PIV), "directions": ["s"], "mirror": False,
         "footprint": LEDGER_SIZE["footprint"], "collision_radius": LEDGER_SIZE["collision_radius"], "size_source": LEDGER_SIZE["source"],
         "anims": {
             "idle": {"file": files["idle"], "frames": 2, "fps": 2, "loop": True, "notes": "slow status blink: retort sight windows flip hot/ember, slit windows alternate, 2 px glint on the shard facet (f1); optic lens stays lit (no beacon, no halo)"},
             "construction": {"file": files["construction"], "frames": 3, "fps": 0, "loop": False, "state_set": "show col 0/1/2 at 0-33/33-66/66-100% build progress"},
             "death": {"file": files["death"], "frames": 6, "fps": 8, "loop": False}},
         "lore": LORE, "gates": "lens",
         "research": {"status": "opens in 3B (single-slot, 'Research busy')", "art": "no research / produce loop yet; add 'research' 4@6 in 3B only if Ryan approves (art_needs asks for one)"},
         "build": {"ghost": "3x3 ghost = tint idle f0 (or construction col 0 while building) green/red ~50%; no dedicated ghost sprite needed (see specialists/phase3a_art_delta.md); hover outline = alpha mask, single outer contour",
                   "icon": "ui_phase3a_ledger.parts.command_icon_ledger (24x24)", "minimap": "ui_phase3a_ledger.parts.minimap_ledger_3x3", "hotkey": "L (GDD build menu)"},
         "states_note": "no damaged / fog / locked sprites, same as Derrick and Cairn: the engine tints the idle frame for fog and uses the Stake/Yard HP-bar rule for damage. Debris, fire and smoke exist on death frames only.",
         "pick": "binary alpha, every non-death frame is one 8-connected component, no detached pixels; pivot = footprint centre (80,120); visual base ~38 px south of pivot (south half of the 3x3 diamond is 48).",
         "notes": ("pale-stone assay hall: peaked roof (ridge along v, gable end and an open bay face SW / +v, the lit front), one precursor shard on a brass-topped plinth in the bay "
                   "(#F4D8FF facets, wine cyst-stained base) behind a front bench with assay scales and sample trays, a sample hopper (sand ore) feeding the wall and a retort with sight windows "
                   "on the SE flank, a small yoked optic housing with a cyan lens disc on the ridge (hint at Lens tech). Silhouette: broad low gable + lens barrel, ~46 px tall at 1x, "
                   "about a quarter of the Stake's height and clearly different from the Cairn (square pad + stepped cairn + mast). No silos, no beacon bloom, no lamp-gold, no Sinter rust, no copper."),
         "apron_note": "apron decal = 192x96 footprint diamond (engine); model mass scaled 0.80 like the Yard/Cairn",
         "phase": 3, "addendum": ADDENDUM}
    return e

def ui_entry():
    return {"id": "ui_phase3a_ledger", "kind": "ui", "phase": 3, "addendum": ADDENDUM, "notes": "Phase 3a addendum UI parts for the Ledger; same rules as 'ui' (virtual px, integer scale).",
            "parts": {"command_icon_ledger": {"file": ICON_FILE, "cell": [24, 24], "order": ["ledger"], "cards": {"build_card_phase3a": ["ledger"], "ledger": ["salvage"]},
                                              "notes": "Build card key L; the Ledger card shows Salvage only until 3B research opens (Drills / Schemas)."},
                      "minimap_ledger_3x3": {"file": CHIP_FILE, "cell": [3, 3], "notes": "own 3x3 structure: team square + pearl-facet centre pixel"}}}

def update_manifest(files):
    p = os.path.join(ROOT, "manifest.json"); M = json.load(open(p))
    assert str(M["version"]).startswith("phase3a-2"), M["version"]
    M["assets"] = [a for a in M["assets"] if a.get("id") not in ("ledger", "ui_phase3a_ledger")]
    M["assets"] += [ledger_entry(files), ui_entry()]
    if "Ledger" not in M["version"]: M["version"] = M["version"] + " + Ledger addendum"
    with open(p, "w") as f: json.dump(M, f, indent=1)

README_MARK = "### Phase 3a addendum: Ledger"
README_TXT = f"""{README_MARK} (phase3a-2, Dec 5 2026, Ryan approved 7:19 PM PT)
Built by `src/build_phase3a_ledger.py` (art in `src/ledger3.py`, reusing the Cairn / Derrick helpers). Additive and rerunnable: it writes only new files, never touches an existing PNG, and replaces only its own two manifest entries. If `build_phase3a.py` is ever rerun (it drops every phase-3 entry it does not own), rerun this with `--manifest` afterwards. The Ledger PNGs are seeded, so a rerun is byte-identical.
- **ledger** (3x3, r1.5 from balance_v2, cell 160x168, pivot 80,120): a pale-stone assay hall with a peaked roof, one precursor shard on a plinth in the open bay (cyst-stained base), a front bench, a sample hopper and a retort on the SE flank, and a small optic housing on the ridge. It gates Lens; research opens in 3B.
  - Anims: idle 2@2, construction 3 (state set, 0-33 / 33-66 / 66-100 %), death 6@8. Same set as the Cairn minus the Cairn-only deposit flash. There is no research loop yet.
  - Ghost: tint idle f0 (construction col 0 while building). No dedicated ghost sprite. Every non-death frame is one solid blob with binary alpha (pick-clean); debris and smoke are on death frames only.
- **ui_phase3a_ledger**: 24x24 build icon (card key L) and a 3x3 minimap chip.
- Previews: `previews/contact_sheet_phase3a_ledger.png` (all states, 1x and 4x, ghost test), `previews/scene_phase3a_ledger_1x.png` (Ledger next to the Stake, Derrick, Cairn and Yard, plus green and red ghosts), `previews/ledger_anims.gif`.
"""

def update_readme():
    p = os.path.join(ROOT, "README.md"); s = open(p).read()
    if README_MARK in s: s = s[:s.index(README_MARK)].rstrip() + "\n\n"
    elif not s.endswith("\n"): s += "\n"
    else: s += "\n"
    open(p, "w").write(s + README_TXT)

def main():
    manifest = "--manifest" in sys.argv
    files = build_art(); rep = check_art()
    for r in rep: print("frame", r)
    P2.MAN = json.load(open(os.path.join(ROOT, "manifest.json"))); P2.A = {x["id"]: x for x in P2.MAN["assets"]}
    contact_ledger(); gif_ledger()
    print("art + previews ok; palette-checked sheets:", BA.check_count)
    if manifest:
        update_manifest(files); update_readme()
        import build_phase3a as B3; print(B3.zip_all())

if __name__ == "__main__":
    main()
