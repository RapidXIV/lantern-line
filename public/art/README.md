# Lantern Line: Phase 1 + Phase 2 + Phase 3a art (Option B, palette_b + D76 enemy_v2)

Production sprites for the Phase 1 playable slice (D21 + GDD §13.1) and the Phase 2 kit (GDD §13.2, provisional). Every manifest asset carries `"phase": 1` or `2`; Phase 1 entries and PNGs are byte-identical to the D33 reissue (`lantern_line_art_phase1.zip`, untouched). Art direction is locked to **Option B** (D30): palette_b (48 colours) plus the D76 enemy extension (palette_b_enemy_v2, +16 hues, total 64), with the Option B scale. Every PNG is palette-checked against those 64 colours, and is fully opaque or fully transparent.

**Read `manifest.json` for all numbers.** It lists each asset's file, cell, pivot, directions, frames, fps, loop, footprint and collision radius (balance_v2), plus event frames, muzzle points and notes.

## D33 reissue (Dec 5, 2026)
Sinter redrawn so it can't be mistaken for rocks (before/after: `previews/d33_sinter_vs_rocks_{before,after}.png`). The Rigger's carried chunk, Sinter icons and minimap chip follow it. Rock footprints are fixed in the manifest. West facings stay mirrored. **manifest.json is authoritative** for cells and pivots. No palette change: Sinter reuses palette_b's keratin/chitin/copper/ember hexes.

## D76 enemy palette v2 (Dec 5, 2026, 8:10 PM PT)
Ryan approved the per-type enemy hue pass and the Fray art. Coral (Fray) and jade-moss green (Scute) stay as drawn. Burr stays the wine/rose palette_b anchor (its PNGs are byte-identical to the D33 / Phase 1 set). Fray, Scute, Scute hardened, Quill and the three type-coloured FX (`fx_quill_spike`, `fx_quill_hit`, `fx_scute_crush`) were remapped by palette index (19 PNGs); silhouettes are unchanged. Shared identity: outline `#2A0C1A`, wound accent `#7A3A1A` / `#C88050`, bone `#E6DCC4`. Shear is a swatch proposal only (no art, Phase 4). Hexes: `mockups/palette_b_enemy_v2.md`. Design notes and the exact changed-file list: `specialists/enemy_palette_v2.md`. The previous (wine-only) 19 PNGs and the phase3a-2 manifest are in `archive/enemy_palette_v1/` and `archive/manifest_phase3a_2.json`. Manifest version **phase3a-3**.

Zips: the full set is `lantern_line_art_phase3a.zip`. The delta (19 PNGs + manifest + palette doc + README + regenerated previews) is `lantern_line_art_phase3a_enemy_palette_v2.zip`. Phase 1 / Phase 2 / Fray addendum zips stay as history (their enemy PNGs, except the Burr, are the pre-D76 colours).

## Conventions
- **Sheets:** rows = directions, cols = frames, fixed cell, transparent background. The pivot is the ground point (unit feet / footprint centre) in cell pixels.
- **Turrets (Sconce family):** 8 unique facing rows (s, se, e, ne, n, nw, w, sw), `mirror: false` (art_v5). Buildings, barriers, nodes, decals: 1 row.
- **Facings:** 5 drawn rows in the order s, se, e, ne, n, with `mirror: true`. The engine draws sw / w / nw by flipping se / e / ne horizontally around the pivot (`pivot_x' = cell_w - pivot_x`). These are **not** baked as 8 rows.
- **Size vs pathing:** footprints and radii come from balance_v2 and are never derived from sprite size. Sprites may overhang their footprint. Draw order follows pivot y.
- **Integer scale only, nearest-neighbour.** World overlays (rings, HP bars) draw at `max(S,2)` per art_v5.

