"""Phase 3B slice 1 (D84 candidate -> D86 PROMOTED live). ADDITIVE + RERUNNABLE.
Items: Common Pearl + Mother-pearl (+ 6x10 carry glyph overlay), Granuloma R1 / R2 / R3, Ashlar (16-mask autotile, damaged, death; D86: 20 px tall),
and the D86 extras: command icons (Ashlar, Reface, Drop), resource icons (Pearl, Mother-pearl), minimap chips, the dropped Mother-pearl ground highlight,
Ashlar Gate jambs (gate_ashlar_u / gate_ashlar_v).
Writes ONLY new files at their live paths:
  tiles/pearl/*, units/overlays/*, buildings/granuloma/*, buildings/ashlar/*, buildings/gate/gate_ashlar_*, ui/icons/*_phase3b.png, ui/minimap/minimap_{granuloma,pearl,carrier,ashlar}*,
  previews/{contact_sheet_phase3b_slice1, scene_phase3b_slice1_1x}.png + previews/phase3b_slice1_*.gif
Rewrites exactly two existing files, on purpose: manifest.json (phase3a-3 archived to archive/manifest_phase3a_3.json; phase3b-1 archived to archive/manifest_phase3b_1.json -> phase3b-2) and README.md (D86 + Gate-band block).
phase3b-2 (UI/UX, provisional): Ashlar Gate rest band dimmed to #08506A in every door state and toggle; pillars untrimmed; Phase 2 Gate untouched.
Creates lantern_line_art_phase3b_slice1.zip (delta) and lantern_line_art_phase3b.zip (full kit). lantern_line_art_phase3a.zip is never touched.
It never overwrites a pre-existing live PNG (asserted by SHA-256 before / after).
Run:  cd art_final/src && python3 build_phase3b_slice1.py"""
import json, os, sys, math, random, zipfile, hashlib, copy, shutil
import numpy as np
from PIL import Image, ImageDraw
from common import *
import slice1_art as S
import slice1_extras as X
from previews import up, mir, label, BG, PV
import previews2 as P2
from previews2 import load, frames, wpos, on, SAND, PANEL
from previews2 import strip as _strip
def strip(parts, **kw):
    out = []
    for t, p in parts:
        w = len(t) * 9 + 12
        if p.width < w: q = blank(w, p.height); q.alpha_composite(p); p = q
        out.append((t, p))
    return _strip(out, **kw)

ARCH = os.path.join(ROOT, "archive"); BASE_MANIFEST = os.path.join(ARCH, "manifest_phase3a_3.json")
VERSION = "phase3b-2 (phase3b-1 + Ashlar Gate rest band dimmed to #08506A tc-shadow (~42% value) in all door states and toggle; lock still the brass pip, no extra tint; pillars untrimmed; UI/UX review Dec 5 2026 PT, provisional)"
ZIP = os.path.join(ROOT, "lantern_line_art_phase3b_slice1.zip"); ZIP_FULL = os.path.join(ROOT, "lantern_line_art_phase3b.zip")
CARRIERS = ("rigger", "gaff", "carbine")
CARRY_ANIMS = ("idle", "move")
MIRROR = {"sw": "se", "w": "e", "nw": "ne"}
FILES = {}
check_count = 0

def put(img, rel):
    p = os.path.join(ROOT, rel); os.makedirs(os.path.dirname(p), exist_ok=True); img.save(p); FILES[rel] = p; return rel

# ------------------------------------------------------------------ live snapshot (SHA-256)
OWN_PREFIX = ("tiles/pearl/", "units/overlays/", "buildings/granuloma/", "buildings/ashlar/", "buildings/gate/gate_ashlar_", "ui/icons/command_icons_phase3b", "ui/icons/resource_icons_phase3b",
              "ui/minimap/minimap_granuloma", "ui/minimap/minimap_pearl", "ui/minimap/minimap_carrier", "ui/minimap/minimap_ashlar", "archive/", "candidates/phase3b_slice1/",
              "lantern_line_art_phase3b", "tiles/pearl_highlight")
INTENDED = ("manifest.json", "README.md")
def live_hashes():
    """SHA-256 of every pre-existing live file, minus this slice's own outputs (and the two intended rewrites)"""
    out = {}
    for dp, dn, fn in os.walk(ROOT):
        if "__pycache__" in dp: continue
        for f in fn:
            p = os.path.join(dp, f); rel = os.path.relpath(p, ROOT)
            if rel.startswith(OWN_PREFIX) or rel in INTENDED or "phase3b_slice1" in f or "ashlar_gate_band_before_after" in f: continue
            out[rel] = hashlib.sha256(open(p, "rb").read()).hexdigest()
    return out

# ------------------------------------------------------------------ art
def build_art():
    R = {}
    for kind in ("common", "mother"):
        R[f"pearl_{kind}"] = put(sheet([[S.pearl(kind, 0), S.pearl(kind, 1)]], S.PEARL[kind]["cell"]), f"tiles/pearl/pearl_{kind}_idle.png")
    R["glyph"] = put(sheet([[S.carry_glyph(0), S.carry_glyph(1)]], (6, 10)), "units/overlays/pearl_carry_glyph.png")
    for t in (1, 2, 3):
        for anim, rows in S.granuloma_anims(t).items():
            n, fps, loop = S.GR_FPS[anim]; assert len(rows[0]) == n
            R[f"gr{t}_{anim}"] = put(sheet(rows, S.GR[t]["cell"]), f"buildings/granuloma/granuloma_r{t}_{anim}.png")
    for k, rows in S.ashlar_sheets().items():
        R[f"ashlar_{k}"] = put(sheet(rows, S.A_CELL), f"buildings/ashlar/ashlar_{k}.png")
    # D86 extras
    put(sheet([[X.icon_ashlar(), X.icon_reface(), X.icon_drop()]], (24, 24)), "ui/icons/command_icons_phase3b.png")
    put(sheet([[X.res_pearl(), X.res_mother()]], (12, 12)), "ui/icons/resource_icons_phase3b.png")
    for t in (1, 2, 3): put(X.mm_granuloma(t), f"ui/minimap/minimap_granuloma_r{t}_{t + 1 if t < 3 else 4}x{t + 1 if t < 3 else 4}.png")
    put(X.mm_pearl_common(), "ui/minimap/minimap_pearl_common_1x1.png"); put(X.mm_pearl_mother(), "ui/minimap/minimap_pearl_mother_2x2.png")
    put(X.mm_carrier_ring(), "ui/minimap/minimap_carrier_ring_3x3.png"); put(X.mm_ashlar(), "ui/minimap/minimap_ashlar_1x1.png")
    put(sheet([[X.pearl_highlight(0), X.pearl_highlight(1)]], X.HL_CELL), "tiles/pearl/pearl_drop_highlight.png")
    for ax in ("u", "v"):
        G = X.gate_ashlar_sheets(ax)
        put(sheet(G["states"], (64, 48)), f"buildings/gate/gate_ashlar_{ax}_states.png"); put(sheet(G["toggle"], (64, 48)), f"buildings/gate/gate_ashlar_{ax}_toggle.png")
    return R

