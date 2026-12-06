# Lantern Line — Phase 1 SFX

**Status:** Confirmed by Ryan Dec 5, 3:10 PM PT (D36); production started (SFX first).

Brief: `specialists/audio_direction_v3.md`. CC0 libraries only, quality bar applied strictly. **No music and no voice** are in this package; those wait until Ryan connects an account.

## Contents

See `manifest.json` for file, source URL, author, license, duration, loudness and event id.

Processing (ffmpeg): mono 48 kHz, 40 Hz high-pass, leading/trailing silence trim, short fades, peak-normalize by role (UI ticks quieter; Carbine fire hotter so it cuts through).

## Gaps (nothing shipped)

- `ui.error` — no cold denied-click; Kenney errors are tonal buzzers.
- `unit.burr.hiss` — no non-vocal chitin hiss; screams are theatrical / voice-like.
- `env.ambient_bed` — no seamless, subtle industrial texture; a 2-minute musical drone was rejected (clipped, music-like).
- Optional pack-spawned sting — left empty; narrator will cover it later.

## Not in this zip

Candidate library downloads and rejected files stay in `audio_work/` (not shipped). Sonniss GDC bundles were not on the box and were not downloaded (multi-gigabyte packs; license is typically royalty-free for games but not CC0, and the brief asked for CC0 first).