## Contents
| Folder | Assets |
|---|---|
| `units/rigger` | idle 2, move 4, mine 4, attack 3, death 3, carry_idle 2, carry_move 4 (24×32, pivot 12,28, r 0.30) |
| `units/carbine` | idle 2, move 6, attack 4 (frame 1 = fire, flash baked in), death 4 (32×40, pivot 16,36, r 0.30) |
| `units/bug_burr` | idle 2, move 4, attack 3, death 3 (16×20, pivot 8,17, r 0.25) |
| `units/fx` | Carbine muzzle 3, tracer (16 angle rows), impact 4, Burr claw 3, Burr/Charter stains, Charter death puff 4, move marker 4, rally flag 2 |
| `buildings/stake` | idle 2 (beacon pulse), death 6 (208×232, pivot 104,168, 4×4, r 2.0), apron decal 256×128 |
| `tiles/basin` | 6 seamless 64×32 basin variants |
| `tiles/node_sinter_seam` | full / 2/3 / 1/3 / empty (48×40, pivot 24,28, 1×1, r 0.5). D33: warm rust/umber terraced slag mesa with ember-lit cracks and copper ore chips |
| `tiles/rocks` | 2 small (1×1, r 0.5) and 1 large (2×2, r 1.0) rock clusters (D33); cool, smooth, rounded, no seams |
| `ui` | selection rings (own/hostile, S1/S2, r 0.25–2.0), HP bar, top bar and panel 9-slices, minimap frame and chips, button states, 11 command icons, resource icons, 4 cursors |
| `previews` | `contact_sheet_phase1.png`, `scene_1x.png` (in-situ mock), animated GIFs (all 8 facings) |

## Phase 2 contents (GDD §13.2)
| Folder | Assets (frames@fps) |
|---|---|
| `units/rigger` (+4 anims, `phase: 2`) | repair 4@8 (weld loop; also the build loop, D31.6), gather_sedge 4@8, carry_sedge_idle 2@4, carry_sedge_move 4@10 |
| `units/gaff` | idle 2, move 6, attack 4 (frame 1 = hook hit), brace 2, death 4 (32×40, pivot 16,36, r 0.375; reach 1.25 → ring R 1.625; pavise + short hook, no lash) |
| `units/bug_quill` | idle 3, move 6, attack 5 (frame 2 = spike), death 5 (32×40, pivot 16,36, r 0.35) |
| `units/bug_scute`, `units/bug_scute_hardened` | idle 3, move 6, attack 5 (frame 3), death 5 (48×56, pivot 24,52, r 0.75, 2-tile class). Hardened = bone-rimmed plates + flank guards (W5 tell) |
| `units/mortar` **phase-3-ready** | idle 2, move 4, deploy 5, undeploy 5, deployed_idle 2, attack 5 (frame 1 = fire), death 4 (48×56, pivot 24,52, r 0.45; range 11 → R 11.45, min 3 → dead zone R 3.45) |
| `buildings/yard`, `buildings/range`, `buildings/pit` (**phase-3-ready**) | idle 2@2, produce 4@6, construction 3 (state set), death 6@8 (3×3, 160×168, pivot 80,120, r 1.5) |
| `buildings/billet` | idle 2, construction 3, death 6 (2×2, 96×104, pivot 48,72, r 1.0; +8 supply) |
| `buildings/sconce`, `sconce_hail`, `sconce_lens`, `sconce_pitch` | 8 facing rows: idle 2@2 (beacon blink), fire 3@12 (Lens 4@12 loop); 1 row: death 4@8; base also construction 3 (2×2, 96×104, pivot 48,72, r 1.0). Hail = shot drum, Lens = coil + dish above the beacon, Pitch = squat pot + wide nozzle |
| `buildings/wattle` | 16-mask autotile + 16 damaged + death 3 (64×48, pivot 32,32, r 0.5). Mask bits: 1 NE (v−1), 2 SE (u+1), 4 SW (v+1), 8 NW (u−1) |
| `buildings/gate` | `gate_u` / `gate_v`: closed / open / locked + toggle 4@12; joins Wattle runs (Wattle counts Gate as a neighbour) |
| `buildings/trench` **phase-3-ready** | rows u/v × shallow/deep, cols empty / ⅓ / ⅔ / packed |
| `tiles/node_naphtha_vent` | full / half / low / dry + idle 3 (2×2, 96×64, pivot 48,40, r 1.0). Fixed stock 600 (D31); no Derrick drawn |
| `tiles/node_sedge` | dense / thinned / stubble / regrowing + idle 2 (64×48, pivot 32,32) |
| `tiles/welt` | spawn decal idle 2@2, pulse 6@10, announced ring overlay 2@4 (128×64, pivot 64,32) |
| `tiles/plateau` | plateau tops ×5, cliff autotile ×16 (16 px step, S/E lit lip), ramps ×4 (64×48, pivot 32,32 = low-ground tile centre) |
| `units/fx` | hail tracer (16 dirs ×2), lens beam (16 dirs × 3 widths × loop 4) + hit 4, pitch jet (8 dirs ×4) / glob 4 / splash 4 / ground-fire pool loop 4 (r 1.25), mortar shell 2 / boom 6 (r 1.0 shock ring) / incoming ring 2, quill spike (16 dirs) + hit 2, scute crush 3, gaff hook 3, Stake Flare 6, building debris 5, weld sparks 3, Scute/Quill stains |
| `ui` (`ui_phase2` in the manifest) | 22 command icons + 3 upgrade icons (24×24), Naphtha/Sedge resource icons, build ghosts 1×1–4×4 (valid / invalid / warning), range rings (Gaff 1.625, Carbine 5.3, Quill threat 6.35, Sconce 7, upgraded 8, Mortar 11.45, dead zone 3.45, lamp vision, splash previews), wave bell, Welt edge arrow, elite/boss/hardened pips, HIGH/LOW chips, trench meter, gate + minimap chips |
| `previews` | `contact_sheet_phase2.png`, `scene_phase2_1x.png`, GIFs for every new unit, turret, building and the Rigger states |

