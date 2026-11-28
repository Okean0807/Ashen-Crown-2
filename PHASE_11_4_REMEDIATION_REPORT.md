# ASHEN CROWN — Phase 11.4 Remediation Report (`FA-11.4-01` – `FA-11.4-09`)

- **Repository:** `Okean0807/Ashen-Crown-2`
- **Branch:** `feature/phase-11.4-reliability` (uncommitted working tree; `HEAD` at frozen base `a251cfae6a8f4553460b6ab0cfe61736112a62a6`)
- **Protected RC Branch & Tag:** `rc/phase-11.3-recovered-baseline` (`a251cfa`), `rc-phase-11.3-baseline-1` (`00542c0` → `a251cfa`) — **UNCHANGED**
- **Protected `main`:** `9032979656e4336937ac2aa5a671b98de88253d8` — **UNCHANGED**
- **Reference Audit:** `PHASE_11_4_INDEPENDENT_FORENSIC_AUDIT.md` (untouched)
- **Date:** 2026-11-28

---

## 1. Executive Summary

All 9 findings (`FA-11.4-01` through `FA-11.4-09`) identified by the independent forensic audit have been remediated on `feature/phase-11.4-reliability` without modifying `src/core/*`, `public/assets/aistudio/*` (`v14.2` & canonical lore), `package.json`, `bun.lock`, `main`, or the frozen Phase 11.3 RC.

Key architectural upgrades:
- Replaced the partial manual field-list rollback (`captureLoadRollback`) with **Option B: True Staged Transactional Loading** (`new CoreGameBridge()` + detached staged world/camera/units/buildings/fog construction + pure reference-swap commit). Active campaign state is never mutated during validation or staging.
- Added strict, zero-`any` outer save-wrapper validation (`src/game/saveValidation.ts`) preserving compatibility with legitimate pre-v14.2 unversioned saves (`1516d58`) while enforcing `coreSnapshotJson`, Avatar (`u_hero`), entity/resource/stats/equipment/inventory/camera/tileUpdate invariants on current saves.
- Replaced dual contradictory diagnostics refs with a **single authoritative renderer state machine** (`src/game/runtimeDiagnostics.ts`), fixed WebGL context resource retention (`FA-11.4-06`), and replaced brittle source-regex tests with behavioral `EventTarget` + React SSR (`renderToStaticMarkup`) tests.

---

## 2. Finding-by-Finding Remediation Matrix