# ------------------------------------------------------------------ checks: palette (64), binary alpha, pick-clean, pivots
def check_art():
    global check_count
    from scipy import ndimage
    rep = []; used = {}
    def chk(rel, cell, n_rows, n_cols, allow_multi=lambda r, f: False, name=None):
        global check_count
        im = Image.open(os.path.join(ROOT, rel)).convert("RGBA")
        assert im.size == (cell[0] * n_cols, cell[1] * n_rows), (rel, im.size)
        check_palette(im); check_count += 1
        a_all = np.array(im)
        cols = {"#%02X%02X%02X" % tuple(c) for c in a_all[a_all[..., 3] > 0][:, :3]}
        used[name or rel] = sorted(cols)
        for r in range(n_rows):
            for f in range(n_cols):
                a = a_all[r * cell[1]:(r + 1) * cell[1], f * cell[0]:(f + 1) * cell[0], 3]
                assert set(np.unique(a)) <= {0, 255}, rel
                lab, k = ndimage.label(a > 0, structure=np.ones((3, 3)))
                sizes = ndimage.sum(np.ones_like(a), lab, range(1, k + 1)) if k else []
                if not allow_multi(r, f): assert k == 1, f"detached pixels on pickable frame {rel} r{r} f{f}: {k} components {list(sizes)}"
                ys, xs = np.where(a > 0)
                rep.append((rel, r, f, k, int(xs.min()), int(ys.min()), int(xs.max()), int(ys.max())))
    for kind in ("common", "mother"): chk(f"tiles/pearl/pearl_{kind}_idle.png", S.PEARL[kind]["cell"], 1, 2)
    chk("units/overlays/pearl_carry_glyph.png", (6, 10), 1, 2)
    for t in (1, 2, 3):
        chk(f"buildings/granuloma/granuloma_r{t}_idle.png", S.GR[t]["cell"], 1, 2)
        chk(f"buildings/granuloma/granuloma_r{t}_hurt.png", S.GR[t]["cell"], 1, 2)
        chk(f"buildings/granuloma/granuloma_r{t}_crack.png", S.GR[t]["cell"], 1, 6, allow_multi=lambda r, f: f >= 2)
    chk("buildings/ashlar/ashlar_autotile.png", S.A_CELL, 1, 16)
    chk("buildings/ashlar/ashlar_damaged.png", S.A_CELL, 1, 16)
    chk("buildings/ashlar/ashlar_death.png", S.A_CELL, 1, 3, allow_multi=lambda r, f: f >= 1)
    for ax in ("u", "v"):
        chk(f"buildings/gate/gate_ashlar_{ax}_states.png", (64, 48), 1, 3); chk(f"buildings/gate/gate_ashlar_{ax}_toggle.png", (64, 48), 1, 4)
    chk("tiles/pearl/pearl_drop_highlight.png", X.HL_CELL, 1, 2, allow_multi=lambda r, f: True)        # non-pickable ground decal: dashes are separate on purpose
    # icons + chips: palette + binary alpha only (not click targets)
    for rel in ("ui/icons/command_icons_phase3b.png", "ui/icons/resource_icons_phase3b.png") + tuple(sorted(r_ for r_ in FILES if r_.startswith("ui/minimap/"))):
        im = Image.open(os.path.join(ROOT, rel)).convert("RGBA"); check_palette(im); check_count += 1
        a_all = np.array(im); used[rel] = sorted({"#%02X%02X%02X" % tuple(c) for c in a_all[a_all[..., 3] > 0][:, :3]})
        assert set(np.unique(a_all[..., 3])) <= {0, 255}
    for rel, n in (("ui/icons/command_icons_phase3b.png", 3), ("ui/icons/resource_icons_phase3b.png", 2)):
        im = Image.open(os.path.join(ROOT, rel)); assert im.size == ((24 if "command" in rel else 12) * n, 24 if "command" in rel else 12)
    # pivots: footprint centre for structures (pivot pixel must sit inside the drawn mass footprint / ground contact for pickups)
    for kind in ("common", "mother"):
        im = S.pearl(kind); cx, by = S.PEARL[kind]["piv"]; a = np.array(im)[..., 3]
        ys, xs = np.where(a > 0)
        assert a[by, cx] == 255 and ys.max() - by <= 5 and abs((xs.min() + xs.max()) / 2 - cx) <= 1, (kind, "pivot not at the cyst-foot centre")
    for t in (1, 2, 3):
        a = np.array(S.granuloma(t))[..., 3]; px_, py_ = S.GR[t]["piv"]; assert a[py_, px_] == 255
    a = np.array(S.ashlar(0))[..., 3]; assert a[S.A_PIV[1], S.A_PIV[0]] == 255
    return rep, used

# ------------------------------------------------------------------ carry glyph offsets (per unit, anim, facing, frame)
LAYER = {"s": "behind", "se": "behind", "e": "behind", "ne": "front", "n": "front"}
def glyph_offsets():
    """top-left of the 6x10 glyph in the carrier's cell coords, per frame (follows the head/torso bob of each frame).
    'behind' = draw the glyph before the unit sprite (it peeks over the shoulder), 'front' = after (back toward the camera)."""
    out = {}
    for uid in CARRIERS:
        a = P2.A[uid]; cw, ch = a["cell"]; out[uid] = {}
        for an in CARRY_ANIMS:
            info = a["anims"][an]; out[uid][an] = {}
            for d in DIRS:
                fl = frames(info["file"], a["cell"], DIRS.index(d)); lst = []
                for im in fl:
                    al = np.array(im)[..., 3] > 0; ys, xs = np.where(al); top = int(ys.min())
                    band = al[top:top + 10]; bx = np.where(band.any(0))[0]; cx = int(round((bx.min() + bx.max()) / 2))
                    dx, dy = {"s": (-1, -4), "se": (-5, -2), "e": (-7, 1), "ne": (-6, 3), "n": (-3, 3)}[d]
                    lst.append([cx + dx, top + dy])
                out[uid][an][d] = lst
            for md, src in MIRROR.items():          # mirrored rows: x' = cell_w - x - 6
                out[uid][an][md] = [[cw - x - 6, y] for x, y in out[uid][an][src]]
    return out

def carrier(uid, an, d, f, offs, gf=0):
    a = P2.A[uid]; im = P2.fr(uid, an, d, f)
    g = S.carry_glyph(gf); x, y = offs[uid][an][d][f]; lay = LAYER[MIRROR.get(d, d)]
    out = blank(*a["cell"])
    if lay == "behind": out.alpha_composite(g, (x, y)) if x >= 0 and y >= 0 else _paste(out, g, x, y); out.alpha_composite(im)
    else: out.alpha_composite(im); _paste(out, g, x, y)
    return out
def _paste(dst, src, x, y):
    tmp = blank(*dst.size); tmp.paste(src, (x, y), src); dst.alpha_composite(tmp)

# ------------------------------------------------------------------ preview helpers
def ghost(im, tint, alpha=0.5):
    a = np.array(im).astype(float); t = np.array(tint, float)
    out = np.zeros_like(a); out[..., :3] = a[..., :3] * (1 - alpha) + t * alpha; out[..., 3] = np.where(a[..., 3] > 0, 170, 0)
    return Image.fromarray(out.astype(np.uint8), "RGBA")
def fog(im):
    """fog-ghost preview: frozen last-seen sprite graded like explored terrain (engine tint; approximation for review)"""
    a = np.array(im).astype(float); g = a[..., :3].mean(-1, keepdims=True)
    rgb_ = (a[..., :3] * 0.5 + g * 0.5) * 0.55 + np.array([14, 16, 32]) * 0.45
    out = a.copy(); out[..., :3] = rgb_; return Image.fromarray(out.astype(np.uint8), "RGBA")
def outline_1px(im, col=(230, 220, 196, 255)):
    a = np.array(im)[..., 3] > 0; o = np.zeros_like(a)
    o[1:] |= a[:-1]; o[:-1] |= a[1:]; o[:, 1:] |= a[:, :-1]; o[:, :-1] |= a[:, 1:]; o &= ~a
    from scipy import ndimage
    filled = ndimage.binary_fill_holes(a); o &= ~filled
    out = im.copy(); px = out.load()
    for y, x in zip(*np.where(o)): px[int(x), int(y)] = col
    return out
def row(ims, gap=4):
    o = blank(sum(i.width + gap for i in ims) - gap, max(i.height for i in ims)); x = 0
    for i in ims: o.alpha_composite(i, (x, 0)); x += i.width + gap
    return o
def fr_of(rel, cell, row_=0): return frames_c(rel, cell, row_)
def frames_c(rel, cell, row_=0):
    im = Image.open(os.path.join(ROOT, rel)).convert("RGBA"); w, h = cell; n = im.width // w
    return [im.crop((i * w, row_ * h, (i + 1) * w, (row_ + 1) * h)) for i in range(n)]
SEDGE = None
def sedge_tile_bg(w, h):
    """backdrop of Sedge-ish ground for the readability check: tile the basin tile variants, then overlay a node_sedge clump if present"""
    im = Image.new("RGBA", (w, h), (120, 104, 60, 255)); return im

def gran_frames(t, anim): return frames_c(f"buildings/granuloma/granuloma_r{t}_{anim}.png", S.GR[t]["cell"])

