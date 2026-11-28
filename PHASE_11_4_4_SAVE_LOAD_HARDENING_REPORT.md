# Phase 11.4.4 — Save/Load Hardening

## S1 — silent save failure (fixed)
`GameEngine.saveGame` serializes fully before `setItem`; on failure classifies `quota_exceeded` / `storage_unavailable` / `write_failed` (`lastSaveError`), shows a failure banner, never shows "Кампания сохранена", returns `false`. `setItem` is atomic per key, so the previous valid save is retained.

## S3 — destructive load (fixed)
`tryLoadFromStorageKey` now runs `validateStoredSave` first (JSON parse, wrapper version, array shape, and `CoreGameBridge.validateCoreSnapshotJson` → pure `validateAndLoadSnapshot`: checksum, version, invariants) **before** `core.reset()` or any state mutation. Failure reasons in `lastLoadFailure`: `missing`, `invalid_json`, `unsupported_version`, `invalid_snapshot`, `storage_unavailable`, `load_failed`. Failed loads never delete stored data and leave the active campaign intact. `src/core/*` unchanged (new method lives in `coreBridge.ts`).

Residual risk: an exception thrown *after* validation (mid-apply) is not rolled back; pre-validation of wrapper shapes makes this unlikely but not impossible.

## Lifecycle autosave
`GameEngine.lifecycleAutosave(now)` called on `visibilitychange→hidden` and `pagehide`. Writes only `ashen_crown_autosave_v1` (manual slot never touched), only in `PLAYING`, skipped during active combat (§341.6), throttled to 1 write/5 s. Considered safe: synchronous write, existing auto-slot semantics. Caveat: `loadGame('latest')` may prefer the newer autosave over the manual save (pre-existing behavior).

## Tests
See `tests/v14_phase11_4_reliability.test.ts` (12 save/load tests).

---

# Forensic Review Addendum

**Correction:** the first implementation validated before `core.reset()` but had **no rollback**: an exception *after* validation (import stage or later apply stage) left the campaign reset/partially replaced. This was acknowledged as residual risk, not fixed. It is now fixed as below.

## Findings
1. `validateCoreSnapshotJson` → `validateAndLoadSnapshot`: parses the string, works on a deep copy (`migrateSnapshotSequential` does `JSON.parse(JSON.stringify())`), no module-level mutable state, never touches `this.sandbox`. **Read-only: VERIFIED** (code audit + fingerprint test F1).
2. `core.reset()` and `importCoreSnapshotJson()` **replace** state objects (they do not edit old ones in place), so the previous campaign remains intact in memory as unreferenced objects. Exceptions: `unitPaths.clear()` (in place) and `clampCamera()` on the live camera when a save has no camera block.
3. Fix: `captureLoadRollback()` in `engine.ts` stores references to 19 engine fields and 9 `CoreGameBridge` fields, a copy of `unitPaths`, and a copy of camera values; `tryLoadFromStorageKey` restores them on import failure (`false`) and on any exception. No change to `src/core/*`.

## Evidence (`tests/v14_phase11_4_saveload_forensics.test.ts`, 10 tests)
Deep JSON fingerprint of the entire engine+core state (Sets/Maps included) compared before/after failed loads for: truncated snapshot, missing campaign, bad checksum, newer snapshot version with valid checksum, `import` returning false after reset, `import` throwing, late-stage throw, natural mid-apply TypeError (null `tileUpdates` entry), camera-less save with out-of-bounds camera. All unchanged. Mutation check: with rollback disabled, F3–F7 fail; with it enabled they pass (tests are discriminating).
Autosave: manual slot byte-identical after lifecycle autosave; gameplay state fingerprint unchanged; skipped in PAUSED/TITLE/combat; failed autosave write preserves both slots.

## Status
- Read-only validation: **PASS**
- Load atomicity for all enumerated fields and injected fault points: **PASS (tested)**
- Formal guarantee of atomicity for *any* future fault: **BLOCKED** — rollback relies on an explicit field list in `engine.ts`; a state field added later, or in-place mutation of shared objects inside `src/core/*` (which we may not alter or audit-by-change), would not be covered. Non-state side effects (sound, banner timing) are not rolled back. Requires an architectural single-state-container or core-level transactional import (out of scope under restrictions).
- Physical-device / browser-level save-load: **NOT_TESTED**