| Finding ID | Original Severity | Change Made | Files Changed | Tests Added / Updated | Remaining Limitations | Final Status |
|---|---|---|---|---|---|---|
| **FA-11.4-01** | HIGH | Created `validateStoredSavePayload()` in `src/game/saveValidation.ts`: validates `saveFormatVersion`, requires `coreSnapshotJson` on all versioned saves (`v1..v3`), validates `resources`, `stats`, `equipment`, `inventory`, non-empty `units` containing Avatar `u_hero` with unique IDs and finite numbers, `buildings` with unique IDs and valid factions, `tileUpdates` bounds/types, `camera`, `controlGroups`, `activeFormation`, and `idCounter`. Preserves compatibility with legitimate pre-v14.2 unversioned historical saves (`saveFormatVersion === undefined`). | `src/game/saveValidation.ts`, `src/game/engine.ts` | `tests/v14_phase11_4_remediation.test.ts` (3 tests covering 17 malformed cases + historical & v3 fixtures) | None within outer wrapper schema. | **FIXED** |
| **FA-11.4-02** | MEDIUM | Replaced `captureLoadRollback()` with **staged transactional loading (Option B)**: `tryLoadFromStorageKey()` builds a fresh `CoreGameBridge` (`createStagingCoreBridge()` preserving `rendererMode`), imports core snapshot, generates world (`generateLoadWorld()`), applies `tileUpdates`, clones/clamps `stagedCamera` via parameterized `clampCamera(cam)`, syncs Avatar/selection/fog (`computeFogOfWarForState()`), and commits via pure reference assignments (also resetting `autoSaveTimer`, `hitstopTimer`, `hoverGrid`, `mobileMode`). | `src/game/engine.ts` | `tests/v14_phase11_4_saveload_forensics.test.ts` (`F3–F8`), `tests/v14_phase11_4_remediation.test.ts` (2 staged fault/activation tests asserting deep fingerprint + `===` identity) | None for in-memory campaign state; non-state browser side effects (UI banner after `loadGame`) remain intentional. | **FIXED** |
| **FA-11.4-03** | MEDIUM | Reset `this.lastLoadFailure = null` at entry to `loadGame()` and tracked storage exceptions with a local `sawStorageError` boolean so transient storage errors never leak into subsequent empty-storage loads. | `src/game/engine.ts` | `tests/v14_phase11_4_remediation.test.ts` (`FA-11.4-03` test) | None. | **FIXED** |
| **FA-11.4-04** | MEDIUM | (A) Suppressed disruptive repeating `showBanner` on background `mode === 'auto'` failures (records `lastSaveError` and logs `console.warn` at most once per error class until recovery; manual save failures still show visible banners). (B) Enforced active combat + `canSaveNow()` (`§341.6`) across all autosave paths (`saveGame('auto')`, `lifecycleAutosave()`, and periodic 20s timer in `update()`). (C) Changed Pause menu `"Загрузить"` (`App.tsx`) from `loadGame('latest')` to `loadGame('manual')` so tab-switch lifecycle autosaves never hijack explicit manual loads. | `src/game/engine.ts`, `src/App.tsx` | `tests/v14_phase11_4_remediation.test.ts` (2 tests), `tests/v14_phase11_4_saveload_forensics.test.ts` (`F9`, `F10`) | Title `"Продолжить"` intentionally remains `loadGame()` (`'latest'`) to resume the most recent session. | **FIXED** |
| **FA-11.4-05** | MEDIUM | Created single authoritative `RendererRuntimeStatus` state machine (`src/game/runtimeDiagnostics.ts`) used by `App.tsx` and `DiagnosticsOverlay.tsx`. Runtime render errors now set `RENDER_ERROR` / `RENDER ERROR` (never `Context: OK`); `CONTEXT LOST` remains visible even when `info3D === null`; `init_failed_2d` (`Init: FAILED`) is distinct from runtime fallback (`Init: FALLBACK_2D`); `markRendererContextRestored()` returns `{ allow3D: false }`; title updated to `"Диагностика 11.4"`. | `src/game/runtimeDiagnostics.ts`, `src/components/DiagnosticsOverlay.tsx`, `src/App.tsx` | `tests/v14_phase11_4_remediation.test.ts` (all 6 renderer states + SSR DOM check), `tests/v14_phase11_4_reliability.test.ts` | Physical Android & Playwright browser visual verification still `NOT_TESTED`. | **FIXED** |
| **FA-11.4-06** | LOW | Removed `ev.preventDefault()` in `IsoWorldRenderer3D.onContextLostHandler` so the browser does not allocate an unused restored WebGL context while staying on 2D; made `IsoWorldRenderer3D.dispose()` idempotent (`if (this.disposed) return;`); disposed `renderer3DRef.current` immediately inside `App.tsx`'s `onContextLost`, `onContextRestored`, and `r3d.render()` catch handlers. | `src/game/isoRenderer3D.ts`, `src/App.tsx` | `tests/v14_phase11_4_remediation.test.ts` (`FA-11.4-06` test) | Real GPU driver context-loss test requires browser/device execution (`NOT_TESTED`). | **FIXED** |
| **FA-11.4-07** | MEDIUM | Extracted `attachWindowLifecycleHandlers` and `abortPointerGesture` (`src/game/interactionReset.ts`) and `buildRuntimeDiagnosticsSnapshot` / `formatGpuRendererLabel` (`src/game/runtimeDiagnostics.ts`); replaced brittle regex tests with behavioral `EventTarget` dispatch tests, React `renderToStaticMarkup` DOM assertions, full-object + `combatLog` + identity-preserving staged-load tests; verified with isolated 21-mutant experiment. | `src/game/interactionReset.ts`, `src/game/runtimeDiagnostics.ts`, `tests/v14_phase11_4_reliability.test.ts`, `tests/v14_phase11_4_saveload_forensics.test.ts`, `tests/v14_phase11_4_remediation.test.ts` | 92 total tests (57 baseline + 35 Phase 11.4 tests); see `PHASE_11_4_REMEDIATION_TEST_REPORT.md` | No headless browser / physical Android runtime run in this remediation step. | **FIXED** |
| **FA-11.4-08** | LOW | Removed only the trailing spaces introduced on lines 5–10 of the uncommitted `PHASE_11_3_RELEASE_NOTES.md` diff while preserving every word and line of substantive content. Both `git diff --check` and `git diff --check -- src tests` now exit `0`. | `PHASE_11_3_RELEASE_NOTES.md` | `git diff --check` (`exit 0`), `git diff --check -- src tests` (`exit 0`) | Note: uncommitted Phase 11.3 release note lines remain in working tree and should be excluded from any Phase 11.4 commit. | **FIXED** |
| **FA-11.4-09** | LOW | Eliminated all 5 `any` usages introduced in `src/game/engine.ts` (`0` new `any` in `src/` diff); replaced localized Russian regex `/новее поддерживаемой/` with structured `CoreSnapshotValidationCode` (`'ok' | 'invalid_json' | 'unsupported_version' | 'invalid_snapshot'`) in `CoreGameBridge.validateCoreSnapshotJson()` using `SAVE_FORMAT_VERSION` and `computeSnapshotChecksum`. | `src/game/coreBridge.ts`, `src/game/saveValidation.ts`, `src/game/engine.ts` | Covered by `npx tsc --noEmit` (`exit 0`) and `FA-11.4-01` / `F2` version tests | None. | **FIXED** |

