# Lantern Line: Phase 1 + Phase 2 art (Option B, palette_b)

Production sprites for the Phase 1 playable slice (D21 + GDD §13.1) and the Phase 2 kit (GDD §13.2, provisional). Every manifest asset carries `"phase": 1` or `2`; Phase 1 entries and PNGs are byte-identical to the D33 reissue (`lantern_line_art_phase1.zip`, untouched). Art direction is locked to **Option B** (D30): palette_b (48 colours), with the Option B scale. Every PNG is palette-checked: only palette_b colours, fully opaque or fully transparent.

**Read `manifest.json` for all numbers.** It lists each asset's file, cell, pivot, directions, frames, fps, loop, footprint and collision radius (balance_v2), plus event frames, muzzle points and notes.

## D33 reissue (Dec 5, 2026)
Sinter redrawn so it can't be mistaken for rocks (before/after: `previews/d33_sinter_vs_rocks_{before,after}.png`). The Rigger's carried chunk, Sinter icons and minimap chip follow it. Rock footprints are fixed in the manifest. West facings stay mirrored. **manifest.json is authoritative** for cells and pivots. No palette change: Sinter reuses palette_b's keratin/chitin/copper/ember hexes.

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
