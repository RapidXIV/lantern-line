"""Phase 3a (D46) builder: vent (map-placeable + re-crust), Derrick, Hardpan, Cairn (+ expansion site), Rigger quarry/carry.
APPEND-ONLY: loads the existing manifest.json, drops any previous phase-3 additions (idempotent), writes ONLY new PNGs,
appends phase: 3 entries, then previews + lantern_line_art_phase3a.zip. Never reruns build_all / build_phase2
(those rmtree), so every Phase 1/2 PNG and both earlier zips stay byte-identical.
Run:  cd art_final/src && python3 build_phase3a.py --zip"""
import json, os, sys, zipfile
from common import *
import build_all as BA
from build_all import put
import econ3 as E, rigger

# ---- sizes: confirmed (D51 / phase3_balance_draft.md §0). Edit here if Balance numbers move.
SIZES = {
    "derrick":        {"footprint": [2, 2], "collision_radius": 1.0, "provisional": False, "source": "balance_v2 §2 (2x2 structures r 1.0)"},
    "cairn":          {"footprint": [3, 3], "collision_radius": 1.5, "provisional": False, "source": "balance_v2 §2 (3x3 structures r 1.5)"},
    "hardpan_small":  {"footprint": [1, 1], "collision_radius": 0.5, "provisional": False, "source": "phase3_balance_draft.md §0 / D51 (confirmed; 1x1 r 0.5, holds 1,000; was D46 placeholder)"},
    "hardpan_large":  {"footprint": [2, 2], "collision_radius": 1.0, "provisional": False, "source": "phase3_balance_draft.md §0 / D51 (confirmed; 2x2 r 1.0, holds 2,000; was D46 placeholder)"},
}
NUM = {"vent_stock_home": 1800, "vent_stock_rich": 2500, "recrust_delay_s": 220, "recrust_rate": 0.12, "recrust_cap": 300,
       "hardpan_small": 1000, "hardpan_large": 2000, "derrick_riggers": 3}

def man_path(): return os.path.join(ROOT, "manifest.json")

def strip_phase3(M):
    M["assets"] = [a for a in M["assets"] if a.get("phase") != 3]
    for a in M["assets"]:
        if "anims" in a:
            for k in [k for k, v in a["anims"].items() if isinstance(v, dict) and v.get("phase") == 3]: del a["anims"][k]
        for k in [k for k in a if k.endswith("_p3") or k in ("phase3", "notes_phase3")]: del a[k]

def anim_entry(rel, n, fps, loop, **kw):
    e = {"file": rel, "frames": n, "fps": fps, "loop": loop}; e.update(kw); return e

def rows_sheet(A, fps, folder, slug, cell):
    out = {}
    for anim, rows in A.items():
        n, f, loop = fps[anim]; assert all(len(r) == n for r in rows), (slug, anim)
        out[anim] = anim_entry(put(sheet(rows, cell), f"{folder}/{slug}/{slug}_{anim}.png"), n, f, loop)
    return out