# ------------------------------------------------------------------ contact sheet
def contact(used):
    offs = glyph_offsets(); parts1 = []; d4 = []
    pc = frames_c("tiles/pearl/pearl_common_idle.png", (16, 20)); pm = frames_c("tiles/pearl/pearl_mother_idle.png", (24, 28)); gl = frames_c("units/overlays/pearl_carry_glyph.png", (6, 10))
    def bgs(im, k=1):
        return row([on(SAND, up(im, k)), on((120, 104, 60, 255), up(im, k)), on(PANEL, up(im, k))], 2)
    sec = []
    sec.append(("PEARLS 1x (sand / dark sand / panel): common f0 f1 | mother f0 f1 | carry glyph f0 f1", row([bgs(row(pc + pm + gl, 3))])))
    sec.append(("PEARLS 4x", on(SAND, up(row(pc + pm + gl, 3), 4))))
    sec.append(("pivot (red px) + mother 28x28 pick pad (cyan) + fog ghost", on(SAND, up(row([_piv(pc[0], S.PEARL["common"]["piv"]), _piv(pm[0], S.PEARL["mother"]["piv"], pad=True), fog(pc[0]), fog(pm[0])], 10), 4))))
    # carriers with the glyph, 8 facings, idle f0 + move f1
    lines = []
    for uid in CARRIERS:
        ims = [carrier(uid, "idle", d, 0, offs) for d in ["s", "se", "e", "ne", "n", "nw", "w", "sw"]] + [carrier(uid, "move", d, 1, offs) for d in ["s", "e", "n", "w"]]
        lines.append(row(ims, 2))
    car = row([on(SAND, row([l], 0)) for l in lines], 8)
    sec.append(("CARRY GLYPH on Rigger / Gaff / Carbine (existing sheets, overlay only): idle s se e ne n nw w sw + move f1 s e n w, 1x", on(SAND, row(lines, 10))))
    sec.append(("same, 3x", on(SAND, up(row(lines, 10), 3))))
    # granulomas
    for t in (1, 2, 3):
        idle, hurt, crack = gran_frames(t, "idle"), gran_frames(t, "hurt"), gran_frames(t, "crack")
        sec.append((f"GRANULOMA R{t} 1x: idle 2@2 | hurt 2@12 | crack 6@8 (f5 = remains, pickup spawns at socket)", on(SAND, row(idle + [blank(6, 4)] + hurt + [blank(6, 4)] + crack, 2))))
    for t in (1, 2, 3):
        idle, hurt, crack = gran_frames(t, "idle"), gran_frames(t, "hurt"), gran_frames(t, "crack")
        sec.append((f"GRANULOMA R{t} 4x: idle f0 f1, hurt f0 f1", on(SAND, up(row(idle + hurt, 2), 4))))
        sec.append((f"GRANULOMA R{t} 4x: crack f0-f5", on(SAND, up(row(crack, 2), 4))))
    # ghosts / outlines / fog for granulomas
    gg = []
    for t in (1, 2, 3):
        i0 = gran_frames(t, "idle")[0]; c5 = gran_frames(t, "crack")[5]
        sock = S.socket_px(t); c5p = c5.copy(); pk = (pc[0] if t < 3 else pm[0]); pv = S.PEARL["common" if t < 3 else "mother"]["piv"]
        c5p.alpha_composite(pk, (sock[0] - pv[0], sock[1] - pv[1]))
        gg += [ghost(i0, (64, 224, 112)), ghost(i0, (255, 58, 58)), outline_1px(i0), fog(i0), fog(c5), c5p]
    sec.append(("GRANULOMA ghost tests 1x (per tier): map-tool green / red tint | hover outer contour | fog: intact (idle f0) | fog: cracked (crack f5) | crack f5 + freed pickup at socket", on(SAND, row(gg, 3))))
    # hue check vs the enemy families
    sec.append(("HUE CHECK 1x on sand and dark sand: Burr / Fray / Scute / Quill (move s f0) beside Granuloma R1-R3", hue_strip()))
    # ashlar
    at = frames_c("buildings/ashlar/ashlar_autotile.png", S.A_CELL); dm = frames_c("buildings/ashlar/ashlar_damaged.png", S.A_CELL); de = frames_c("buildings/ashlar/ashlar_death.png", S.A_CELL)
    sec.append(("ASHLAR 1x: autotile masks 0-15 (bit 1 NE, 2 SE, 4 SW, 8 NW; same index as Wattle)", on(SAND, row(at, 2))))
    sec.append(("ASHLAR 1x: damaged masks 0-15 (<= 50% HP) | death 3@8", on(SAND, row(dm + [blank(8, 4)] + de, 2))))
    sec.append(("ASHLAR 4x: autotile 0-7", on(SAND, up(row(at[:8], 2), 4))))
    sec.append(("ASHLAR 4x: autotile 8-15", on(SAND, up(row(at[8:], 2), 4))))
    sec.append(("ASHLAR 4x: damaged 0-7", on(SAND, up(row(dm[:8], 2), 4))))
    sec.append(("ASHLAR 4x: damaged 8-15", on(SAND, up(row(dm[8:], 2), 4))))
    sec.append(("ASHLAR 4x: death f0-f2", on(SAND, up(row(de, 2), 4))))
    w16 = frames("buildings/wattle/wattle_autotile.png", (64, 48))
    hl = row([w16[10], at[10], w16[5], at[5], P2.fr("carbine", "idle", "s", 0), P2.fr("rigger", "idle", "s", 0)], 2)
    old = []
    S.WALL_Z = 24.0
    for m_ in (10, 5): old.append(S.ashlar(m_))
    S.WALL_Z = float(ASHLAR_H)
    hl2 = row([old[0], at[10], w16[10], old[1], at[5], w16[5], P2.fr("carbine", "idle", "s", 0), P2.fr("gaff", "idle", "s", 0), P2.fr("rigger", "idle", "s", 0)], 2)
    sec.append((f"ASHLAR HEIGHT: old 24 px (candidate) | NEW {ASHLAR_H} px (live) | Wattle 16 px, masks 10 and 5, with Carbine / Gaff / Rigger, 1x and 3x", row([on(SAND, hl2), on(SAND, up(hl2, 3))], 12)))
    sec.append(("ASHLAR head clearance: infantry 0.8 / 1.0 / 1.5 tiles behind a NEW 20 px run (unit centre; edge-to-edge >= 0.5 + r), 1x and 3x", on(SAND, clearance_strip())))
    ag = []
    for m_ in (10, 5, 0, 15):
        ag += [ghost(at[m_], (64, 224, 112)), ghost(at[m_], (255, 58, 58)), outline_1px(at[m_])]
    sec.append(("ASHLAR placement ghost (tint autotile frame ~50% green / red) + hover outer contour, masks 10 / 5 / 0 / 15", on(SAND, up(row(ag, 3), 2))))
    # ---- D86 extras
    ci = frames_c("ui/icons/command_icons_phase3b.png", (24, 24)); ri = frames_c("ui/icons/resource_icons_phase3b.png", (12, 12))
    base_ic = [P2.cellsheet("ui_phase2", "command_icons_p2")] if False else []
    ex = frames("ui/icons/command_icons_phase2.png", (24, 24))
    ref_ic = [ex[5], ex[6], ex[13]]                         # Wattle, Gate, Salvage: existing icons for style comparison
    sec.append(("ICONS 24x24 (Ashlar build, Reface, Drop) beside existing Wattle / Gate / Salvage: 1x on panel | 6x on panel | 6x on sand", row([on(PANEL, row(ci + [blank(8, 4)] + ref_ic, 2)), on(PANEL, up(row(ci + [blank(4, 4)] + ref_ic, 2), 6))], 12)))
    sec.append(("RESOURCE ICONS 12x12 (Pearl, Mother-pearl; lilac outline on the mother counter) beside Hardpan / Sedge: 1x and 8x", on(PANEL, row([row(ri + [frames("ui/icons/resource_icons_phase3a.png", (12, 12))[0], frames("ui/icons/resource_icons_phase2.png", (12, 12))[1]], 4), up(row(ri + [frames("ui/icons/resource_icons_phase3a.png", (12, 12))[0], frames("ui/icons/resource_icons_phase2.png", (12, 12))[1]], 2), 8)], 20))))
    mm = [Image.open(os.path.join(ROOT, r_)).convert("RGBA") for r_ in sorted(r_ for r_ in FILES if r_.startswith("ui/minimap/"))]
    mm_ref = [Image.open(os.path.join(ROOT, "ui/minimap/" + n)).convert("RGBA") for n in ("minimap_welt_3x3.png", "minimap_ledger_3x3.png", "minimap_structure_3x3.png", "minimap_unit_dot.png")]
    mm_names = "Granuloma R1 2x2 | R2 3x3 | R3 4x4 | carrier ring 3x3 | Ashlar 1x1 | common pearl 1x1 | mother-pearl 2x2 | ref: Welt, Ledger, structure, unit dot"
    sec.append((f"MINIMAP CHIPS (native 1x, then 12x on panel and on minimap terrain #A08A5A): {mm_names}", row([on(PANEL, row(mm + mm_ref, 6)), on(PANEL, up(row(mm + mm_ref, 1), 12)), on((160, 138, 90, 255), up(row(mm + mm_ref, 1), 12))], 12)))
    hlf = frames_c("tiles/pearl/pearl_drop_highlight.png", X.HL_CELL); pmv = S.PEARL["mother"]["piv"]
    def under(hf, kind="mother"):
        o = blank(X.HL_CELL[0], X.HL_CELL[1] + 16); o.alpha_composite(hf, (0, 16)); o.alpha_composite(pm[0], (X.HL_PIV[0] - pmv[0], 16 + X.HL_PIV[1] - pmv[1])); return o
    sec.append(("DROPPED MOTHER-PEARL highlight (ground decal 56x28 = click radius 0.6, 2@2, non-pickable): decal alone f0 f1 | with the pearl f0 f1, 1x and 4x on sand", on(SAND, row([row([row([h_], 0) for h_ in hlf] + [under(hlf[0]), under(hlf[1])], 6), up(row([under(hlf[0]), under(hlf[1])], 6), 4)], 14))))
    gs = {ax: frames_c(f"buildings/gate/gate_ashlar_{ax}_states.png", (64, 48)) for ax in "uv"}; gt = {ax: frames_c(f"buildings/gate/gate_ashlar_{ax}_toggle.png", (64, 48)) for ax in "uv"}
    wg = frames("buildings/gate/gate_u_states.png", (64, 48))
    gr_ = row(gs["u"] + gt["u"] + gs["v"] + gt["v"], 2)
    sec.append(("GATE x ASHLAR (plate-pillar jambs, 64x48 / 32,32, same frames as the Phase 2 Gate): u: closed open locked | toggle 0 30 60 88 | v: closed open locked | toggle, 1x and 3x", row([on(SAND, gr_), on(SAND, up(gr_, 3))], 12)))
    sec.append(("GATE x ASHLAR 4x: u closed | u open | u locked | v closed | v open | v locked   |   ref: Phase 2 Wattle Gate (u closed, open)", on(SAND, up(row(gs["u"] + gs["v"] + [blank(10, 4)] + wg[:2], 2), 4))))
    sec.append(("GATE x ASHLAR in a straight run (Ashlar arms join the pillars; u-axis closed / open and v-axis), 2x, and the same run with the Phase 2 Wattle Gate", on(SAND, gate_run_strip(at, w16, wg))))
    ba = os.path.join(PV, "ashlar_gate_band_before_after.png")
    if os.path.exists(ba):
        sec.append(("GATE BAND before/after (phase3b-1 bright cyan vs phase3b-2 rest #08506A), at rest and locked, beside the Phase 2 Gate and the Move marker", Image.open(ba).convert("RGBA")))
    pal = "palette check: every pixel of every slice-1 sheet is in palette_b (48) + palette_b_enemy_v2 (16) = 64; binary alpha; no new colours. " + \
          f"Colours used (incl. extras: {len(set().union(*[v for k_, v in used.items() if k_.startswith('ui/')]))} in icons / chips): pearls {len(set(used['pearl_common']) | set(used['pearl_mother']))}, glyph {len(used['glyph'])}, Granuloma {len(set().union(*[used[f'gr{t}'] for t in (1, 2, 3)]))}, Ashlar {len(used['ashlar'])}."
    sec.append((pal, swatches(used)))
    im = strip(sec, maxw=3300)
    hdr = Image.new("RGBA", (im.width, 40), BG); d = ImageDraw.Draw(hdr)
    label(d, (10, 8), f"Lantern Line Phase 3B slice 1 (D84 / D86 / phase3b-2): Pearls + carry glyph + highlight, Granuloma R1-R3, Ashlar {ASHLAR_H} px + Gate jambs (rest band #08506A). palette_b + enemy_v2 (64).", big=True)
    out = Image.new("RGBA", (im.width, im.height + 40), BG); out.alpha_composite(hdr); out.alpha_composite(im, (0, 40))
    out.save(os.path.join(PV, "contact_sheet_phase3b_slice1.png")); return out