**Not drawn, on purpose:** Ashlar and the Derrick (Phase 3 in §13.2; D31 says no Derrick in Phase 2), and acid FX (no Etcher in the kit). The Stake upgrade is cut.

## Rebuild
```
cd art_final/src && python3 build_phase2.py --zip && python3 previews.py && python3 previews2.py
```
`build_phase2.py` runs `build_all.py` (Phase 1, unchanged output) and then adds Phase 2. `--zip` writes `lantern_line_art_phase2.zip`; it never touches `lantern_line_art_phase1.zip`.
**Facing switch:** `LL_FACINGS=8 python3 build_phase2.py` bakes 8 rows on every directional sheet. Splat-rendered units (Scute, Quill, Mortar) are re-rendered for the west rows with correct lighting, and hand-pixel units get baked mirrors. The default `5mirror` follows D33.
Phase 2 scripts: `splat.py` (3D point-splat renderer used for Scute, Quill, Mortar, buildings, Sconces, barriers, nodes, ramps), `scute.py`, `quill.py`, `mortar.py`, `gaff.py`, `bld.py`, `sconce.py`, `barriers.py`, `nodes2.py`, `terrain.py`, `fx2.py`, `ui2.py`, `build_phase2.py`, `previews2.py`. Scripts: `common.py` (palette, helpers), `rigger.py`, `carbine.py`, `burr.py`, `stake.py`, `sinter.py`, `tiles.py`, `fx.py`, `ui.py`, `build_all.py` (sheets, palette check, manifest), `previews.py`.

## Notes for Grok Build
- The Stake cell is **208×232 / pivot 104,168** (Option B). This replaces the Phase 1 prompt's placeholder of 160×176 / 80,144.
- Ground: use the basin tiles. They replace the old palette-A ground hexes in GDD §13.1. Minimap colours are in the manifest (palette_b).
- Plateau and cliff tiles were optional in Phase 1. They are in the Phase 2 kit (`tiles/plateau`).
- Buildings: masses are scaled to the Option B cell width; the footprint itself (192×96 / 128×64 diamond) is drawn by the engine as an apron, or use `ui/ghosts` edges.
- Trench interiors are pre-clipped to the near lip, so no ground mask is needed.

