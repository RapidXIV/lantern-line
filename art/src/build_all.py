"""Build every Phase 1 sheet, palette-check it, write manifest.json, previews and the zip.
Run:  cd art_final/src && python3 build_all.py"""
import json, os, shutil, zipfile
from PIL import Image
from common import *
import rigger, carbine, burr, stake, sinter, tiles, fx, ui

OUT = ROOT
MIRROR = {"sw": "se", "w": "e", "nw": "ne"}
M = {"version": "phase1-2 (D33 reissue)", "authority": "D33: this manifest is authoritative for cells, pivots, frames, footprints and radii (GDD §13.1 points here)", "palette": "palette_b (48 colours, see mockups/palette_b.md)",
     "grid": {"tile": [64, 32], "projection": "2:1 iso", "px_per_world_unit": [32, 16], "ring_px_per_tile_radius": [90.5, 45.25]},
     "conventions": {
        "sheets": "rows = directions (top to bottom in 'directions' order), cols = frames, fixed cell; transparent; 1 frame = 1 cell",
        "pivot": "pixel inside the cell that sits on the footprint centre / unit ground point (x,y from cell top-left)",
        "facings": "5 drawn rows (s, se, e, ne, n). mirror=true: draw sw/w/nw by flipping se/e/ne horizontally around the pivot (pivot_x' = cell_w - pivot_x)",
        "fps": "frames per second at 1x game speed; loop=false anims hold the last frame",
        "overhang": "sprites may overhang their footprint; draw order by pivot y; footprint/radius are gameplay (balance_v2), never derived from sprite size"},
     "assets": []}
check_count = 0
# cosmetic event frames (the sim fires on its own tick; these only sync FX/sound)
EVENTS = {("carbine", "attack"): 1, ("rigger", "attack"): 1, ("rigger", "mine"): 1, ("bug_burr", "attack"): 1}

def put(img, rel):
    global check_count
    check_palette(img); check_count += 1
    save(img, rel); return rel

def expand8(A, rerender=None):
    """FACING_MODE '8': 5 rows (s,se,e,ne,n) -> 8 rows (s,se,e,ne,n,nw,w,sw). rerender(d) -> {anim: frames} for
    splat units (correct lighting on the west rows); otherwise the mirrored rows are baked."""
    out = {}
    extra = {d: rerender(d) for d in ("nw", "w", "sw")} if rerender else None
    for anim, rows in A.items():
        if len(rows) != 5: out[anim] = rows; continue
        west = [extra[d][anim] for d in ("nw", "w", "sw")] if extra else [[mirror(f) for f in rows[i]] for i in (3, 2, 1)]
        out[anim] = rows + west
    return out

def unit(slug, mod, kind, radius, footprint=None, extra=None, folder="units", A=None, rerender=None, phase_of=None):
    A = mod.build() if A is None else A
    if FACING_MODE == "8": A = expand8(A, rerender)
    nrows = max(len(r) for r in A.values())
    entry = {"id": slug, "kind": kind, "cell": list(mod.CELL), "pivot": list(mod.PIVOT),
             "directions": DIRS if nrows == 5 else DIRS8 if nrows == 8 else ["s"],
             "mirror": nrows == 5, "footprint": footprint, "collision_radius": radius, "anims": {}}
    if entry["mirror"]: entry["mirror_map"] = MIRROR
    for anim, rows in A.items():
        rel = put(sheet(rows, mod.CELL), f"{folder}/{slug}/{slug}_{anim}.png")
        n, fps, loop = mod.FPS[anim]
        assert all(len(r) == n for r in rows), (slug, anim)
        entry["anims"][anim] = {"file": rel, "frames": n, "fps": fps, "loop": loop}
        ev = EVENTS.get((slug, anim))
        if ev is not None: entry["anims"][anim]["event_frame"] = ev
        if len(rows) == 1 and nrows > 1: entry["anims"][anim]["rows"] = 1
        if phase_of and anim in phase_of: entry["anims"][anim]["phase"] = phase_of[anim]
    if extra: entry.update(extra)
    M["assets"].append(entry); return A