ASHLAR_H = 20
def clearance_strip():
    A = P2.A; car = P2.fr("carbine", "idle", "n", 0); im = Image.new("RGBA", (330, 110), SAND); ox, oy = 120, 50
    wp = lambda u, v: (round(ox + (u - v) * 32), round(oy + (u + v) * 16)); at = frames_c("buildings/ashlar/ashlar_autotile.png", S.A_CELL)
    dr = []
    for u in range(-1, 3):
        m = (2 if u < 2 else 0) | (8 if u > -1 else 0); x, y = wp(u, 0); dr.append((y, at[m], (x - 32, y - 32)))
    for k, (u, v) in enumerate(((0.0, -0.8), (1.2, -1.0), (2.2, -1.5))):
        x, y = wp(u, v); dr.append((y, car, (x - 16, y - 36)))
    for _, g, p in sorted(dr, key=lambda t: t[0]): im.alpha_composite(g, p)
    return row([im, up(im, 3)], 10)

def gate_run_strip(at, w16, wg):
    """u-axis straight run: Ashlar, Ashlar, [gate], Ashlar, Ashlar (and the same on Wattle) so the arm / pillar join is visible"""
    gs = {ax: frames_c(f"buildings/gate/gate_ashlar_{ax}_states.png", (64, 48)) for ax in "uv"}
    out = []
    for kind in ("ashlar_u_closed", "ashlar_u_open", "ashlar_v_closed", "wattle_u_closed"):
        im = Image.new("RGBA", (260, 130), SAND); ox, oy = 120, 30; dr = []
        vert = "_v_" in kind
        for i in range(-2, 3):
            u, v = (0, i) if vert else (i, 0); x = round(ox + (u - v) * 32); y = round(oy + (u + v) * 16 + 40)
            if i == 0:
                g = {"ashlar_u_closed": gs["u"][0], "ashlar_u_open": gs["u"][1], "ashlar_v_closed": gs["v"][0], "wattle_u_closed": wg[0]}[kind]
            else:
                lo, hi_, mid = (4, 1, 5) if vert else (2, 8, 10)         # end tile sees one neighbour; the two tiles beside the gate see the gate + the next segment
                m = lo if i == -2 else hi_ if i == 2 else mid
                g = (at if kind.startswith("ashlar") else w16)[m]
            dr.append((y, g, (x - 32, y - 32)))
        for _, g, p in sorted(dr, key=lambda t: t[0]): im.alpha_composite(g, p)
        out.append(up(im, 2))
    return row(out, 8)

def _piv(im, piv, pad=False):
    o = blank(max(im.width, 32), max(im.height, 34)); ox = (o.width - im.width) // 2; oy = 2
    if pad:
        d = ImageDraw.Draw(o); x0, y0 = ox + piv[0] - 14, oy + piv[1] - 14
        d.rectangle([x0, y0, x0 + 27, y0 + 27], outline=(64, 240, 224, 255))
    o.alpha_composite(im, (ox, oy)); o.putpixel((ox + piv[0], oy + piv[1]), (255, 0, 0, 255)); return o

def hue_strip():
    bugs = [P2.fr(b, "move", "s", 0) for b in ("bug_burr", "bug_fray", "bug_scute", "bug_quill")]
    gr = [gran_frames(t, "idle")[0] for t in (1, 2, 3)]
    r = row([row(bugs, 6)] + gr, 10)
    return row([on(SAND, r), on((120, 104, 60, 255), r)], 10)

def swatches(used):
    allc = sorted(set().union(*used.values()))
    im = blank(len(allc) * 18, 18); d = ImageDraw.Draw(im)
    for i, h in enumerate(allc): d.rectangle([i * 18, 0, i * 18 + 15, 15], fill=rgb(h) + (255,))
    return on(PANEL, im)

# ------------------------------------------------------------------ 1x scene
def scene():
    W, H = 1100, 560; A = P2.A; offs = glyph_offsets()
    im = Image.new("RGBA", (W, H), BG); rnd = random.Random(12)
    ox, oy = 470, 100
    wp = lambda u, v: wpos(u, v, ox, oy)
    TB = frames(A["tile_basin"]["file"], (64, 32)); cliff = frames(A["tile_cliff"]["file"], (64, 48)); ramps = frames(A["tile_ramp"]["file"], (64, 48))
    high = {(u, v) for u in range(9, 16) for v in range(-6, 0)} - {(9, -1), (15, -6)}
    rampt = {(12, 0): "sw"}
    draws = []
    for j in range(-12, 26):
        for i in range(-12, 26):
            x, y = wp(i, j)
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
                if (i, j) in rampt: draws.append((y - 0.6, 0, ramps[["se", "sw", "ne", "nw"].index(rampt[(i, j)])], (x - 32, y - 32)))
    def spr(u, v, img, piv, z=0, layer=1):
        x, y = wp(u, v); draws.append((y, layer, img, (x - piv[0], y - piv[1] - z)))
    # camps: R3 on the high ground (Ring 3), R2 and R1 on the basin
    spr(12.5, -3.2, gran_frames(3, "idle")[0], S.GR[3]["piv"], z=16)
    spr(13.5, 6.0, gran_frames(2, "idle")[1], S.GR[2]["piv"])
    spr(7.0, 11.0, gran_frames(1, "idle")[0], S.GR[1]["piv"])
    # a cracked R1 (remains) with its common pearl, a few dropped commons and a dropped Mother-pearl
    pc = frames_c("tiles/pearl/pearl_common_idle.png", (16, 20)); pm = frames_c("tiles/pearl/pearl_mother_idle.png", (24, 28))
    spr(3.5, 14.5, gran_frames(1, "crack")[5], S.GR[1]["piv"], layer=0)
    for (u, v, f) in ((3.5, 14.5, 1), (5.2, 13.6, 0), (9.2, 9.0, 1), (10.4, 8.6, 0)): spr(u, v, pc[f], S.PEARL["common"]["piv"])
    hlf = frames_c("tiles/pearl/pearl_drop_highlight.png", X.HL_CELL)
    spr(9.8, 3.4, hlf[0], X.HL_PIV, layer=0)                                     # dropped Mother-pearl: ground highlight under the pearl
    spr(9.8, 3.4, pm[0], S.PEARL["mother"]["piv"])
    # Ashlar run: straight runs, a corner, a T-junction, two damaged segments; a short Wattle run for height
    run = [(u, 9) for u in range(-3, 5) if u != -1] + [(1, v) for v in range(10, 14)] + [(4, v) for v in range(3, 9) if v != 6] + [(-3, v) for v in range(10, 12)]
    gates = {(-1, 9): ("u", 1), (4, 6): ("v", 0)}                                 # straight-run Gates on Ashlar (D37: straight runs only); u gate open, v gate closed
    dmg = {(2, 9), (1, 12)}
    Sr = set(run) | set(gates); at = frames_c("buildings/ashlar/ashlar_autotile.png", S.A_CELL); dm = frames_c("buildings/ashlar/ashlar_damaged.png", S.A_CELL)
    for (u, v) in run:
        m = (1 if (u, v - 1) in Sr else 0) | (2 if (u + 1, v) in Sr else 0) | (4 if (u, v + 1) in Sr else 0) | (8 if (u - 1, v) in Sr else 0)
        spr(u, v, (dm if (u, v) in dmg else at)[m], S.A_PIV)
    for (u, v), (ax, st) in gates.items(): spr(u, v, frames_c(f"buildings/gate/gate_ashlar_{ax}_states.png", (64, 48))[st], (32, 32))
    w16 = frames("buildings/wattle/wattle_autotile.png", (64, 48))
    for u in (6, 7, 8):
        m = (8 if u > 6 else 0) | (2 if u < 8 else 0); spr(u, 2, w16[m], (32, 32))
    # player: Carbines behind the wall, a Rigger + a Gaff carrying Mother-pearls home, Stake-side
    for (u, v, d) in ((-2.2, 8.2, "ne"), (0.4, 8.3, "ne"), (2.0, 7.6, "n"), (-0.5, 7.2, "ne"), (-1.0, 11.4, "se")):          # infantry right behind the wall (0.7 - 1.4 tiles)
        spr(u, v, P2.fr("carbine", "idle", d, 0), A["carbine"]["pivot"])
    spr(-1.0, 9.0, P2.fr("gaff", "move", "s", 1), A["gaff"]["pivot"])                                                # a Gaff walking through the open Gate
    spr(5.5, 6.6, carrier("rigger", "move", "nw", 1, offs), A["rigger"]["pivot"])
    spr(6.6, 7.4, carrier("gaff", "move", "w", 2, offs), A["gaff"]["pivot"])
    spr(7.4, 4.2, carrier("carbine", "idle", "sw", 0, offs), A["carbine"]["pivot"])
    # enemies for scale: camp stand-in guards (Burr, Scute, Quill) and a Fray pair; a Burr pack pushing the wall
    for (u, v, b, d, f) in ((11.6, 8.4, "bug_scute", "w", 0), (15.6, 7.0, "bug_burr", "sw", 1), (12.0, 4.0, "bug_quill", "sw", 0),
                            (8.8, 12.8, "bug_burr", "w", 2), (9.4, 13.4, "bug_burr", "nw", 0), (13.6, -1.2, "bug_scute_hardened", "sw", 0),
                            (3.0, 11.6, "bug_burr", "nw", 1), (3.6, 12.2, "bug_burr", "nw", 3), (2.8, 12.8, "bug_quill", "nw", 1), (-1.6, 10.8, "bug_burr", "n", 2)):
        spr(u, v, P2.fr(b, "move", d, f), A[b]["pivot"], z=16 if (round(u), round(v)) in high else 0)
    for (u, v, d, f) in ((10.6, 12.0, "w", 0), (10.9, 11.7, "w", 2), (4.2, 13.2, "nw", 1), (4.5, 12.9, "nw", 3)):
        spr(u, v, P2.fr("bug_fray", "move", d, f), A["bug_fray"]["pivot"])
    for _, _, g, p in sorted(draws, key=lambda t: (t[0], t[1])): im.alpha_composite(g, p)
    d = ImageDraw.Draw(im)
    label(d, (12, 6), "1x: Granuloma R3 (high ground) / R2 / R1, cracked R1 + its Pearl, dropped commons, dropped Mother-pearl with ground highlight")
    label(d, (12, 20), f"Ashlar {ASHLAR_H} px run: corner, T, damaged, Gates on pillar jambs (u open, v closed); Carbines behind it; carriers with the glyph")
    im.save(os.path.join(PV, "scene_phase3b_slice1_1x.png")); return im