## Phase 3a (D46, Dec 5 2026): vent placed, Derrick, Hardpan, Cairn

Approved scope only (D46: the feel-independent pieces). Everything else in specialists/phase3_art_needs.md waits for the Phase 2 playtest.
Built by `src/build_phase3a.py` (art in `src/econ3.py`, Rigger states behind `rigger.build(phase3=True)`, previews in `src/previews3a.py`).
It is **append-only**: it loads manifest.json, drops earlier phase-3 additions, writes only new PNGs and appends `phase: 3` entries.
It never reruns build_all/build_phase2, so every Phase 1/2 PNG and both earlier zips stay byte-identical.

Manifest version **phase3a-3** (D76 enemy palette v2). D68 was a docs-only pass on phase3a-2 (PNGs unchanged from phase3a-1). Archived manifests: `archive/manifest_phase3a_1.json`, `archive/manifest_phase3a_2.json`.

- **node_naphtha_vent** (existing entry, phase-3 keys):
  - `states_p3`: full/half/low/dry/**recrust**. Cols 0-3 are pixel-identical to Phase 2.
  - `idle_half` / `idle_low` / `idle_recrust` (3f).
  - `ground_p3`: an oily scorch decal, 128x64, **non-blocking and non-pickable** (D49 / D68).
  - `phase3` block: placeable; stock **1,800** at home and Cairn-site vents, **2,500** at rich vents (D51); re-crust 220 s / 12% / cap 300; placement is 2 at the Stake, **1 vent per Cairn site** (D49), rich vents reuse the art; Derrick-stack rule.
- **derrick** (2x2, r1.0 from balance_v2): a skeletal pumpjack jacked into the vent throat, with an open collar so the well stays visible.
  - The sheets **include the vent cone** so depth sorting is correct. Hide the vent while a Derrick stands.
  - Anims: idle 2@2, working 4@6, idle_dry 2@2, construction 3 (state set), death 6@8.
  - `work_points` (3, px + world) with the `derrick_work_point` UI marker.
- **node_hardpan_small / node_hardpan_large**: 4 states each (untouched, cut1, cut2, quarried).
  - Size is **confirmed** (D51 / phase3_balance_draft.md §0): small 1x1 r0.5 holds **1,000**; large 2x2 r1.0 holds **2,000**. Edit `SIZES` in build_phase3a.py if those numbers move.
  - Quarried-out (col 3) is a **non-blocking, non-pickable** rubble decal (D49 / D68).
  - Look: cool slabs with pale flat tops, straight cut faces, sand strata and drill grooves. Never round like the rocks, never warm like Sinter.
- **rigger** gets three new anims: `quarry` 4@8 (event frame 1), `carry_hardpan_idle` 2@4 and `carry_hardpan_move` 4@10.
- **cairn** (3x3, r1.5 from balance_v2): a square dressed-stone pad, a stepped survey cairn, a short mast and a small dim beacon, plus 4 resource hoppers.
  - Anims: idle 2@2, deposit 4 (state set, one per resource), construction 3, death 6@8.
- **expansion_site**: a permanent survey decal (192x96) plus `ui/ghosts/cairn_site_marker.png`, a 2f armed-ghost marker. Both are **non-blocking and non-pickable** (D49 / D68).
- **ui_phase3a**: Derrick and Cairn build icons, a Hardpan resource icon, minimap chips (Hardpan pale bar, Cairn, Derrick, empty site) and the work-point marker.
- Lamp vision radius is the data value **8** (D37 placeholder confirmed by D49 / §0 / D51). Rings stay data-driven (D37). Click picking uses alpha-accurate sprite tests; recommended threshold **alpha >= 128** (D68), with a 28x28 px minimum pad.
- Previews: `previews/contact_sheet_phase3a.png`, `scene_phase3a_1x.png`, and the GIFs `derrick_anims`, `cairn_anims`, `node_naphtha_vent_p3_idles`, `node_hardpan_states`, `rigger_phase3a_anims` and `expansion_site_marker`.
- Rebuild: `cd art_final/src && python3 build_phase3a.py --zip` writes `lantern_line_art_phase3a.zip` (the full current set). Do not rerun this to apply docs-only edits; it would rewrite PNGs. Pack the zip with Python zipfile from the existing files.

### Phase 3a addendum: Ledger (phase3a-2, Dec 5 2026, Ryan approved 7:19 PM PT)
Built by `src/build_phase3a_ledger.py` (art in `src/ledger3.py`, reusing the Cairn / Derrick helpers). Additive and rerunnable: it writes only new files, never touches an existing PNG, and replaces only its own two manifest entries. If `build_phase3a.py` is ever rerun (it drops every phase-3 entry it does not own), rerun this with `--manifest` afterwards. The Ledger PNGs are seeded, so a rerun is byte-identical.
- **ledger** (3x3, r1.5 from balance_v2, cell 160x168, pivot 80,120): a pale-stone assay hall with a peaked roof, one precursor shard on a plinth in the open bay (cyst-stained base), a front bench, a sample hopper and a retort on the SE flank, and a small optic housing on the ridge. It gates Lens; research opens in 3B.
  - Anims: idle 2@2, construction 3 (state set, 0-33 / 33-66 / 66-100 %), death 6@8. Same set as the Cairn minus the Cairn-only deposit flash. There is no research loop yet.
  - Ghost: tint idle f0 (construction col 0 while building). No dedicated ghost sprite. Every non-death frame is one solid blob with binary alpha (pick-clean); debris and smoke are on death frames only.
- **ui_phase3a_ledger**: 24x24 build icon (card key L) and a 3x3 minimap chip.
- Previews: `previews/contact_sheet_phase3a_ledger.png` (all states, 1x and 4x, ghost test), `previews/scene_phase3a_ledger_1x.png` (Ledger next to the Stake, Derrick, Cairn and Yard, plus green and red ghosts), `previews/ledger_anims.gif`.

### Phase 3a addendum: Fray (swarm enemy, id `bug_fray`; name final, D76; art approved D73 / D76, Dec 5 2026)
Built by `src/build_phase3a_fray.py` (art in `src/fray.py`, same grid, palette and facing rules as `src/burr.py`). Additive and rerunnable: it writes only `units/bug_fray/*` and its own previews, replaces only the `bug_fray` manifest entry, appends ` + Fray addendum` to the version string once, and never touches an existing PNG. The PNGs are deterministic, so a rerun is byte-identical. A rename = rename the files and the manifest key.
**Rerun order** (anything that rewrites the manifest drops this entry; this script goes LAST): `build_phase3a.py` (drops every phase-3 entry it does not own) -> `build_phase3a_ledger.py --manifest` (its README step truncates from its own block onward, which removes this block) -> `build_phase3a_fray.py --manifest`.
- **bug_fray** (kind enemy, cell 12x16, pivot 6,13, phase 3, addendum `phase3a-fray`): 5 drawn facings (s, se, e, ne, n) + mirror flag (sw / w / nw), same anims, frame counts, fps and event frame as the Burr: idle 2@6, move 4@14, attack 3@14 (loop false, event frame 1), death 3@12 (loop false). Files `units/bug_fray/bug_fray_<anim>.png`, rows = facings, cols = frames.
  - Look (Lore): not a small Burr but a walking tassel of loose fibrin filaments that never wound into a Burr's legs. A wound knot with a looped top cord and a rust bead on its front, and 6 trailing 1 px filaments as legs that splay and whip when it scuttles, tuck and lash on attack, and unravel into loose fibres on death. One Burr-sized cord frays into two tassels, so they spawn in pairs. D76: raw coral / flayed fibrin family (`#7C1E22` `#E05030` `#FF8A5A` `#FFD6B8`) with the shared outline, rust bead and bone. (Live palette was the Burr's wine / rose before D76.)
  - Size: ~60% of a Burr. Knot 6x5 px, whole sprite 10-12 x 13 px vs the Burr's 16 x 12. Ground point = footprint centre = pivot (6,13), same 3 px above the cell bottom as the Burr.
  - Collision: radius 0.2, Balance to confirm (D73 / phase3a_balance_delta.md §7(b)2; the balance doc still says Burrlet), no footprint. HP 12, damage 3, speed 4.0, two per Burr slot (D73). Collision never derives from sprite size.
  - Picking: binary alpha, every idle / move / attack frame (and death f0-f1) is one solid 8-connected blob, filaments always start inside the knot; debris (loose fibres) is on death f2 only (not pickable once dead).
  - FX: reuses `fx_burr_claw` (attack f1) and optionally `fx_stain_burr` (death f2). No new FX drawn. At swarm counts the engine should shrink or share the stain.
- Previews: `previews/scene_phase3a_fray_1x.png` (30 Frays as 15 spawn pairs next to 6 Burrs, 3 Carbines, 1 Rigger), `previews/contact_sheet_phase3a_fray.png` (all facings and anims at 1x / 4x, Burr vs Fray, scale row, 30 / 46 / 60 clumps, palette check), `previews/fray_anims.gif`.
- Zips: `lantern_line_art_phase3a_fray.zip` is the pre-D76 Fray addendum (historical). The full current set is `lantern_line_art_phase3a.zip` (phase3a-3). The D76 delta is `lantern_line_art_phase3a_enemy_palette_v2.zip`.

### Phase 3B slice 1 (D84 / D86, manifest `phase3b-2`, Ryan approved D86 on Dec 5 2026 9:16 PM PT; Gate band dimmed in phase3b-2)
Built by `src/build_phase3b_slice1.py` (art in `src/slice1_art.py` and `src/slice1_extras.py`), the same scripted splat / hand-pixel pipeline as all approved Lantern Line art. Additive and rerunnable: it writes only new files at their live paths and rewrites exactly `manifest.json` and this block. `phase3a-3` is archived at `archive/manifest_phase3a_3.json`. `phase3b-1` is archived at `archive/manifest_phase3b_1.json`. Palette: palette_b (48) + palette_b_enemy_v2 (16) = 64, **no new colours**, binary alpha, pick-clean.
**Rerun:** `cd art_final/src && python3 build_phase3b_slice1.py` (it reads the archived `phase3a-3` manifest as its base, so it is safe to run again).

| id | file(s) | cell / pivot | frames |
|---|---|---|---|
| pearl_common | tiles/pearl/pearl_common_idle.png | 16x20 / 8,16 | idle 2@2 (non-pickable, auto-banks, fog ghost) |
| pearl_mother | tiles/pearl/pearl_mother_idle.png | 24x28 / 12,24 | idle 2@2 (pickable, click radius 0.6, fog ghost) |
| pearl_carry_glyph | units/overlays/pearl_carry_glyph.png | 6x10, offsets per unit / anim / facing / frame in the manifest | 2@2 |
| pearl_drop_highlight | tiles/pearl/pearl_drop_highlight.png | 56x28 / 28,14 | 2@2 (ground decal, non-pickable) |
| granuloma_r1 / r2 / r3 | buildings/granuloma/granuloma_r{1,2,3}_{idle,hurt,crack}.png | 96x104 / 48,72 (2x2 r1.0), 160x168 / 80,120 and 160x184 / 80,136 (3x3 r1.5) | idle 2@2, hurt 2@12, crack 6@8 |
| ashlar | buildings/ashlar/ashlar_{autotile,damaged,death}.png | 64x48 / 32,32 (1x1 r0.5), **20 px tall** | autotile 16, damaged 16, death 3@8 |
| gate_ashlar_u / gate_ashlar_v | buildings/gate/gate_ashlar_{u,v}_{states,toggle}.png | 64x48 / 32,32 | states 3 (closed, open, locked), toggle 4@12 |
| ui_phase3b | ui/icons/command_icons_phase3b.png (24x24: ashlar, reface, drop), ui/icons/resource_icons_phase3b.png (12x12: pearl, mother_pearl), ui/minimap/minimap_{granuloma_r1_2x2, granuloma_r2_3x3, granuloma_r3_4x4, pearl_common_1x1, pearl_mother_2x2, carrier_ring_3x3, ashlar_1x1}.png | see manifest | |

- **Pearls:** a faceted precursor shard in a wine cyst jacket, in the Ledger plinth shard's facet language. Common: #F4D8FF lit, #B4BAD4 / #8A90B0 shade. Mother-pearl: larger, #B89CFF lit faces with a 1 px #F4D8FF core line. Idle f1 is a diagonal facet glint. Pivot = cyst-foot centre.
- **Carry glyph (approved as drawn):** a 6x10 lilac shard with a brass strap, overlaid on the existing Rigger / Gaff / Carbine idle and move sheets (those sheets are not redrawn). Behind the unit for s / se / e, in front for n / ne, per-frame offsets for all 8 facings in the manifest.
- **Granuloma:** a closed scar knot, not a hive. The tier reads from the walls: R1 a small sealed dome with a dull wine facet; R2 a thicker 10-lump ring with a cracked window showing the common facet; R3 a stacked second course and crown with a large lilac Mother facet on a calcified pillar plus two small common facets. Hue: scar-plum (#2A0C1A / #6A1838 / #6A2A48 body, bone / keratin plates, no rose except the hurt flash and crack lips). Crack f5 = **remains: blocks_pathing false, pickable false (D86)**; the freed pickup spawns at `pearl_socket_px`. No R3 regen pulse yet (Q5 pending).
- **Ashlar (D86: 20 px):** lowered from the 24 px candidate. Same design, mask, cell and pivot (Wattle mask index: bit 1 NE, 2 SE, 4 SW, 8 NW; a Gate on Ashlar counts as a neighbour). A dark-slate Charter plate jacket over a pale Hardpan core with steel coping, a proud brass-capped pier, plate seams, a riveted rail and one cyan id tab. Wattle is 16 px. Reface is an engine swap. Damaged = stripped plates, a notched top, chips at the foot; death 3@8.
- **Gate x Ashlar jambs:** `gate_ashlar_u` / `_v`, the same states and toggle frames as the Phase 2 Gate, with plate-pillar jambs (Ashlar pier language) 3 px above the wall. Straight runs only (D37). Use instead of `gate_u` / `gate_v` when the Gate sits in an Ashlar run; Reface keeps the frame. **phase3b-2 (UI/UX, provisional):** the rest-state id band (jamb stripe + lintel seam) is `#08506A` (tc-shadow, ~42% value) in every door state and the toggle frames — dimmer than the Phase 2 Gate's `#40F0E0` / `#10A0B0` band, which is left untouched. Bright cyan is engine-only (hover / selected outlines). The lock state still reads from the brass padlock pip; no extra lock tint. Pillars were checked at 1x against neighbouring Ashlar caps and were not trimmed. Previous gate PNGs are at `archive/candidates/gate_ashlar_phase3b_1/`.
- **Icons / chips:** command icons Ashlar (build), Reface (Wattle card) and Drop (key D); HUD resource icons Pearl and Mother-pearl (lilac outline); minimap chips scale by tier for the Granuloma (enemy red + pearl centre), pearls, a lilac carrier ring (transparent centre) and a 1 px Ashlar tick. Granuloma and common pearls get no command icons (not commandable).
- **Previews:** `previews/contact_sheet_phase3b_slice1.png` (all items, states, anims, extras, ghost / fog / outline tests, old 24 px vs new 20 px, head clearance, palette, Gate band before/after), `previews/scene_phase3b_slice1_1x.png`, `previews/ashlar_gate_band_before_after.png`, `previews/phase3b_slice1_granuloma.gif`, `previews/phase3b_slice1_pearls_ashlar.gif`.
- **Zips:** `lantern_line_art_phase3b_slice1.zip` (delta: slice PNGs, manifest, README, sources, previews, checksums) and `lantern_line_art_phase3b.zip` (the full current kit). `lantern_line_art_phase3a.zip` stays the 3A snapshot (phase3a-3, unchanged). The D84 candidate zip and folder are in `archive/`.
