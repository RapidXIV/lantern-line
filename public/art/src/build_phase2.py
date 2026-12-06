"""Build the full kit (Phase 1 + Phase 2): runs build_all.main() for Phase 1 (unchanged outputs), then adds every
Phase 2 sheet, palette-checks it, rewrites manifest.json (every asset carries 'phase'), previews and the phase2 zip.
Run:  cd art_final/src && python3 build_phase2.py        (LL_FACINGS=8 python3 build_phase2.py for 8 facings)
lantern_line_art_phase1.zip is never touched."""
import json, os, zipfile
from PIL import Image
from common import *
import build_all as BA
from build_all import put, unit, M, MIRROR, EVENTS
import rigger, gaff, quill, scute, mortar, bld, sconce, barriers, nodes2, terrain, fx2, ui2

P3 = "phase-3-ready (GDD §13.2 lists it for Phase 3; built in the Phase 2 kit by request)"

def add(entry, phase=2):
    entry["phase"] = phase; M["assets"].append(entry); return entry

def anim_entry(rel, n, fps, loop, **kw):
    e = {"file": rel, "frames": n, "fps": fps, "loop": loop}; e.update(kw); return e

def unit2(*a, **k):
    unit(*a, **k); M["assets"][-1]["phase"] = 2; return M["assets"][-1]

def splat_rerender(fn):
    return (lambda d: fn(d)) if FACING_MODE == "8" else None