# ------------------------------------------------------------------ gifs
def gifs():
    from previews3a import gif
    seq = []
    for tk in range(24):
        cells = []
        for t in (1, 2, 3):
            cr = gran_frames(t, "crack"); idle = gran_frames(t, "idle"); hurt = gran_frames(t, "hurt")
            if tk < 8: f = idle[(tk // 6) % 2]
            elif tk < 10: f = hurt[tk - 8]
            else: f = cr[min((tk - 10) * 8 // 12, 5)]
            c = blank(160, 184); g = S.GR[t]; c.alpha_composite(f, (80 - g["piv"][0], 136 - g["piv"][1])); cells.append(c)
        seq.append(row(cells, 4))
    gif("phase3b_slice1_granuloma", seq, 2, ms=125)
    pc = frames_c("tiles/pearl/pearl_common_idle.png", (16, 20)); pm = frames_c("tiles/pearl/pearl_mother_idle.png", (24, 28))
    de = frames_c("buildings/ashlar/ashlar_death.png", S.A_CELL); at = frames_c("buildings/ashlar/ashlar_autotile.png", S.A_CELL)
    seq = []
    for tk in range(8):
        c = blank(140, 48); c.alpha_composite(pc[(tk // 2) % 2], (4, 20)); c.alpha_composite(pm[(tk // 2) % 2], (24, 14))
        c.alpha_composite(at[10] if tk < 3 else de[min(tk - 3, 2)], (60, 0)); seq.append(c)
    gif("phase3b_slice1_pearls_ashlar", seq, 4, ms=250)

# ------------------------------------------------------------------ candidate manifest
def manifest_entries(offs):
    E = []
    pr = "phase3b-1 (live, D86)"
    E.append({"id": "pearl_common", "kind": "pickup", "cell": [16, 20], "pivot": list(S.PEARL["common"]["piv"]), "directions": ["s"], "mirror": False,
              "footprint": None, "collision_radius": None, "blocks_pathing": False, "pickable": False,
              "collect_range": 0.75, "auto_bank": True, "visual_width_tiles": 0.35,
              "size_source": "phase3_balance_draft.md §0 (PROVISIONAL): no body, ~0.35 tile across, collect range 0.75, auto-banks; D84 Q3: not a click target",
              "anims": {"idle": {"file": "tiles/pearl/pearl_common_idle.png", "frames": 2, "fps": 2, "loop": True, "notes": "f1 = facet flash (diagonal glint)"}},
              "fog_ghost": {"enabled": True, "frame": "idle f0", "rule": "frozen last-seen sprite graded like explored terrain (engine tint, art_v5 §9); D84 Q4"},
              "notes": "faceted precursor shard (#F4D8FF lit facet, #B4BAD4 / #8A90B0 shade faces, indigo #141A2E edge like the Ledger plinth shard) standing in a wine cyst jacket (#6A1838 / #B03A5C, keratin flecks, #2A0C1A edge). Never a round bead, never lamp-gold. Pivot = foot centre on the cyst (ground contact).",
              "phase": 3, "phase_slice": "3B-1", "status": pr})
    E.append({"id": "pearl_mother", "kind": "pickup", "cell": [24, 28], "pivot": list(S.PEARL["mother"]["piv"]), "directions": ["s"], "mirror": False,
              "footprint": None, "collision_radius": None, "blocks_pathing": False, "pickable": True,
              "pickup_range": 0.75, "click_radius": 0.6, "pick_pad_px": [28, 28], "visual_width_tiles": 0.53, "pickup": "explicit (right-click / order); walking over never picks it up",
              "size_source": "phase3_balance_draft.md §0 (PROVISIONAL): ~0.53 tile across, pickup range 0.75, click radius 0.6, non-blocking",
              "anims": {"idle": {"file": "tiles/pearl/pearl_mother_idle.png", "frames": 2, "fps": 2, "loop": True, "notes": "f1 = facet flash"}},
              "fog_ghost": {"enabled": True, "frame": "idle f0", "rule": "dropped Mother-pearl ghosts like a static (engine tint); D84 Q4"},
              "carry": "carriers show pearl_carry_glyph over their existing idle / move sheets (D84 Q2: overlay, no new carrier sheets)",
              "notes": "same shard language at 24x28: lilac #B89CFF lit facets with a 1 px #F4D8FF core line, #8A90B0 / #4A4E6A shade, larger cyst. Splits from the common at 1x by size + the lilac face. Pivot = foot centre.",
              "phase": 3, "phase_slice": "3B-1", "status": pr})
    E.append({"id": "pearl_carry_glyph", "kind": "overlay", "cell": [6, 10], "pivot": None, "directions": ["s"], "mirror": False,
              "anims": {"idle": {"file": "units/overlays/pearl_carry_glyph.png", "frames": 2, "fps": 2, "loop": True, "notes": "f1 = facet flash, in step with the pickup"}},
              "attach": {"carriers": list(CARRIERS), "anims": list(CARRY_ANIMS),
                         "rule": "while carrying a Mother-pearl, draw the glyph at offsets[unit][anim][facing][frame] = top-left [x, y] in the carrier's cell coords; layer 'behind' = draw before the unit sprite, 'front' = after. Mirrored facings (sw / w / nw) are precomputed (x' = cell_w - x - 6); the glyph itself is always drawn unflipped (lit face stays on the left, S/E-lit rule). Rigger uses idle / move while carrying a pearl (a Rigger with resource cargo cannot pick one up). Speed -30% and weapon-off are gameplay; no new carrier frames (D84 Q2).",
                         "layer": {d: LAYER[MIRROR.get(d, d)] for d in ["s", "se", "e", "ne", "n", "sw", "w", "nw"]},
                         "offsets": offs},
              "notes": "6x10 Mother-pearl back glyph: lilac shard with a #F4D8FF core and a brass strap. Separate asset; the Rigger, Gaff and Carbine sheets are untouched.",
              "phase": 3, "phase_slice": "3B-1", "status": pr})
    lore = "A knot of living scar, not a nest; it never spawns waves (D12)."
    for t in (1, 2, 3):
        g = S.GR[t]
        E.append({"id": f"granuloma_r{t}", "kind": "camp", "cell": list(g["cell"]), "pivot": list(g["piv"]), "directions": ["s"], "mirror": False,
                  "footprint": [2, 2] if t == 1 else [3, 3], "collision_radius": 1.0 if t == 1 else 1.5, "blocks_pathing": True, "pickable": True,
                  "size_source": "phase3_balance_draft.md §0 (PROVISIONAL): R1 2x2 r1.0; R2 / R3 3x3 r1.5 (R3 same footprint, taller cell: the tier reads by art)",
                  "ring": t, "holds": {1: "sealed common Pearl (dull wine facet, no flash)", 2: "common Pearl (facet seen through a cracked window + the tip)", 3: "Mother-pearl (large lilac facet) + two small common facets in the wall"}[t],
                  "anims": {"idle": {"file": f"buildings/granuloma/granuloma_r{t}_idle.png", "frames": 2, "fps": 2, "loop": True, "notes": "slow throb (wall swell ~3.5%)" + ("; f1 facet glint" if t > 1 else "") + ("; NO regen pulse yet (Q5 pending with Ryan)" if t == 3 else "")},
                            "hurt": {"file": f"buildings/granuloma/granuloma_r{t}_hurt.png", "frames": 2, "fps": 12, "loop": False, "notes": "f0 rose / bone flash, f1 the throb frame; return to idle after"},
                            "crack": {"file": f"buildings/granuloma/granuloma_r{t}_crack.png", "frames": 6, "fps": 8, "loop": False,
                                      "notes": "destroyed = a crack, not an explosion: f0-f1 cracks split the walls, f2-f3 walls and plates fall outward (spall chips), f4 low broken ring with the shard exposed, f5 remains (broken ring + plinth, shard removed). On f5 the engine spawns the pickup(s) at pearl_socket_px; hold f5 as the remains."}},
                  "pearl_socket_px": S.socket_px(t),
                  "fog_ghost": {"intact": "idle f0", "cracked": "crack f5", "rule": "frozen last-seen sprite graded like explored terrain (art_v5 §9)"},
                  "remains": {"frame": "crack f5", "pickable": False, "blocks_pathing": False, "note": "D86: the cracked Granuloma remains do NOT block pathing and are not a click target; the freed pickup spawns at pearl_socket_px"},
                  "pick": "binary alpha; idle / hurt / crack f0-f1 are one 8-connected blob (creep ring attached, no apron cell); spall chips only on crack f2+ (not pickable once cracked)",
                  "build": {"ghost": "not player-built; a map / editor tool may tint idle f0 green / red (scar-knot silhouette reads in the wash)"},
                  "palette_family": "Granuloma scar-plum (camp, not an enemy_v2 unit family): body #2A0C1A / #6A1838 / #6A2A48, calcified plates bone / keratin #7A3A1A / #C88050 / #E6DCC4, creep #6A2A48, pearl pair #F4D8FF / #B89CFF; rose #B03A5C / #E0607A / #FFA0B0 only in the hurt flash and crack lips",
                  "lore": lore, "phase": 3, "phase_slice": "3B-1", "status": pr})
    E.append({"id": "ashlar", "kind": "barrier", "cell": [64, 48], "pivot": [32, 32], "footprint": [1, 1], "collision_radius": 0.5, "height_px": ASHLAR_H, "blocks_pathing": True, "pickable": True,
              "size_source": "balance_v2 §2 / phase3_balance_draft.md §0 (PROVISIONAL): 1-tile segment r 0.5",
              "autotile": {"file": "buildings/ashlar/ashlar_autotile.png", "frames": 16, "index": "column = neighbour mask; bit 1 = NE (v-1), 2 = SE (u+1), 4 = SW (v+1), 8 = NW (u-1); a neighbour counts if it is Ashlar or a Gate on Ashlar (same index as Wattle)"},
              "damaged": {"file": "buildings/ashlar/ashlar_damaged.png", "frames": 16, "rule": "same mask index; use at <= 50% HP (Wattle rule)"},
              "anims": {"death": {"file": "buildings/ashlar/ashlar_death.png", "frames": 3, "fps": 8, "loop": False}},
              "reface": "engine swap Wattle -> Ashlar autotile at the same mask (D84 Q6); no in-progress sheet",
              "build": {"ghost": "tint the matching autotile frame ~50% green / red (+ the existing 1x1 footprint diamond); hover outline = single outer contour", "construction": "none (Wattle family has no construction set)"},
              "lore": "A Hardpan core under Charter plate; solvent still eats the jacket.",
              "notes": f"plated barrier {ASHLAR_H} px tall (D86: lowered from the 24 px candidate so infantry heads clear it from behind; Wattle 16): dark-slate Charter plate jacket (steelD faces) with steel coping, the pale Hardpan core showing on top and wherever a plate is stripped (damaged), a footing course, a 1.5 px proud centre pier with a brass boss, one small cyan id tab per segment. Gate x Ashlar jambs are not in this slice.",
              "phase": 3, "phase_slice": "3B-1", "status": pr})
    E += extras_entries()
    return E

def extras_entries():
    pr = "phase3b-1 (live, D86)"; X_ = []
    for ax, run in (("u", "NW<->SE (grid u)"), ("v", "NE<->SW (grid v)")):
        X_.append({"id": f"gate_ashlar_{ax}", "kind": "barrier", "cell": [64, 48], "pivot": [32, 32], "footprint": [1, 1], "collision_radius": 0.5, "orientation": f"run along {run}",
                   "states": {"file": f"buildings/gate/gate_ashlar_{ax}_states.png", "frames": 3, "order": ["closed", "open", "locked"]},
                   "anims": {"toggle": {"file": f"buildings/gate/gate_ashlar_{ax}_toggle.png", "frames": 4, "fps": 12, "loop": False, "notes": "closed->open; play reversed to close"}},
                   "joins": "straight Ashlar runs only (D37: no corners / T-junctions at a Gate): use instead of gate_u / gate_v when the Gate sits in an Ashlar run; the Ashlar autotile neighbour mask counts the Gate (bit toward the Gate set), so the 20 px arm butts into the plate pillar. Reface keeps the frame and swaps the jacket (art_v5 section 5.2).",
                   "pick": "binary alpha, one 8-connected blob per frame (pillars joined by the lintel)",
                   "notes": f"plate-pillar jambs: dark-slate Charter plate jacket with steel coping, pale Hardpan core cap, footing and brass boss (the Ashlar pier language) 3 px above the {ASHLAR_H} px wall; steel lintel with the cyan seam; cyan base band = Gate id; padlock pip when locked; leaves and open gap (>= 8 px) as the Phase 2 Gate.",
                   "phase": 3, "phase_slice": "3B-1", "status": pr})
    X_.append({"id": "pearl_drop_highlight", "kind": "decal", "cell": list(X.HL_CELL), "pivot": list(X.HL_PIV), "footprint": None, "blocks_pathing": False, "pickable": False,
               "anims": {"idle": {"file": "tiles/pearl/pearl_drop_highlight.png", "frames": 2, "fps": 2, "loop": True, "notes": "f1 shifts the dash phase"}},
               "use": "draw UNDER a dropped Mother-pearl (pivot on the pearl's pivot / ground point) while it lies on the ground; remove when carried or after the ~90 s return",
               "notes": "dashed #B89CFF ground ellipse (the 0.6 click radius: 27 x 13.6 px half-axes) with four #F4D8FF ticks; binary alpha, ground decal, never a click target, no fog ghost",
               "phase": 3, "phase_slice": "3B-1", "status": pr})
    X_.append({"id": "ui_phase3b", "kind": "ui", "phase": 3, "addendum": "phase3b-1", "notes": "Phase 3B slice 1 UI parts; same rules as 'ui' (virtual px, integer scale). No new colours.",
               "parts": {"command_icons_p3b": {"file": "ui/icons/command_icons_phase3b.png", "cell": [24, 24], "order": ["ashlar", "reface", "drop"],
                                               "cards": {"build_card_phase3b": ["ashlar"], "wattle": ["gate", "reface", "salvage"], "ashlar": ["gate", "salvage"], "carrier_with_mother_pearl": ["drop"]},
                                               "notes": "Ashlar build icon; Reface (Wattle stub -> arrow -> Ashlar block) on the Wattle card; Drop (key D, unit command while a Mother-pearl is carried). The 'cards' lists are advisory (UI/UX owns the layout). Granuloma and the Common Pearl are not player-commandable, so by convention they get no command icons."},
                         "resource_icons_p3b": {"file": "ui/icons/resource_icons_phase3b.png", "cell": [12, 12], "order": ["pearl", "mother_pearl"], "notes": "HUD Pearl / Mother-pearl counters; lilac #B89CFF outline on the mother counter (plan section 14.1). Slot order is the UI/UX call; the Pearl slot stays hidden until 3B (D47)."},
                         "minimap_granuloma_r1_2x2": {"file": "ui/minimap/minimap_granuloma_r1_2x2.png", "cell": [2, 2], "notes": "hostile camp chip scaled by tier: enemy red #FF3A3A body, dull wine centre"},
                         "minimap_granuloma_r2_3x3": {"file": "ui/minimap/minimap_granuloma_r2_3x3.png", "cell": [3, 3], "notes": "red body, #F4D8FF common-pearl centre"},
                         "minimap_granuloma_r3_4x4": {"file": "ui/minimap/minimap_granuloma_r3_4x4.png", "cell": [4, 4], "notes": "red body, 2x2 #B89CFF Mother-pearl centre (R2 / R3 are both 3x3 in gameplay: the chip scales by TIER, per the plan)"},
                         "minimap_pearl_common_1x1": {"file": "ui/minimap/minimap_pearl_common_1x1.png", "cell": [1, 1], "notes": "dropped / visible common pearl tick (#F4D8FF)"},
                         "minimap_pearl_mother_2x2": {"file": "ui/minimap/minimap_pearl_mother_2x2.png", "cell": [2, 2], "notes": "dropped Mother-pearl (#B89CFF + #F4D8FF pixel)"},
                         "minimap_carrier_ring_3x3": {"file": "ui/minimap/minimap_carrier_ring_3x3.png", "cell": [3, 3], "notes": "lilac #B89CFF ring around the carrier's 1 px unit dot; the centre is transparent so the engine's own cyan dot shows through"},
                         "minimap_ashlar_1x1": {"file": "ui/minimap/minimap_ashlar_1x1.png", "cell": [1, 1], "notes": "one wall-segment tick, steel #3E5C8A (the Gate chip body colour); Gates keep gate_chips"}}})
    return X_

def write_manifest(entries):
    if not os.path.exists(BASE_MANIFEST):
        live = json.load(open(os.path.join(ROOT, "manifest.json"))); assert live["version"].startswith("phase3a-3"), live["version"][:20]
        os.makedirs(ARCH, exist_ok=True); shutil.copy(os.path.join(ROOT, "manifest.json"), BASE_MANIFEST)
    prev = os.path.join(ARCH, "manifest_phase3b_1.json")
    if not os.path.exists(prev) and os.path.exists(os.path.join(ROOT, "manifest.json")):
        live = json.load(open(os.path.join(ROOT, "manifest.json")))
        if live["version"].startswith("phase3b-1"):
            os.makedirs(ARCH, exist_ok=True); shutil.copy(os.path.join(ROOT, "manifest.json"), prev)
    M = json.load(open(BASE_MANIFEST))
    live_v = M["version"]; M = copy.deepcopy(M)
    M["version"] = VERSION; M["based_on"] = "phase3b-1 (archived at archive/manifest_phase3b_1.json); base art from " + live_v
    M["addendum_phase3b_slice1"] = {"status": "LIVE (D86, Ryan approved Dec 5 2026 9:16 PM PT)", "slice": "3B-1", "added_ids": [e["id"] for e in entries], "archived_base": "archive/manifest_phase3a_3.json"}
    M["addendum_phase3b_2"] = {"status": "LIVE (UI/UX Ashlar Gate band review, provisional, Dec 5 2026 PT)", "slice": "3B-1 revision",
        "band_rest": "#08506A (tc-shadow, V≈42%; only palette teal in the 40-50% value window; dimmer than the Phase 2 Gate band)",
        "band_lock_tint": "none (lock reads from the existing brass padlock pip / bar)",
        "pillars": "untrimmed: 1x check, neighbouring Ashlar caps stay visible; join is the designed arm-to-pillar seam",
        "archived_gates": "archive/candidates/gate_ashlar_phase3b_1/", "archived_previous_manifest": "archive/manifest_phase3b_1.json"}
    M["conventions"]["picking"] = M["conventions"]["picking"].rstrip(".") + "; also pickable: false: common pearls, the dropped-pearl highlight, Granuloma remains (crack f5), pearl_drop_highlight (D84 / D86)."
    ids = {e["id"] for e in entries}; M["assets"] = [a for a in M["assets"] if a["id"] not in ids] + entries
    json.dump(M, open(os.path.join(ROOT, "manifest.json"), "w"), indent=1); return M

README_MARK = "### Phase 3B slice 1 (D84 / D86"
README_TXT = f"""### Phase 3B slice 1 (D84 / D86, manifest `phase3b-2`, Ryan approved D86 on Dec 5 2026 9:16 PM PT; Gate band dimmed in phase3b-2)
Built by `src/build_phase3b_slice1.py` (art in `src/slice1_art.py` and `src/slice1_extras.py`), the same scripted splat / hand-pixel pipeline as all approved Lantern Line art. Additive and rerunnable: it writes only new files at their live paths and rewrites exactly `manifest.json` and this block. `phase3a-3` is archived at `archive/manifest_phase3a_3.json`. `phase3b-1` is archived at `archive/manifest_phase3b_1.json`. Palette: palette_b (48) + palette_b_enemy_v2 (16) = 64, **no new colours**, binary alpha, pick-clean.
**Rerun:** `cd art_final/src && python3 build_phase3b_slice1.py` (it reads the archived `phase3a-3` manifest as its base, so it is safe to run again).

| id | file(s) | cell / pivot | frames |
|---|---|---|---|
| pearl_common | tiles/pearl/pearl_common_idle.png | 16x20 / 8,16 | idle 2@2 (non-pickable, auto-banks, fog ghost) |
| pearl_mother | tiles/pearl/pearl_mother_idle.png | 24x28 / 12,24 | idle 2@2 (pickable, click radius 0.6, fog ghost) |
| pearl_carry_glyph | units/overlays/pearl_carry_glyph.png | 6x10, offsets per unit / anim / facing / frame in the manifest | 2@2 |
| pearl_drop_highlight | tiles/pearl/pearl_drop_highlight.png | 56x28 / 28,14 | 2@2 (ground decal, non-pickable) |
| granuloma_r1 / r2 / r3 | buildings/granuloma/granuloma_r{{1,2,3}}_{{idle,hurt,crack}}.png | 96x104 / 48,72 (2x2 r1.0), 160x168 / 80,120 and 160x184 / 80,136 (3x3 r1.5) | idle 2@2, hurt 2@12, crack 6@8 |
| ashlar | buildings/ashlar/ashlar_{{autotile,damaged,death}}.png | 64x48 / 32,32 (1x1 r0.5), **{ASHLAR_H} px tall** | autotile 16, damaged 16, death 3@8 |
| gate_ashlar_u / gate_ashlar_v | buildings/gate/gate_ashlar_{{u,v}}_{{states,toggle}}.png | 64x48 / 32,32 | states 3 (closed, open, locked), toggle 4@12 |
| ui_phase3b | ui/icons/command_icons_phase3b.png (24x24: ashlar, reface, drop), ui/icons/resource_icons_phase3b.png (12x12: pearl, mother_pearl), ui/minimap/minimap_{{granuloma_r1_2x2, granuloma_r2_3x3, granuloma_r3_4x4, pearl_common_1x1, pearl_mother_2x2, carrier_ring_3x3, ashlar_1x1}}.png | see manifest | |

- **Pearls:** a faceted precursor shard in a wine cyst jacket, in the Ledger plinth shard's facet language. Common: #F4D8FF lit, #B4BAD4 / #8A90B0 shade. Mother-pearl: larger, #B89CFF lit faces with a 1 px #F4D8FF core line. Idle f1 is a diagonal facet glint. Pivot = cyst-foot centre.
- **Carry glyph (approved as drawn):** a 6x10 lilac shard with a brass strap, overlaid on the existing Rigger / Gaff / Carbine idle and move sheets (those sheets are not redrawn). Behind the unit for s / se / e, in front for n / ne, per-frame offsets for all 8 facings in the manifest.
- **Granuloma:** a closed scar knot, not a hive. The tier reads from the walls: R1 a small sealed dome with a dull wine facet; R2 a thicker 10-lump ring with a cracked window showing the common facet; R3 a stacked second course and crown with a large lilac Mother facet on a calcified pillar plus two small common facets. Hue: scar-plum (#2A0C1A / #6A1838 / #6A2A48 body, bone / keratin plates, no rose except the hurt flash and crack lips). Crack f5 = **remains: blocks_pathing false, pickable false (D86)**; the freed pickup spawns at `pearl_socket_px`. No R3 regen pulse yet (Q5 pending).
- **Ashlar (D86: 20 px):** lowered from the 24 px candidate. Same design, mask, cell and pivot (Wattle mask index: bit 1 NE, 2 SE, 4 SW, 8 NW; a Gate on Ashlar counts as a neighbour). A dark-slate Charter plate jacket over a pale Hardpan core with steel coping, a proud brass-capped pier, plate seams, a riveted rail and one cyan id tab. Wattle is 16 px. Reface is an engine swap. Damaged = stripped plates, a notched top, chips at the foot; death 3@8.
- **Gate x Ashlar jambs:** `gate_ashlar_u` / `_v`, the same states and toggle frames as the Phase 2 Gate, with plate-pillar jambs (Ashlar pier language) 3 px above the wall. Straight runs only (D37). Use instead of `gate_u` / `gate_v` when the Gate sits in an Ashlar run; Reface keeps the frame. **phase3b-2 (UI/UX, provisional):** the rest-state id band (jamb stripe + lintel seam) is `#08506A` (tc-shadow, ~42% value) in every door state and the toggle frames — dimmer than the Phase 2 Gate's `#40F0E0` / `#10A0B0` band, which is left untouched. Bright cyan is engine-only (hover / selected outlines). The lock state still reads from the brass padlock pip; no extra lock tint. Pillars were checked at 1x against neighbouring Ashlar caps and were not trimmed. Previous gate PNGs are at `archive/candidates/gate_ashlar_phase3b_1/`.
- **Icons / chips:** command icons Ashlar (build), Reface (Wattle card) and Drop (key D); HUD resource icons Pearl and Mother-pearl (lilac outline); minimap chips scale by tier for the Granuloma (enemy red + pearl centre), pearls, a lilac carrier ring (transparent centre) and a 1 px Ashlar tick. Granuloma and common pearls get no command icons (not commandable).
- **Previews:** `previews/contact_sheet_phase3b_slice1.png` (all items, states, anims, extras, ghost / fog / outline tests, old 24 px vs new 20 px, head clearance, palette, Gate band before/after), `previews/scene_phase3b_slice1_1x.png`, `previews/ashlar_gate_band_before_after.png`, `previews/phase3b_slice1_granuloma.gif`, `previews/phase3b_slice1_pearls_ashlar.gif`.
- **Zips:** `lantern_line_art_phase3b_slice1.zip` (delta: slice PNGs, manifest, README, sources, previews, checksums) and `lantern_line_art_phase3b.zip` (the full current kit). `lantern_line_art_phase3a.zip` stays the 3A snapshot (phase3a-3, unchanged). The D84 candidate zip and folder are in `archive/`.
"""

def update_readme():
    p = os.path.join(ROOT, "README.md"); s_ = open(p).read()
    if README_MARK in s_: s_ = s_[:s_.index(README_MARK)].rstrip() + "\n\n"
    elif not s_.endswith("\n"): s_ += "\n\n"
    else: s_ += "\n"
    open(p, "w").write(s_ + README_TXT)

def checksums_text():
    return "\n".join(f"{hashlib.sha256(open(FILES[r], 'rb').read()).hexdigest()}  {r}" for r in sorted(FILES)) + "\n"

def zip_slice():
    with zipfile.ZipFile(ZIP, "w", zipfile.ZIP_DEFLATED) as z:
        for rel in sorted(FILES): z.write(FILES[rel], rel)
        for top in ("manifest.json", "README.md"): z.write(os.path.join(ROOT, top), top)
        z.writestr("CHECKSUMS_phase3b_slice1.sha256", checksums_text())
        for s_ in ("src/slice1_art.py", "src/slice1_extras.py", "src/build_phase3b_slice1.py"): z.write(os.path.join(ROOT, s_), s_)
        for f in sorted(os.listdir(PV)):
            if "phase3b_slice1" in f or f == "ashlar_gate_band_before_after.png": z.write(os.path.join(PV, f), f"previews/{f}")
    return ZIP

def zip_full():
    with zipfile.ZipFile(ZIP_FULL, "w", zipfile.ZIP_DEFLATED) as z:
        for top in ("manifest.json", "README.md", "palette_b_enemy_v2.md"): z.write(os.path.join(ROOT, top), top)
        for d in ("units", "buildings", "tiles", "ui", "previews"):
            for root, _, files in sorted(os.walk(os.path.join(ROOT, d))):
                for fn in sorted(files):
                    if fn.endswith(".py") or "d33_before" in root: continue
                    p = os.path.join(root, fn); z.write(p, os.path.relpath(p, ROOT))
        for fn in sorted(os.listdir(os.path.join(ROOT, "src"))):
            if fn.endswith(".py"): z.write(os.path.join(ROOT, "src", fn), "src/" + fn)
    return ZIP_FULL


GATE_ARCH = os.path.join(ARCH, "candidates", "gate_ashlar_phase3b_1")
def archive_previous_gates():
    """Copy the live (pre-rebuild) Ashlar Gate PNGs and the phase3b-1 manifest once, so reruns keep the original before-images."""
    os.makedirs(GATE_ARCH, exist_ok=True)
    for ax in "uv":
        for k in ("states", "toggle"):
            rel = f"buildings/gate/gate_ashlar_{ax}_{k}.png"
            src, dst = os.path.join(ROOT, rel), os.path.join(GATE_ARCH, f"gate_ashlar_{ax}_{k}.png")
            if not os.path.exists(dst) and os.path.exists(src): shutil.copy2(src, dst)
    prev = os.path.join(ARCH, "manifest_phase3b_1.json")
    live_p = os.path.join(ROOT, "manifest.json")
    if not os.path.exists(prev) and os.path.exists(live_p):
        live = json.load(open(live_p))
        if live["version"].startswith("phase3b-1"): shutil.copy2(live_p, prev)

def _fr_sheet(path, cell, i):
    im = Image.open(path).convert("RGBA")
    cw, ch = cell
    return im.crop((i * cw, 0, (i + 1) * cw, ch))

def band_compare():
    """Small before/after strip: old vs new Ashlar Gate band at rest and locked, beside the Phase 2 Gate and the Move marker."""
    before_dir = GATE_ARCH
    def load_states(folder, ax, i):
        return _fr_sheet(os.path.join(folder, f"gate_ashlar_{ax}_states.png"), (64, 48), i)
    after_dir = os.path.join(ROOT, "buildings", "gate")
    # before = archived phase3b-1; after = just-written live
    pairs = []
    # columns: Before rest, After rest, P2 rest, Move | Before locked, After locked, P2 locked
    u_b0 = load_states(before_dir, "u", 0); u_b2 = load_states(before_dir, "u", 2)
    u_a0 = load_states(after_dir, "u", 0); u_a2 = load_states(after_dir, "u", 2)
    v_b0 = load_states(before_dir, "v", 0); v_b2 = load_states(before_dir, "v", 2)
    v_a0 = load_states(after_dir, "v", 0); v_a2 = load_states(after_dir, "v", 2)
    p2s = frames("buildings/gate/gate_u_states.png", (64, 48))
    mv = frames("units/fx/fx_move_marker.png", (32, 16))[0]
    mv_pad = blank(64, 48); mv_pad.alpha_composite(mv, (16, 16))
    def cell4(im):
        return on(SAND, up(im, 4))
    row_rest = row([cell4(u_b0), cell4(u_a0), cell4(p2s[0]), cell4(mv_pad), cell4(v_b0), cell4(v_a0)], 8)
    row_lock = row([cell4(u_b2), cell4(u_a2), cell4(p2s[2]), cell4(mv_pad), cell4(v_b2), cell4(v_a2)], 8)
    body = strip([
        ("AT REST (closed): U before | U after (#08506A band) | Phase 2 U | Move marker f0 | V before | V after", row_rest),
        ("LOCKED (brass pip, no extra tint): U before | U after | Phase 2 U locked | Move marker | V before | V after", row_lock),
    ], maxw=3200)
    hdr = Image.new("RGBA", (body.width, 36), BG); d = ImageDraw.Draw(hdr)
    label(d, (8, 8), "Ashlar Gate band  phase3b-1 (bright #40F0E0) vs phase3b-2 (rest #08506A, V~42%). Phase 2 Gate unchanged. Bright cyan stays engine-only (hover/selected).", big=True)
    out = Image.new("RGBA", (body.width, body.height + 36), BG); out.alpha_composite(hdr); out.alpha_composite(body, (0, 36))
    dest = os.path.join(PV, "ashlar_gate_band_before_after.png"); out.save(dest); return dest

def main():
    archive_previous_gates()
    before = live_hashes()
    pre_existing = {r for r in before}
    files = build_art(); rep, used0 = check_art()
    used = {"pearl_common": used0["tiles/pearl/pearl_common_idle.png"], "pearl_mother": used0["tiles/pearl/pearl_mother_idle.png"],
            "glyph": used0["units/overlays/pearl_carry_glyph.png"],
            **{f"gr{t}": sorted(set().union(*[used0[f"buildings/granuloma/granuloma_r{t}_{a}.png"] for a in ("idle", "hurt", "crack")])) for t in (1, 2, 3)},
            "ashlar": sorted(set().union(*[used0[f"buildings/ashlar/ashlar_{a}.png"] for a in ("autotile", "damaged", "death")])),
            "gate_ashlar": sorted(set().union(*[used0[f"buildings/gate/gate_ashlar_{ax}_{k}.png"] for ax in "uv" for k in ("states", "toggle")])),
            "highlight": used0["tiles/pearl/pearl_drop_highlight.png"],
            **{k_: v_ for k_, v_ in used0.items() if k_.startswith("ui/")}}
    multi = [r for r in rep if r[3] > 1]
    print("frames checked:", len(rep), "| multi-component (allowed: crack f2+ / death f1+ / highlight dashes):", len(multi), "| sheets palette-checked:", check_count)
    for k, v in used.items(): print(" colours", k, len(v))
    assert not [r for r in FILES if r in pre_existing], "would overwrite a pre-existing live file"
    offs = glyph_offsets()
    M = write_manifest(manifest_entries(offs)); print("live manifest:", M["version"][:40], "assets", len(M["assets"]))
    update_readme()
    print("band compare:", band_compare())
    contact(used); scene(); gifs()
    print(zip_slice()); print(zip_full())
    after = live_hashes()
    changed = [k for k in before if before[k] != after.get(k)]; added = [k for k in after if k not in before]
    print("LIVE SHA-256:", len(before), "pre-existing files compared;", "changed:", changed or "none", "| new files outside this slice's own set:", added or "none")
    assert not changed, changed

if __name__ == "__main__":
    main()