def main():
    M = json.load(open(man_path())); strip_phase3(M)
    byid = {a["id"]: a for a in M["assets"]}
    # ------------------------------------------------------------ (1) Naphtha vent: map-placeable, re-crust, per-state idles
    V = byid["node_naphtha_vent"]
    V["states_p3"] = {"file": put(sheet([[E.vent3(s) for s in E.VENT_STATES3]], E.VENT_CELL), "tiles/node_naphtha_vent/node_naphtha_vent_states_p3.png"),
        "frames": 5, "order": E.VENT_STATES3, "phase": 3,
        "rule": (f"stock {NUM['vent_stock_home']:,} N at home and Cairn-site vents, {NUM['vent_stock_rich']:,} N at rich vents (D51; replaces the earlier flat 2,500 and the D31 600 stock). "
                 "State columns are relative to that vent's own pool: col 0 full > 2/3 · col 1 half > 1/3 · col 2 low > 0 · "
                 f"col 3 dry = 0 for the first {NUM['recrust_delay_s']} s · col 4 recrust once re-crust starts ({NUM['recrust_delay_s']} s after empty, "
                 f"{int(NUM['recrust_rate']*100)}% rate, banks to {NUM['recrust_cap']} then stops). A banked vent (1-{NUM['recrust_cap']}) keeps showing col 4 "
                 "(never jumps back to full); draining it to 0 again shows col 3 and restarts the 220 s timer. Cols 0-3 are pixel-identical to the Phase 2 states sheet.")}
    for st in ("half", "low", "recrust"):
        V["anims"][f"idle_{st}"] = anim_entry(put(sheet([[E.vent3(st, k) for k in range(3)]], E.VENT_CELL), f"tiles/node_naphtha_vent/node_naphtha_vent_idle_{st}.png"),
                                              3, 4 if st != "recrust" else 2, True, phase=3,
                                              notes={"half": "bubble + sheen bead (smaller than full)", "low": "small bubble + bead", "recrust": "slow glint on the returning rivulet (2 fps)"}[st])
    V["anims"]["idle"]["notes_p3"] = "Phase 3: plays for state full; idle_half / idle_low / idle_recrust for the others; dry is static."
    V["ground_p3"] = {"file": put(E.vent_ground(), "tiles/node_naphtha_vent/node_naphtha_vent_ground.png"), "cell": [128, 64], "pivot": [64, 32], "phase": 3,
                      "pickable": False, "blocks_pathing": False,
                      "notes": "optional oily scorch decal drawn on the terrain layer under a placed vent (and under a Derrick-on-vent) so it sits in the basin. Non-blocking and non-pickable (D49 / D68)."}
    V["phase3"] = {"placeable": True, "stock": {"home_and_cairn_sites": NUM["vent_stock_home"], "rich": NUM["vent_stock_rich"]},
        "recrust": {"delay_s": NUM["recrust_delay_s"], "rate": NUM["recrust_rate"], "cap": NUM["recrust_cap"]},
        "placement": {"ring0": "2 vents at the Stake (D3, GDD §5)", "cairn_site": "1 vent per Cairn site (D49; gameplay draft wins)",
                      "rich_field": "1 per rich Ring 2 field; rich vents (load 6) reuse this art unchanged",
                      "footprint_blocks": True, "notes": "footprint 2x2 r1.0 unchanged; buildable only by a Derrick (ghost snaps to the throat, UI/UX 3.2)."},
        "derrick_stack": "while a Derrick stands, hide this vent sprite and draw derrick (its sheets include the vent cone, correctly depth-sorted). On Derrick death the last death frame shows the bare vent + rubble; then swap back to this vent at its current state.",
        "minimap": "reuse ui minimap_naphtha_3x3 (copper diamond)"}
    V["notes_phase3"] = "Phase 3a: placed on maps; re-crust state + per-state idles + ground decal added as new files. Phase 2 sheets unchanged."
    # ------------------------------------------------------------ (2) Derrick (pumpjack jacked into the vent throat)
    DA = E.derrick_anims()
    ent = {"id": "derrick", "kind": "building", "cell": list(E.DER_CELL), "pivot": list(E.DER_PIV), "directions": ["s"], "mirror": False,
           "footprint": SIZES["derrick"]["footprint"], "collision_radius": SIZES["derrick"]["collision_radius"],
           "size_source": SIZES["derrick"]["source"], "anims": rows_sheet(DA, E.DER_FPS, "buildings", "derrick", E.DER_CELL)}
    ent["anims"]["construction"]["state_set"] = "show col 0/1/2 at 0-33/33-66/66-100% build progress (vent cone always whole)"
    ent["anims"]["working"]["event_frame"] = 2
    ent["anims"]["idle"]["notes"] = "no Riggers working: beam parked, cyan status blink"
    ent["anims"]["working"]["notes"] = "1-3 Riggers drawing: beam rocks, crank turns, copper drip at the collar, sight glass fills; frame 2 = stroke (optional 'Naphtha +' tick)"
    ent["anims"]["idle_dry"]["notes"] = "vent empty / re-crusting: cracked cold cone, beam level, slow dim teal blink (a Derrick on an empty vent stays standing and trickles)"
    ent["work_points"] = {"world_units": [list(p) for p in E.DER_WORK], "px": [E.w2px(x, y) for x, y in E.DER_WORK],
                          "order": ["crank (SE)", "front skid (SW)", "tank valve (W)"], "marker": "ui part derrick_work_point (drawn while selected)",
                          "notes": "3 Riggers saturate (balance_v2); brass floor pads are baked into the sprite at these points."}
    ent["build"] = {"on": "free node_naphtha_vent only", "ghost": "2x2 ghost snaps to the vent throat; invalid elsewhere ('Needs a free vent')"}
    ent["notes"] = ("skeletal pumpjack: A-frame samson post, walking beam + horsehead over the throat, polished rod into an open collar (the dark well stays visible), "
                    "crank/counterweights behind, small tank + pipe on the W side. Steel/brass/team trim, copper = Naphtha only; never lamp-core, never #FF8A28. "
                    "Sheets include the vent cone (the stack is baked so depth sorting is correct).")
    ent["apron_note"] = "apron decal = 128x64 footprint diamond; node_naphtha_vent ground_p3 decal may stay under it"
    ent["phase"] = 3; M["assets"].append(ent)
    # ------------------------------------------------------------ (3) Hardpan outcrops + Rigger quarry / carry
    for size in ("small", "large"):
        key = f"hardpan_{size}"; cell, piv = E.HP_CELL[size]
        e = {"id": f"node_{key}", "kind": "resource_node", "cell": list(cell), "pivot": list(piv),
             "footprint": SIZES[key]["footprint"], "collision_radius": SIZES[key]["collision_radius"],
             "size_source": SIZES[key]["source"],
             "blocks_pathing": True, "pickable": True,
             "quarried": {"blocks_pathing": False, "pickable": False, "notes": "col 3 (quarried-out) is a non-blocking, non-pickable rubble decal (D49 / D68)."},
             "states": {"file": put(sheet([[E.hardpan(size, s) for s in E.HP_STATES]], cell), f"tiles/node_hardpan/node_hardpan_{size}_states.png"),
                        "frames": 4, "order": E.HP_STATES,
                        "rule": f"outcrop {NUM[key]:,} (D51 / phase3_balance_draft.md §0; size reads as richness): col 0 untouched > 2/3 · col 1 faces cut > 1/3 · col 2 cut deep > 0 · col 3 quarried-out (0). Finite: no re-crust."},
             "gather": {"rigger_anim": "quarry", "carry": "carry_hardpan_idle / carry_hardpan_move", "per_trip": 3, "seconds": 4.0},
             "minimap": "ui_phase3a minimap_hardpan_bar_3x1 (pale bar)",
             "notes": ("cool pan-rock SLABS: flat pale tops, straight cut faces, sand strata bands, half-drill grooves on fresh cuts, straight top joints. "
                       "Never round (rocks) and never warm/glowing (Sinter). quarried-out keeps low stubs + a straight-edged quarry scar; "
                       "it is a non-blocking, non-pickable rubble decal (D49 / D68)."),
             "phase": 3}
        if SIZES[key]["provisional"]:
            e["provisional"] = True
            e["provisional_fields"] = ["footprint", "collision_radius"]
        M["assets"].append(e)
    R = rigger.build(phase2=True, phase3=True)
    rent = byid["rigger"]
    for anim in rigger.PHASE3A_ANIMS:
        rows = R[anim]
        if FACING_MODE == "8": rows = BA.expand8({anim: rows})[anim]
        n, fps, loop = rigger.FPS[anim]
        rent["anims"][anim] = anim_entry(put(sheet(rows, rigger.CELL), f"units/rigger/rigger_{anim}.png"), n, fps, loop, phase=3)
    rent["anims"]["quarry"]["event_frame"] = 1
    rent["notes_phase3"] = "quarry = claw strike on a Hardpan face, pale stone spall on event frame 1; carry_hardpan_idle/move = holding a cut Hardpan block."
    # ------------------------------------------------------------ (4) Cairn + expansion site
    CA = E.cairn_anims()
    ent = {"id": "cairn", "kind": "building", "cell": list(E.CAIRN_CELL), "pivot": list(E.CAIRN_PIV), "directions": ["s"], "mirror": False,
           "footprint": SIZES["cairn"]["footprint"], "collision_radius": SIZES["cairn"]["collision_radius"], "size_source": SIZES["cairn"]["source"],
           "anims": rows_sheet(CA, E.CAIRN_FPS, "buildings", "cairn", E.CAIRN_CELL), "supply": 6}
    ent["anims"]["construction"]["state_set"] = "show col 0/1/2 at 0-33/33-66/66-100% build progress"
    ent["anims"]["deposit"]["state_set"] = "flash one frame (~0.15 s) on a Rigger deposit: col 0 Sinter (SE hopper) · 1 Hardpan (SW) · 2 Naphtha (NW) · 3 Sedge (NE)"
    ent["anims"]["idle"]["notes"] = "small dim beacon blink (no rays, no landing disk)"
    ent["drop_off"] = {"accepts": ["sinter", "naphtha", "sedge", "hardpan"], "hoppers": {"sinter": "SE", "hardpan": "SW", "naphtha": "NW", "sedge": "NE"}}
    ent["site"] = "fixed expansion sites only (D46); see expansion_site"
    ent["notes"] = ("lesser Stake, never a look-alike: square dressed-stone pad (Stake = octagonal plated disk), squat stepped survey cairn, one short mast with a "
                    "sconce-sized beacon cage. Total height ~1/3 of the Stake; 4 drop-off hoppers rimmed in brass with a resource-tinted fill. +6 supply, lamp.")
    ent["apron_note"] = "apron decal = 192x96 footprint diamond; the expansion_site decal sits under it"
    ent["phase"] = 3; M["assets"].append(ent)
    M["assets"].append({"id": "expansion_site", "kind": "decal", "cell": [192, 96], "pivot": [96, 48], "footprint": [3, 3], "collision_radius": None,
        "pickable": False, "blocks_pathing": False,
        "file": put(E.site_decal(), "tiles/expansion_site/expansion_site_decal.png"),
        "marker": {"file": put(sheet([[E.site_marker(0), E.site_marker(1)]], (192, 96)), "ui/ghosts/cairn_site_marker.png"), "cell": [192, 96], "pivot": [96, 48],
                   "frames": 2, "fps": 4, "loop": True, "pickable": False, "blocks_pathing": False,
                   "notes": "draw ONLY while a Cairn ghost is armed (or in the Economy overlay), UI/UX 3.1. Lamp-gold diamond + corner ticks; the rally stays a cyan flag + long dashes. Non-blocking and non-pickable (D49 / D68)."},
        "notes": "permanent terrain decal on each authored Cairn site: 4 bone-flag survey pegs + a scuffed sand claim diamond. Hidden under a built Cairn. Neutral (no team colour). Non-blocking and non-pickable (D49 / D68).",
        "phase": 3})
    # ------------------------------------------------------------ UI
    icons = {"derrick": E.icon_derrick(), "cairn": E.icon_cairn()}
    order = ["derrick", "cairn"]
    U = {"id": "ui_phase3a", "kind": "ui", "phase": 3, "notes": "Phase 3a UI parts; same rules as 'ui' (virtual px, integer scale).", "parts": {}}
    U["parts"]["command_icons_p3a"] = {"file": put(sheet([[icons[k] for k in order]], (24, 24)), "ui/icons/command_icons_phase3a.png"), "cell": [24, 24], "order": order,
        "cards": {"build_card_phase3a": ["derrick", "cairn"], "derrick": ["salvage"], "cairn": ["salvage"]},
        "notes": "Build card keys D (Derrick) / C (Cairn) per UI/UX draft; Derrick and Cairn cards show Salvage only (existing icon)."}
    U["parts"]["resource_icons_p3a"] = {"file": put(sheet([[E.res_hardpan()]], (12, 12)), "ui/icons/resource_icons_phase3a.png"), "cell": [12, 12], "order": ["hardpan"],
        "notes": "HUD slot order Sinter, Naphtha, Sedge, Hardpan (UI/UX draft §2)."}
    for k, im in E.minimap_chips3().items():
        U["parts"][f"minimap_{k}"] = {"file": put(im, f"ui/minimap/minimap_{k}.png"), "cell": list(im.size)}
    U["parts"]["derrick_work_point"] = {"file": put(E.work_point_marker(), "ui/hud/derrick_work_point.png"), "cell": [9, 5], "pivot": [4, 2],
                                        "notes": "drawn at each derrick.work_points px while the Derrick is selected"}
    M["assets"].append(U)
    # ------------------------------------------------------------ manifest
    M["version"] = "phase3a-2 (full kit: Phase 1 + Phase 2 + Phase 3a vent/Derrick/Hardpan/Cairn; D68 docs: D49/D51 sizes and stocks)"
    M["conventions"]["phase"] = ("phase = 1, 2 or 3: the production phase that delivered the asset (anims/keys added later carry their own 'phase' or a _p3 suffix); "
                                 "status 'phase-3-ready' = in GDD §13.2 Phase 3 scope, delivered early.")
    M["conventions"]["provisional"] = ("provisional: true = placeholder size until Balance Bot confirms; the fields are listed in provisional_fields "
                                       "(edit SIZES in src/build_phase3a.py). Hardpan footprints were confirmed in phase3_balance_draft.md §0 / D51; no current asset is provisional.")
    M["conventions"]["picking"] = ("click picking is alpha-accurate against the sprite (D58/D60). Recommended threshold: alpha >= 128 (D68). "
                                   "A 28x28 px minimum pad applies around the pivot at 1x. Assets or states with pickable: false are not click targets "
                                   "(vent ground_p3, expansion_site decal, cairn_site_marker, quarried-out Hardpan).")
    with open(man_path(), "w") as f: json.dump(M, f, indent=1)
    print("assets:", len(M["assets"]), "new sheets palette-checked:", BA.check_count)

def zip_all():
    out = os.path.join(ROOT, "lantern_line_art_phase3a.zip")
    with zipfile.ZipFile(out, "w", zipfile.ZIP_DEFLATED) as z:
        for top in ("manifest.json", "README.md", "palette_b_enemy_v2.md"):
            z.write(os.path.join(ROOT, top), top)
        for d in ("units", "buildings", "tiles", "ui", "previews"):
            for root, _, files in sorted(os.walk(os.path.join(ROOT, d))):
                for fn in sorted(files):
                    if fn.endswith(".py") or "d33_before" in root: continue
                    p = os.path.join(root, fn); z.write(p, os.path.relpath(p, ROOT))
        for fn in sorted(os.listdir(os.path.join(ROOT, "src"))):
            if fn.endswith(".py"): z.write(os.path.join(ROOT, "src", fn), "src/" + fn)
    return out

if __name__ == "__main__":
    main()
    if "--previews" in sys.argv or "--zip" in sys.argv:
        import previews3a; previews3a.main()
    if "--zip" in sys.argv: print(zip_all())