def main():
    for d in ("units", "buildings", "tiles", "ui"):
        shutil.rmtree(os.path.join(OUT, d), ignore_errors=True)
    # ---------------- units
    RA = unit("rigger", rigger, "unit", 0.30, extra={"notes": "mine = claw strike on a seam (loop while gathering); carry_idle/carry_move = holding a Sinter chunk (use instead of idle/move while carrying). attack = claw swing."})
    cm = {}
    for d in DIRS:
        x, y = carbine.MUZZLE[d]; rx, ry = carbine.RECOIL[d]; cm[d] = [x + rx, y + ry]
    for src, dst in MIRROR.items():
        x, y = cm[dst]; cm[src] = [carbine.CELL[0] - 1 - x, y]
    CA = unit("carbine", carbine, "unit", 0.30, extra={"muzzle_px_attack_frame1": cm,
              "notes": "attack frame 1 = fire (flash baked in sprite); spawn fx_tracer at muzzle_px_attack_frame1 (cell coords) on that frame."})
    BA = unit("bug_burr", burr, "enemy", 0.25, extra={"notes": "spawn fx_burr_claw on attack frame 1 at the target; on death frame 2 spawn fx_stain_burr (fade 10 s)."})
    # ---------------- buildings
    SA = unit("stake", stake, "building", 2.0, footprint=[4, 4], folder="buildings",
              extra={"apron": {"file": put(stake.apron(), "buildings/stake/stake_apron.png"), "cell": [256, 128], "pivot": [128, 64],
                               "notes": "ground decal under the Stake, drawn below everything else"},
                     "beacon_px": [104, 30], "notes": "Option B cell 208x232 / pivot 104,168 replaces the Phase 1 prompt placeholder 160x176 / 80,144. Not a facing sprite (directions = [s], mirror = false). death holds on frame 5 (wreck)."})
    # ---------------- nodes + tiles
    SN = sinter.build()
    M["assets"].append({"id": "node_sinter_seam", "kind": "resource_node", "cell": list(sinter.CELL), "pivot": list(sinter.PIVOT),
        "footprint": [1, 1], "collision_radius": 0.5, "directions": ["s"], "mirror": False,
        "states": {"file": put(sheet(SN["depletion"], sinter.CELL), "tiles/node_sinter_seam/node_sinter_seam_depletion.png"),
                   "frames": 4, "order": sinter.STATES,
                   "look": "D33: warm rust/umber terraced slag mesa, ember-lit cracks, copper ore chips; opaque, never crystal; rocks are cool smooth domes",
                   "rule": "show col 0 while remaining > 2/3 of 1,800; col 1 while > 1/3; col 2 while > 0; col 3 (empty cinder) at 0"}})
    tb = tiles.build()["basin"]
    M["assets"].append({"id": "tile_basin", "kind": "tile", "cell": list(tiles.TILE), "pivot": list(tiles.TPIV),
        "file": put(sheet(tb, tiles.TILE), "tiles/basin/tile_basin.png"), "variants": tiles.VARIANTS,
        "notes": "seamless 64x32 diamonds; pick 'plain' ~60%, others ~8% each (seeded random per tile). Plateau/cliff tiles skipped (optional in Phase 1)."})
    for name, size, seed, fp, rad in (("rock_small", "small", 1, [1, 1], 0.5), ("rock_small_b", "small", 5, [1, 1], 0.5), ("rock_large", "large", 2, [2, 2], 1.0)):  # D33
        im, piv = tiles.rock(size, seed)
        M["assets"].append({"id": name, "kind": "obstacle", "cell": list(im.size), "pivot": list(piv), "footprint": fp,
                            "collision_radius": rad, "file": put(im, f"tiles/rocks/{name}.png"),
                            "notes": "impassable rock cluster; footprint/radius ruled by D33 (small 1x1 r0.5, large 2x2 r1.0). Cool, smooth, seamless: never confused with Sinter."})
    # ---------------- FX (world space)
    for slug, (anims, cell, piv, fps) in fx.build().items():
        e = {"id": slug, "kind": "fx", "cell": list(cell), "pivot": list(piv), "anims": {}}
        for a, rows in anims.items():
            rel = put(sheet(rows, cell), f"units/fx/{slug}.png" if len(anims) == 1 else f"units/fx/{slug}_{a}.png")
            n, f, loop = fps[a]
            e["anims"][a] = {"file": rel, "frames": len(rows[0]), "fps": f, "loop": loop, "rows": len(rows)}
        if slug == "fx_tracer":
            e["notes"] = "16 rows = screen angles 0,22.5,...,337.5 deg clockwise from east (+x right, +y down); pivot = bright head; move it along the shot in code (~1 frame/tick)."
        M["assets"].append(e)
    # ---------------- UI
    U = {"id": "ui", "kind": "ui", "notes": "virtual px; draw at integer UI scale U (U=2 at 1080p). World overlays (rings, bars) draw at Sov = max(S,2) per art_v5.", "parts": {}}
    for k, r in ui.RING_R.items():
        for sc in (1, 2):
            for host in (False, True):
                im, piv = ui.ring(r, sc, host)
                nm = f"ring_{k}_{'hostile' if host else 'own'}_s{sc}"
                U["parts"][nm] = {"file": put(im, f"ui/rings/{nm}.png"), "cell": list(im.size), "pivot": list(piv), "radius_tiles": r}
    U["parts"]["hp_bar"] = {"file": put(sheet(ui.hp_bars(), (24, 3)), "ui/hp_bar.png"), "cell": [24, 3],
        "rows": ["full green", "amber (<=66%)", "red (<=33%)", "empty"],
        "colors": {"frame": "#0E1020", **ui.HP}, "notes": "3 px tall; width ~75% of the unit cell; draw in code: 1 px frame + 1 px fill row, or stretch the middle column. Burr bars only when selected/damaged per art_v5."}
    U["parts"]["topbar_9slice"] = {"file": put(ui.topbar(), "ui/hud/topbar_9slice.png"), "cell": [48, 16], "slice": [16, 0, 16, 0]}
    U["parts"]["panel_9slice"] = {"file": put(ui.panel(), "ui/hud/panel_9slice.png"), "cell": [48, 48], "slice": [16, 16, 16, 16]}
    U["parts"]["minimap_frame"] = {"file": put(ui.minimap_frame(), "ui/hud/minimap_frame.png"), "cell": [168, 88], "inner": [4, 4, 160, 80]}
    st = ["normal", "hover", "pressed", "unaffordable"]
    U["parts"]["button"] = {"file": put(sheet([[ui.button(s) for s in st]], (28, 28)), "ui/hud/button_states.png"), "cell": [28, 28],
        "frames": st, "notes": "hidden = don't draw. Icon at +2,+2 (+3,+3 when pressed). Hotkey letter top-right in #FFB020 (engine font)."}
    I = ui.icons()
    U["parts"]["icons"] = {"file": put(sheet([[I[k] for k in ui.ICON_ORDER]], (24, 24)), "ui/icons/command_icons.png"), "cell": [24, 24],
        "order": ui.ICON_ORDER, "cards": {"rigger": ["move", "stop", "hold", "attack", "gather", "return"],
                                         "carbine": ["move", "stop", "hold", "attack", "patrol"], "stake": ["rigger", "carbine", "rally", "cancel"]}}
    U["parts"]["resource_icons"] = {"file": put(sheet([[ui.res_sinter(), ui.res_supply()]], (12, 12)), "ui/icons/resource_icons.png"),
                                    "cell": [12, 12], "order": ["sinter", "supply"]}
    cur = [ui.cur_default(), ui.cur_cross("#40F0E0", "#10A0B0"), ui.cur_cross("#FF3A3A", "#6A1838"), ui.cur_gather()]
    U["parts"]["cursors"] = {"file": put(sheet([cur], (16, 16)), "ui/cursors/cursors.png"), "cell": [16, 16],
        "order": ["default", "target", "attack", "gather"], "hotspots": [[0, 0], [7, 7], [7, 7], [6, 3]]}
    chips = ui.minimap_chips()
    for nm, im in zip(["sinter_4x4", "stake_5x5", "unit_dot", "structure_3x3", "enemy_dot"], chips):
        U["parts"][f"minimap_{nm}"] = {"file": put(im, f"ui/minimap/minimap_{nm}.png"), "cell": list(im.size)}
    U["parts"]["minimap_colors"] = {"terrain_basin": "#A08A5A", "terrain_basin_dark": "#7A6440", "rock": "#8A90B0", "sinter": "#7A3A1A chip, #C88050 top rim, #D06A30 ore, #FF5A1E ember",
        "own": "#40F0E0", "enemy": "#FF3A3A", "stake": "#FFFFF4 centre, #FFF08C ring", "fog_unexplored": "#0E1020", "camera_box": "#E6DCC4"}
    M["assets"].append(U)
    for a in M["assets"]: a.setdefault("phase", 1)
    with open(os.path.join(OUT, "manifest.json"), "w") as f: json.dump(M, f, indent=1)
    print("sheets palette-checked:", check_count)
    return RA, CA, BA, SA, SN, tb

if __name__ == "__main__":
    main()