def main():
    BA.main()                                   # Phase 1 (rmtree + rebuild, identical output)
    n1 = len(M["assets"])
    # ---------------- Rigger Phase 2 states (added to the Phase 1 entry, tagged phase 2 per anim)
    R = rigger.build(phase2=True)
    rent = next(a for a in M["assets"] if a["id"] == "rigger")
    for anim in rigger.PHASE2_ANIMS:
        rows = R[anim]
        if FACING_MODE == "8": rows = BA.expand8({anim: rows})[anim]
        n, fps, loop = rigger.FPS[anim]
        rent["anims"][anim] = anim_entry(put(sheet(rows, rigger.CELL), f"units/rigger/rigger_{anim}.png"), n, fps, loop, phase=2)
    rent["anims"]["repair"]["event_frame"] = 1; rent["anims"]["gather_sedge"]["event_frame"] = 1
    rent["notes_phase2"] = ("repair = weld loop on a damaged structure (D31.6) and also the build/construct loop; spawn fx_weld_sparks at the claw on event frames. "
                            "gather_sedge = cutting loop at a Sedge stand; carry_sedge_idle/move = holding a Sedge bundle (instead of idle/move).")
    # ---------------- Units
    EVENTS.update({("gaff", "attack"): 1, ("bug_quill", "attack"): 2, ("bug_scute", "attack"): 3, ("bug_scute_hardened", "attack"): 3, ("mortar", "attack"): 1})
    e = unit2("gaff", gaff, "unit", 0.375, extra={"reach_tiles": 1.25, "attack_ring_R": 1.625,
        "notes": "pavise + short hook, melee reach 1.25 (edge-to-edge), no lash. attack frame 1 = hook hit (spawn fx_gaff_hook at the target). brace = kneel behind the planted pavise (Brace command); loop while braced."})
    def q_r(d):
        i, mv, at, de = quill.anims(d); return {"idle": i, "move": mv, "attack": at, "death": de}
    e = unit2("bug_quill", quill, "enemy", 0.35, rerender=splat_rerender(q_r), extra={"range_tiles": 6, "threat_ring_R": 6.35,
        "notes": "dorsal keratin fan; rears and flares on attack, frame 2 = spike leaves (spawn fx_quill_spike from the fan tip toward the target, fx_quill_hit on arrival). Death: spawn fx_stain_quill."})
    def s_r(hard):
        def f(d):
            i, mv, at, de = scute.anims(d, hard); return {"idle": i, "move": mv, "attack": at, "death": de}
        return f
    e = unit2("bug_scute", scute, "enemy", 0.75, rerender=splat_rerender(s_r(False)), extra={"path_class": "2-tile",
        "notes": "big-enemy size is visual sprite scale only; collision r 0.75 per balance_v2. attack frame 3 = mandible slam (spawn fx_scute_crush). Death: fx_stain_scute."})
    HS = scute.build(hardened=True)
    e = unit2("bug_scute_hardened", scute, "enemy", 0.75, A=HS, rerender=splat_rerender(s_r(True)), extra={"path_class": "2-tile", "affix": "hardened",
        "notes": "Hardened affix visual tell (W5): bone-rimmed plates + flank guards. Same cell/pivot/radius/frames as bug_scute; the UI shows the 'hardened' pip."})
    def m_r(d): return mortar.anims(d)
    e = unit2("mortar", mortar, "unit", 0.45, rerender=splat_rerender(m_r), extra={"range_tiles": 11, "min_range_tiles": 3,
        "attack_ring_R": 11.45, "deadzone_ring_R": 3.45, "splash_radii": [0.5, 1.0, 1.5], "status": P3,
        "notes": "attack only while deployed (deploy 5 -> deployed_idle loop -> attack; undeploy before move). attack frame 1 = fire: spawn fx_mortar_shell at the tube mouth, fx_incoming_impact at the target, fx_mortar_boom on landing. Show ring_mortar_deadzone while selected."})
    # ---------------- Buildings (Option B cells)
    for name, slug, fp, extra in (("yard", "yard", [3, 3], {"notes": "low bunkhouse, single front ramp (+u), gaffs racked under the eave. produce = trains Gaff."}),
                                  ("range", "range", [3, 3], {"notes": "foundry block + two silos; produce = trains Carbine (furnace door pulses)."}),
                                  ("pit", "pit", [3, 3], {"status": P3, "notes": "sunken gantry-pit, mortar tubes on the lip; produce = trains Mortar."}),
                                  ("billet", "billet", [2, 2], {"supply": 8, "notes": "+8 supply; crate bunk with olive tarp. No produce anim."})):
        n = bld.MODELS[name][1]; cell, piv = bld.SIZES[n]
        class _M: CELL, PIVOT = cell, piv; FPS = bld.FPS
        A = bld.build(name)
        ent = unit2(slug, _M, "building", {2: 1.0, 3: 1.5}[n], footprint=fp, folder="buildings", A=A, extra=extra)
        ent["apron_note"] = f"apron decal = {('192x96' if n == 3 else '128x64')} footprint diamond (engine-drawn or reuse ui ghost tint-free); masses scaled to Option B cell width"
        ent["anims"]["construction"]["state_set"] = "show col 0/1/2 at 0-33/33-66/66-100% build progress"
    # ---------------- Sconce family (8 unique rows, no mirror)
    for v, slug in (("base", "sconce"), ("hail", "sconce_hail"), ("lens", "sconce_lens"), ("pitch", "sconce_pitch")):
        A = sconce.build(v)
        ent = {"id": slug, "kind": "turret", "cell": list(sconce.CELL), "pivot": list(sconce.PIVOT), "footprint": [2, 2],
               "collision_radius": 1.0, "directions": sconce.DIRS8, "mirror": False, "anims": {}}
        for anim, rows in A.items():
            fps = (sconce.FPS_LENS.get(anim) if v == "lens" else None) or sconce.FPS[anim]
            ent["anims"][anim] = anim_entry(put(sheet(rows, sconce.CELL), f"buildings/{slug}/{slug}_{anim}.png"), fps[0], fps[1], fps[2])
            if len(rows) == 1: ent["anims"][anim]["rows"] = 1
        ent["anims"]["fire"]["event_frame"] = 0
        ent["attack_ring_R"] = 7.0 if v == "base" else 8.0
        ent["fx"] = {"base": "fx_carbine_muzzle + fx_tracer (baked flash on fire frame 0)", "hail": "fx_hail_tracer each frame while firing + fx_impact",
                     "lens": "fx_lens_beam from the dish (stage ramps 2->4 px) + fx_lens_hit", "pitch": "fx_pitch_jet (dir8) on frame 0, fx_pitch_glob lob, fx_pitch_splash + fx_pitch_pool on landing"}[v]
        ent["notes"] = ("turret rows = 8 unique facings (art_v5), never mirrored. idle blinks the beacon. death/construction are 1-row (facing-free)."
                        + (" Lens: fire = 4@12 emitter pulse loop while channeling." if v == "lens" else ""))
        add(ent)
    # ---------------- Barriers
    B = barriers.build()
    bc, bp = list(barriers.CELL), list(barriers.PIVOT)
    add({"id": "wattle", "kind": "barrier", "cell": bc, "pivot": bp, "footprint": [1, 1], "collision_radius": 0.5,
         "autotile": {"file": put(sheet(B["wattle"], barriers.CELL), "buildings/wattle/wattle_autotile.png"), "frames": 16,
                      "index": "column = neighbour mask; bit 1 = NE (v-1), 2 = SE (u+1), 4 = SW (v+1), 8 = NW (u-1); a neighbour counts if it is Wattle or Gate"},
         "damaged": {"file": put(sheet(B["wattle_damaged"], barriers.CELL), "buildings/wattle/wattle_damaged.png"), "frames": 16, "rule": "same mask index; use at <= 50% HP"},
         "anims": {"death": anim_entry(put(sheet(B["wattle_death"], barriers.CELL), "buildings/wattle/wattle_death.png"), 3, 8, False)},
         "notes": "sedge palisade 16 px tall; 1-tile segment."})
    for ax in ("u", "v"):
        g = B["gate"][ax]
        add({"id": f"gate_{ax}", "kind": "barrier", "cell": bc, "pivot": bp, "footprint": [1, 1], "collision_radius": 0.5,
             "orientation": "run along grid u (NW<->SE neighbours)" if ax == "u" else "run along grid v (NE<->SW neighbours)",
             "states": {"file": put(sheet([[g["closed"], g["open"], g["locked"]]], barriers.CELL), f"buildings/gate/gate_{ax}_states.png"), "frames": 3, "order": ["closed", "open", "locked"]},
             "anims": {"toggle": anim_entry(put(sheet([g["toggle"]], barriers.CELL), f"buildings/gate/gate_{ax}_toggle.png"), 4, 12, False,
                                            notes="closed->open; play reversed to close")},
             "notes": "jambs meet the Wattle run ends (Wattle treats Gate as a neighbour). cyan lintel seam; locked = brass padlock pip on the lintel. Open gap >= 8 px. Auto open/close for own units; Lock toggle."})
    tr = []
    order = []
    for (ax, dp), ims in B["trench"].items():
        tr.append(ims); order.append(f"{ax}_{'deep' if dp else 'shallow'}")
    add({"id": "trench", "kind": "barrier", "cell": bc, "pivot": bp, "footprint": [1, 1], "collision_radius": 0.5, "status": P3,
         "states": {"file": put(sheet(tr, barriers.CELL), "buildings/trench/trench_fill_states.png"), "rows": order, "frames": 4,
                    "order": ["empty", "third", "two_thirds", "packed"], "rule": "col by fill: 0, >0, >=1/3, >=2/3 .. Packed at capacity (passable scar patch)"},
         "notes": "a cut in the crust with sharpened sedge stakes; bugs visibly pile in. Interior below ground is pre-clipped to the near lip. Meter: ui part trench_meter."})
    # ---------------- Nodes
    N = nodes2.build()
    add({"id": "node_naphtha_vent", "kind": "resource_node", "cell": list(nodes2.VENT_CELL), "pivot": list(nodes2.VENT_PIV), "footprint": [2, 2], "collision_radius": 1.0,
         "states": {"file": put(sheet(N["vent_states"], nodes2.VENT_CELL), "tiles/node_naphtha_vent/node_naphtha_vent_states.png"), "frames": 4, "order": nodes2.VENT_STATES,
                    "rule": "fixed stock 600 (D31): col 0 > 2/3, col 1 > 1/3, col 2 > 0, col 3 dry"},
         "anims": {"idle": anim_entry(put(sheet(N["vent_idle"], nodes2.VENT_CELL), "tiles/node_naphtha_vent/node_naphtha_vent_idle.png"), 3, 4, True, notes="full state only: throat bubble")},
         "notes": "dark crust cone, black throat, dull-copper seep. No Derrick in Phase 2 (D31); Derrick-on-vent is Phase 3, not drawn."})
    add({"id": "node_sedge", "kind": "resource_node", "cell": list(nodes2.SEDGE_CELL), "pivot": list(nodes2.SEDGE_PIV), "footprint": [1, 1], "collision_radius": 0.5,
         "states": {"file": put(sheet(N["sedge_states"], nodes2.SEDGE_CELL), "tiles/node_sedge/node_sedge_states.png"), "frames": 4, "order": nodes2.SEDGE_STATES,
                    "rule": "dense > 1/2 left, thinned > 0, stubble at 0, regrowing while it regrows"},
         "anims": {"idle": anim_entry(put(sheet(N["sedge_idle"], nodes2.SEDGE_CELL), "tiles/node_sedge/node_sedge_idle.png"), 2, 2, True, notes="dense: wind sway")}})
    add({"id": "welt", "kind": "spawn_decal", "cell": list(nodes2.WELT_CELL), "pivot": list(nodes2.WELT_PIV), "footprint": [2, 2], "collision_radius": None,
         "anims": {"idle": anim_entry(put(sheet(N["welt_idle"], nodes2.WELT_CELL), "tiles/welt/welt_idle.png"), 2, 2, True),
                   "pulse": anim_entry(put(sheet(N["welt_pulse"], nodes2.WELT_CELL), "tiles/welt/welt_pulse.png"), 6, 10, False, notes="play as a wave spawns; morphs rise from the core"),
                   "announced": anim_entry(put(sheet(N["welt_announced"], nodes2.WELT_CELL), "tiles/welt/welt_announced.png"), 2, 4, True,
                                           notes="overlay: 2 px hp-red ring at ~1 Hz while the Welt is announced (with ui welt_edge_arrow on screen edges)")},
         "notes": "walkable ground decal (draw under units)."})
    # ---------------- Terrain
    T = terrain.build()
    add({"id": "tile_plateau", "kind": "tile", "cell": list(terrain.CELL), "pivot": list(terrain.PIVOT),
         "file": put(sheet(T["plateau_top"], terrain.CELL), "tiles/plateau/tile_plateau_top.png"), "variants": terrain.TOP_VARIANTS,
         "notes": "high-ground interior tiles (no low neighbours). Drawn 16 px up: pivot = tile centre at LOW ground level. High ground = vision only (D31)."})
    add({"id": "tile_cliff", "kind": "tile", "cell": list(terrain.CELL), "pivot": list(terrain.PIVOT),
         "file": put(sheet(T["cliff"], terrain.CELL), "tiles/plateau/tile_cliff_autotile.png"), "frames": 16,
         "index": "column = mask of LOW 4-neighbours; bit 1 = NE (v-1), 2 = SE (u+1), 4 = SW (v+1), 8 = NW (u-1). Col 0 = plateau_top plain.",
         "notes": "16 px cliff step. Front (S/E) lips lit per palette_b item 1: ridge rim on the SW-facing run, ridge light on the SE-facing run; back edges ridge light. Inner corners need no extra piece (neighbour faces cover them). Draw plateau tiles in the normal depth order after low tiles of the same row."})
    add({"id": "tile_ramp", "kind": "tile", "cell": list(terrain.CELL), "pivot": list(terrain.PIVOT),
         "file": put(sheet(T["ramp"], terrain.CELL), "tiles/plateau/tile_ramp.png"), "order": terrain.RAMP_DIRS,
         "notes": "column = downhill direction; ramps count as low ground. The uphill end abuts a plateau tile."})
    # ---------------- FX
    for slug, spec in fx2.build().items():
        anims, cell, piv, fps = spec[:4]; more = spec[4] if len(spec) > 4 else {}
        e = {"id": slug, "kind": "fx", "cell": list(cell), "pivot": list(piv), "anims": {}}
        for a, rows in anims.items():
            rel = put(sheet(rows, cell), f"units/fx/{slug}.png" if len(anims) == 1 else f"units/fx/{slug}_{a}.png")
            n, f, loop = fps[a]
            e["anims"][a] = {"file": rel, "frames": len(rows[0]), "fps": f, "loop": loop, "rows": len(rows)}
        e.update(more); add(e)
    # ---------------- UI
    U = {"id": "ui_phase2", "kind": "ui", "notes": "Phase 2 UI parts; same rules as 'ui' (virtual px, integer scale).", "parts": {}}
    I, UP = ui2.icons()
    U["parts"]["command_icons_p2"] = {"file": put(sheet([[I[k] for k in ui2.ICON_ORDER2]], (24, 24)), "ui/icons/command_icons_phase2.png"), "cell": [24, 24],
                                      "order": ui2.ICON_ORDER2, "cards": ui2.CARDS2,
                                      "notes": "Phase 1 icons (move, stop, hold, attack, patrol, gather, return, rigger, carbine, rally, cancel) stay in command_icons.png. Gaff 'Hook' is hidden in Phase 2."}
    U["parts"]["upgrade_icons"] = {"file": put(sheet([[UP[k] for k in ui2.UPGRADE_ORDER]], (24, 24)), "ui/icons/upgrade_icons.png"), "cell": [24, 24], "order": ui2.UPGRADE_ORDER,
                                   "notes": "amber chevron badge = upgrade"}
    U["parts"]["resource_icons_p2"] = {"file": put(sheet([[ui2.res_naphtha(), ui2.res_sedge()]], (12, 12)), "ui/icons/resource_icons_phase2.png"), "cell": [12, 12], "order": ["naphtha", "sedge"]}
    for n in (1, 2, 3, 4):
        U["parts"][f"ghost_{n}x{n}"] = {"file": put(sheet([[ui2.ghost(n, k) for k in ("valid", "invalid", "warning")]], (64 * n, 32 * n)), f"ui/ghosts/ghost_{n}x{n}.png"),
                                        "cell": [64 * n, 32 * n], "pivot": [32 * n, 16 * n], "order": ["valid", "invalid", "warning"],
                                        "notes": "footprint diamond under the static build ghost (the building sprite itself is drawn at reduced opacity by the engine, or tinted with these edges)."}
    for k, (R, style) in ui2.RINGS.items():
        im, piv = ui2.ring_px(R, style)
        U["parts"][f"ring_{k}"] = {"file": put(im, f"ui/rings/ring_{k}.png"), "cell": list(im.size), "pivot": list(piv), "R_tiles": R, "style": style}
    for k, radii in (("mortar_splash", [0.5, 1.0, 1.5]), ("pitch_pool", [1.25])):
        im, piv = ui2.splash_preview(radii)
        U["parts"][f"ring_{k}_preview"] = {"file": put(im, f"ui/rings/ring_{k}_preview.png"), "cell": list(im.size), "pivot": list(piv), "radii_tiles": radii, "style": "splash"}
    U["parts"]["ring_styles"] = {"own_attack": "2 px dashed (8 on / 8 off) #40F0E0 back arc / #10A0B0 front arc", "enemy_threat": "2 px dashed #FFA0B0 / #B03A5C",
        "lamp_vision": "dotted #FFF08C / #D8A238", "mortar_deadzone": "solid 2 px #FF3A3A + Bayer hatch #6A1838", "splash_preview": "nested 1 px #FFB020 / #FF5A1E",
        "R": "R = attacker collision radius + range (edge-to-edge, D13); half-axes 45.25R x 22.63R px at S=1",
        "note": "PNG rings are S=1 references; at S>1 the engine should draw the same style procedurally (large rings are big bitmaps). sconce_lamp_vision R 8 is an art placeholder until the balance doc names a vision radius."}
    U["parts"]["wave_bell"] = {"file": put(sheet([[ui2.bell(False), ui2.bell(True)]], (16, 16)), "ui/hud/wave_bell.png"), "cell": [16, 16], "order": ["idle", "ready (call early)"]}
    U["parts"]["welt_edge_arrow"] = {"file": put(sheet([[ui2.edge_arrow(0), ui2.edge_arrow(1)]], (16, 16)), "ui/hud/welt_edge_arrow.png"), "cell": [16, 16],
                                     "pivot": [14, 8], "notes": "points east; engine rotates in 45 deg steps or mirrors; 2-frame nudge at 4 fps"}
    U["parts"]["wave_pips"] = {"file": put(sheet([[ui2.pip(k) for k in ("elite", "boss", "hardened")]], (8, 8)), "ui/hud/wave_pips.png"), "cell": [8, 8], "order": ["elite", "boss", "hardened"]}
    hi, lo = ui2.chip("HIGH", "#B4BAD4"), ui2.chip("LOW", "#C8B07A")
    U["parts"]["ground_chip_high"] = {"file": put(hi, "ui/hud/ground_chip_high.png"), "cell": list(hi.size)}
    U["parts"]["ground_chip_low"] = {"file": put(lo, "ui/hud/ground_chip_low.png"), "cell": list(lo.size)}
    U["parts"]["trench_meter"] = {"file": put(sheet([[ui2.trench_meter(f)] for f in (0.0, 0.33, 0.66, 1.0)], (24, 3)), "ui/hud/trench_meter.png"), "cell": [24, 3],
                                  "rows": ["0", "1/3", "2/3", "packed"], "notes": "24x3 over the segment whenever fill > 0; or draw procedurally (frame #0E1020, empty #2A0C1A, fill #B03A5C)."}
    U["parts"]["gate_chips"] = {"file": put(sheet([[ui2.gate_chip(s) for s in ("open", "closed", "locked")]], (5, 5)), "ui/minimap/gate_chips.png"), "cell": [5, 5], "order": ["open", "closed", "locked"]}
    for k, im in ui2.minimap_chips2().items():
        U["parts"][f"minimap_{k}"] = {"file": put(im, f"ui/minimap/minimap_{k}.png"), "cell": list(im.size)}
    add(U)
    for a in M["assets"][:n1]: a.setdefault("phase", 1)
    for a in M["assets"][n1:]: a.setdefault("phase", 2)
    M["version"] = "phase2-1 (full kit: Phase 1 D33 reissue + Phase 2)"
    M["facing_mode"] = FACING_MODE
    M["conventions"]["phase"] = "phase = 1 or 2: the production phase that delivered the asset (anims added later carry their own 'phase'); status 'phase-3-ready' = in GDD §13.2 Phase 3 scope, delivered early."
    M["conventions"]["turrets"] = "kind 'turret' (Sconce family): 8 unique facing rows in 'directions' order, mirror = false (art_v5)."
    with open(os.path.join(ROOT, "manifest.json"), "w") as f: json.dump(M, f, indent=1)
    print("assets:", len(M["assets"]), "sheets palette-checked:", BA.check_count)

def zip_all():
    out = os.path.join(ROOT, "lantern_line_art_phase2.zip")
    with zipfile.ZipFile(out, "w", zipfile.ZIP_DEFLATED) as z:
        for top in ("manifest.json", "README.md"):
            z.write(os.path.join(ROOT, top), top)
        for d in ("units", "buildings", "tiles", "ui", "previews"):
            for root, _, files in os.walk(os.path.join(ROOT, d)):
                for fn in sorted(files):
                    if fn.endswith(".py") or "d33_before" in root: continue
                    p = os.path.join(root, fn); z.write(p, os.path.relpath(p, ROOT))
        for root, _, files in os.walk(os.path.join(ROOT, "src")):
            for fn in sorted(files):
                if fn.endswith(".py"): p = os.path.join(root, fn); z.write(p, os.path.relpath(p, ROOT))
    return out

if __name__ == "__main__":
    import sys
    main()
    if "--zip" in sys.argv: print(zip_all())
