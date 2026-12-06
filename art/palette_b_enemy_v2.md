# palette_b_enemy_v2 (D76, approved Dec 5 2026, 8:10 PM PT)

Extension of palette_b (48 colours, `mockups/palette_b.md`). Adds **16 enemy colours** (total 64). palette_b itself is unchanged; nothing outside the enemy sprites (and the three type-coloured FX listed below) uses the new hexes. Recolour is by **palette-index remap** of the 6 body/plate roles, so every frame of a type changes the same way. Alpha is untouched (silhouettes pixel-identical).

| Type | Hue family | body ramp w x y z | plate pair d r | Status |
|---|---|---|---|---|
| Burr `bug_burr` | wine / rose ~345 (anchor) | `#6A1838` `#B03A5C` `#E0607A` `#FFA0B0` | `#4A2A10` `#8A5418` | unchanged |
| Fray `bug_fray` | raw coral / flayed fibrin ~15 | `#7C1E22` `#E05030` `#FF8A5A` `#FFD6B8` | not used | D76 |
| Scute `bug_scute` + `bug_scute_hardened` | jade-moss green ~140 | `#123424` `#2C6644` `#4A9460` `#9CD0A8` | `#0E2418` `#1E4A34` | D76 |
| Quill `bug_quill` | violet-magenta ~295 | `#4A1A62` `#94309C` `#CC5CC8` `#F0A8EC` | `#2E1040` `#6A2A80` | D76 |
| Shear (elite) | deep crimson-black with bone ~350 | `#200810` `#4A0C1C` `#961E2E` `#E6DCC4` | `#140408` `#340A14` | **proposal only, no art, not in the 64** |

## Shared enemy identity (identical on every type, never remapped)
- Outline: `#2A0C1A` (carapace void, 1 px dark outline)
- Wound accent: keratin pair `#7A3A1A` / `#C88050` (head, claws, blades, the Fray's rust bead)
- Bone `#E6DCC4` (teeth, eyes, hardened-Scute rims)
- Ground ichor `#6A1838` (`fx_stain_*` stays wine for every type)

## New colours (16)
`#7C1E22` `#E05030` `#FF8A5A` `#FFD6B8` `#123424` `#2C6644` `#4A9460` `#9CD0A8` `#0E2418` `#1E4A34` `#4A1A62` `#94309C` `#CC5CC8` `#F0A8EC` `#2E1040` `#6A2A80`

Production `check_palette` (`art_final/src/common.py`) allows `PALETTE_CHECK` = palette_b ∪ these 16. Source of truth for builders: `art_final/src/palette_b_enemy_v2.py`.

Type-coloured FX (recoloured): `fx_quill_spike`, `fx_quill_hit`, `fx_scute_crush`. Unchanged: `fx_burr_claw`, `fx_stain_burr`, `fx_stain_scute`, `fx_stain_quill`, threat rings, hostile selection, minimap enemy dot.

Coral and green stay as approved (D76).