---

## 3. Protected Systems & Git Integrity

- **Branch:** `feature/phase-11.4-reliability`
- **HEAD:** `a251cfae6a8f4553460b6ab0cfe61736112a62a6` (uncommitted; no commit, push, tag, or deploy performed)
- **`main`:** `9032979656e4336937ac2aa5a671b98de88253d8` — **UNCHANGED**
- **`rc/phase-11.3-recovered-baseline` & `rc-phase-11.3-baseline-1`:** `a251cfae6a8f4553460b6ab0cfe61736112a62a6` — **UNCHANGED**
- **Protected Hashes (verified vs frozen baseline):**
  - `package.json`: `5ff872a191674ee0f3d2187ce993f481b0a122c4d7a9a1d9e24bdd6093379ad1` (**UNCHANGED**)
  - `bun.lock`: `66d07b5b2f862019f790f6830886ae08cc0855ce6bcd05859c73966483bad261` (**UNCHANGED**)
  - `src/core/*.ts` (15 files, `git diff --quiet a251cfa -- src/core`): **0 diffs — UNCHANGED**
  - `public/assets/aistudio/*.md` (5 files, `git diff --quiet a251cfa -- public`): **0 diffs — UNCHANGED**

---

## 4. Complete Changed-File List (Phase 11.4 Code & Tests)

### Modified Tracked Files
- `src/App.tsx`
- `src/components/DiagnosticsOverlay.tsx`
- `src/game/coreBridge.ts`
- `src/game/engine.ts`
- `src/game/isoRenderer3D.ts`
- `PHASE_11_3_RELEASE_NOTES.md` (trailing whitespace stripped on uncommitted lines 5–10 only)
- `TEST_REPORT.md`

### New Untracked Code, Test & Remediation Report Files
- `src/game/interactionReset.ts`
- `src/game/runtimeDiagnostics.ts`
- `src/game/saveValidation.ts`
- `tests/v14_phase11_4_reliability.test.ts`
- `tests/v14_phase11_4_saveload_forensics.test.ts`
- `tests/v14_phase11_4_remediation.test.ts`
- `PHASE_11_4_REMEDIATION_REPORT.md`
- `PHASE_11_4_REMEDIATION_TEST_REPORT.md`
