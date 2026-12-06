# Lantern Line — Phase 1 + Phase 3A SFX

**Status:** Phase 1 confirmed by Ryan Dec 5, 3:10 PM PT (D36). Phase 3A and Phase 2 gap SFX approved by Ryan Dec 5, 2026, about 7:20 PM PT ("sounds sound good. don't be afraid to use tried and proven sounds for UI").

Brief: `specialists/audio_direction_v3.md`. CC0 libraries only, quality bar applied. **No music and no voice** are in this package; those wait until Ryan connects an account. **No Phase 3B** events are in this package (Granuloma, pearls, Inflammation drone, mortar starshell stay as candidates in `audio_work/`).

## Contents

See `manifest.json` for file, source URL, author, license, duration, loudness and event id. See `CREDITS.md` for the full per-file source list (some environment and weapon files are layered from more than one CC0 pack).

**30 shipped files** (11 from Phase 1, 19 new):

| Folder | Phase 1 | New | Notes |
|---|---|---|---|
| `sfx/ui/` | 5 | 5 | error, telegraph, elite, boss, call-early, lock-all |
| `sfx/environment/` | 3 | 7 | Derrick pump (loop), Hardpan quarry, Trench dig/sink/packed/spike, Ashlar place |
| `sfx/weapons/` | 2 | 4 | Mortar deploy/fire/impact, Etcher spit |
| `sfx/units/` | 1 | 2 | Sighter lamp, Burr hiss |

Processing (ffmpeg): mono 48 kHz, 40 Hz high-pass, leading/trailing silence trim, short fades, peak-normalize by role (UI ticks quieter; weapons hotter so they cut through). `env.derrick.pump` is a seamless loop — loop the whole file.

## New event map (Phase 3A and Phase 2 gaps)

| Event id | File | Choice |
|---|---|---|
| `env.derrick.pump` | `sfx/environment/env_derrick_pump.ogg` | Candidate A (loop) |
| `env.hardpan.quarry` | `sfx/environment/env_hardpan_quarry.ogg` | Candidate A |
| `env.trench.dig` | `sfx/environment/env_trench_dig.ogg` | Candidate A |
| `env.trench.sink` | `sfx/environment/env_trench_sink.ogg` | Candidate A |
| `env.trench.packed` | `sfx/environment/env_trench_packed.ogg` | Candidate A |
| `env.trench.spike` | `sfx/environment/env_trench_spike.ogg` | Candidate A |
| `env.ashlar.place` | `sfx/environment/env_ashlar_place.ogg` | Candidate A |
| `weapon.mortar.deploy` | `sfx/weapons/weapon_mortar_deploy.ogg` | Candidate A |
| `weapon.mortar.fire` | `sfx/weapons/weapon_mortar_fire.ogg` | Candidate A |
| `weapon.mortar.impact` | `sfx/weapons/weapon_mortar_impact.ogg` | Candidate A |
| `unit.sighter.lamp` | `sfx/units/unit_sighter_lamp.ogg` | Candidate A |
| `weapon.etcher.spit` | `sfx/weapons/weapon_etcher_spit.ogg` | Candidate A |
| `unit.burr.hiss` | `sfx/units/unit_burr_hiss.ogg` | Candidate B (less thin) |
| `ui.wave.elite` | `sfx/ui/ui_wave_elite.ogg` | Candidate A |
| `ui.wave.boss` | `sfx/ui/ui_wave_boss.ogg` | Candidate A |
| `ui.error` | `sfx/ui/ui_error.ogg` | New: Kenney Interface Sounds `error_008.ogg` |
| `ui.gate.lock_all` | `sfx/ui/ui_gate_lock_all.ogg` | New: Kenney Interface Sounds `close_002.ogg` |
| `ui.wave.call_early` | `sfx/ui/ui_wave_call_early.ogg` | New: Kenney Interface Sounds `click_001.ogg` |
| `ui.wave.telegraph` | `sfx/ui/ui_wave_telegraph.ogg` | New: Kenney Interface Sounds `confirmation_003.ogg` |

The four UI files were re-sourced from Kenney's Interface Sounds (CC0), the same proven pack already used for the Phase 1 order tick and move marker, after Ryan asked for tried-and-proven UI. Kenney UI Audio and Digital Audio were also reviewed; Digital Audio's tones are too arcade-like for this brief, and UI Audio's clicks did not beat the Interface Sounds close / ping / error for these roles.

A listening reel of just these 19 picks is `phase3a_final_reel.mp3` (loops play twice; 1 s of silence between clips). Numbered times are in the reel list below and in `phase3a_final_reel.md`.

## Gaps (still not shipped)

- `env.ambient_bed` — no seamless, subtle industrial texture (a 2-minute musical drone was rejected in Phase 1).
- Phase 3B sound-only cues — Granuloma crack (common and mother-pearl), pearl pickup / bank, Inflammation drone. Candidates remain in `audio_work/phase3_candidates/` and were not copied here.
- `weapon.mortar.starshell` — Phase 3B, skipped.
- Narrator and unit radio — wait for an account.

## Not in the production zip

Candidate library downloads, rejected takes, A/B options, 3B candidates, and build scripts stay in `audio_work/` (not shipped). The Phase 1 zip (`lantern_line_audio_phase1_sfx.zip`) is kept as a snapshot and is not updated. Use `lantern_line_audio_phase3a_sfx.zip` for the full current set.
