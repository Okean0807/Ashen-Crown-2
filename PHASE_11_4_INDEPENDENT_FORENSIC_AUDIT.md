# ASHEN CROWN — Independent Forensic Code Audit (Phase 11.4.1 / 11.4.4 / 11.4.5)

- **Repository:** `Okean0807/Ashen-Crown-2`
- **Audited Branch:** `feature/phase-11.4-reliability` (uncommitted working tree on base `a251cfae6a8f4553460b6ab0cfe61736112a62a6`)
- **Protected Baseline Commit:** `a251cfae6a8f4553460b6ab0cfe61736112a62a6` (`rc/phase-11.3-recovered-baseline` / annotated tag `rc-phase-11.3-baseline-1`)
- **Audit Role:** Independent Senior Software Engineer / Security & Reliability Auditor (Read-Only Audit)
- **Audit Date:** 2026-11-28
- **Final Audit Verdict:** **PARTIAL**

---

## 1. Executive Summary

An independent, zero-trust forensic audit was performed across all Phase 11.4 changes (`11.4.1` Mobile Runtime Diagnostics, `11.4.4` Save/Load Hardening, and `11.4.5` Runtime Stability). Rather than relying on the executor's reports or test helpers, this audit inspected the raw Git state and source diffs, traced execution paths into `src/core/*` and `node_modules/three`, ran an independent 28-test failure-injection and full-object fingerprinting suite in an ephemeral scratch copy outside the repository, and ran 17 targeted code mutations against the repository's new tests.

### Key Conclusions
1. **Protected Architecture & Git Baseline — INTACT:** `main` (`9032979`), `rc/phase-11.3-recovered-baseline` (`a251cfa`), annotated tag `rc-phase-11.3-baseline-1` (`00542c0` → `a251cfa`), all 15 files in `src/core/*.ts`, all 5 canonical spec/lore files in `public/assets/aistudio/*.md`, `package.json`, and `bun.lock` are byte-for-byte unchanged on both local and `origin`.
2. **Core Validation Purity — VERIFIED:** `CoreGameBridge.validateCoreSnapshotJson()` and `validateAndLoadSnapshot()` in `src/core/inventoryAndSave.ts` are strictly read-only, perform deep copies before migration, touch no module-global state, and never mutate the active campaign.
3. **Save/Load Failure Recovery — EFFECTIVE FOR TESTED FAULTS, INCOMPLETE FOR SEMANTIC WRAPPER VALIDATION:**
   - All 16 independently injected load-failure cases (invalid JSON, bad checksum, missing campaign, unsupported wrapper/core versions, `import` returning `false`, `import` throwing before/after mutation, mid-apply `tileUpdates` fault, camera-less save with out-of-bounds live camera, selection sync failure, late `updateFogOfWar` throw, and `localStorage.getItem` `SecurityError`) preserved every active `GameEngine` and `CoreGameBridge` property and retained the stored save entry.
   - **However, outer wrapper validation (`validateStoredSave`, `FA-11.4-01`, `HIGH`) is structurally incomplete:** `coreSnapshotJson` is optional (`if (typeof data.coreSnapshotJson === 'string')`), `units: []` (missing `u_hero`) is accepted, and non-object `resources`/`stats`/`equipment` are accepted. A truncated wrapper with `units: []` returns `loadGame() === true` with `getHero() === null`, and 20 seconds later the periodic autosave overwrites `ashen_crown_autosave_v1` with that broken hero-less state.
   - Two additional `MEDIUM` defects exist in Save/Load: a sticky `lastLoadFailure = 'storage_unavailable'` bug (`FA-11.4-03`) and unconditional error banners on background autosaves combined with unguarded 20-second periodic autosaves during combat (`FA-11.4-04`).
4. **Rollback Coverage vs. Formal Atomicity:** `captureLoadRollback()` captures **18** `GameEngine` keys (the executor's report miscounted 18 as 19) + `unitPaths` + `camera` values and **9 of 10** `CoreGameBridge` fields, omitting 8 live `GameEngine` fields (`time`, `hitstopTimer`, `mobileMode`, `hoverGrid`, `autoSaveTimer`, `titlePanAngle`, `bannerMessage`, `bannerTimer`) and `core.rendererMode` (`FA-11.4-02`, `MEDIUM`). None of those omitted runtime fields are mutated inside `tryLoadFromStorageKey()` today, so tested recovery passes, **but neither complete field coverage nor a formal atomicity guarantee holds**. Notably, true transactional loading **is** achievable without touching `src/core/*` via a staging `CoreGameBridge` + staged world swap (see Section 6, Option B).
5. **Diagnostics & Runtime Stability — SOUND CORE DESIGN WITH STATE-SYNC & TEST GAPS:**
   - `?diag=1` gating, `pointer-events-none` / `pointer-events-auto` touch pass-through, honest `"Unknown / Not exposed"` GPU reporting, zero network calls, centralized gesture reset (`resetPointerInteractionState`), and `handlePointerAbort` preventing accidental world clicks on `pointercancel`/`lostpointercapture` are well-designed.
   - However, `DiagnosticsOverlay` shows contradictory state (`Context: OK` alongside `WebGL: UNAVAILABLE` and `2D fallback: ACTIVE`) if `r3d.render()` throws at runtime, and makes `IsoWorldRenderer3D.getDiagnosticInfo()`'s `'CONTEXT LOST'` state unreachable in the UI (`FA-11.4-05`, `MEDIUM`).
   - Mutation testing (`FA-11.4-07`, `MEDIUM`) proved that **6 of 17** targeted defects injected into Phase 11.4 code **survived** the repository's new test suite because `App.tsx` and `DiagnosticsOverlay.tsx` are only checked by static source-text regexes rather than behavioral execution.
6. **Working Tree Hygiene:** No Phase 11.4 commits exist yet (`HEAD == a251cfa`), and an unrelated pre-existing modification in `PHASE_11_3_RELEASE_NOTES.md` causes `git diff --check` to fail with exit code `2` (`FA-11.4-08`, `LOW`).

---

## 2. Git Baseline Verification

| Check | Expected | Actual | Status |
|---|---|---|---|
| Current branch | `feature/phase-11.4-reliability` | `feature/phase-11.4-reliability` | PASS |
| Current `HEAD` | Derived from `a251cfae6a8f4553460b6ab0cfe61736112a62a6` | `a251cfae6a8f4553460b6ab0cfe61736112a62a6` (0 commits on branch; all Phase 11.4 work is uncommitted in working tree) | NOTE |
| `HEAD^` (parent of RC commit) | `9032979656e4336937ac2aa5a671b98de88253d8` | `9032979656e4336937ac2aa5a671b98de88253d8` | PASS |
| Local & remote `rc/phase-11.3-recovered-baseline` | `a251cfae6a8f4553460b6ab0cfe61736112a62a6` | `a251cfae6a8f4553460b6ab0cfe61736112a62a6` | PASS |
| Annotated tag `rc-phase-11.3-baseline-1` | Points to `a251cfae6a8f4553460b6ab0cfe61736112a62a6` | Tag object `00542c02e1bed48a67e8c6980165a76b38b9b1c3` → `a251cfae6a8f4553460b6ab0cfe61736112a62a6` | PASS |
| Local & remote `main` | `9032979656e4336937ac2aa5a671b98de88253d8` | `9032979656e4336937ac2aa5a671b98de88253d8` | PASS |
| `git diff a251cfa..HEAD` | Empty or Phase 11.4 commits | Empty (no commits created yet) | PASS |
| `git diff --cached` | Empty | Empty (nothing staged) | PASS |

### Protected File Integrity Verification

Every protected file was verified both via `git hash-object` against `a251cfa:<path>` and via SHA-256:

- `package.json`: `5ff872a191674ee0f3d2187ce993f481b0a122c4d7a9a1d9e24bdd6093379ad1` — **UNCHANGED**
- `bun.lock`: `66d07b5b2f862019f790f6830886ae08cc0855ce6bcd05859c73966483bad261` — **UNCHANGED**
- `src/core/*.ts` (all 15 files, blob-compared against `a251cfa`): `0` diffs — **UNCHANGED**
- `public/assets/aistudio/*.md` (all 5 canonical v14.2 & lore files, blob-compared against `a251cfa`): `0` diffs — **UNCHANGED**

---

## 3. Complete Change-Scope Review

### Tracked Modified Files (`git diff --stat`, 7 files: `+287 / -30`)
1. `src/App.tsx` (`+85 / -9`): Adds `rendererInitFailedRef`, `contextStatusRef`, `onContextRestored` callback, extended `RuntimeDiagnosticsSnapshot` fields, `resetInteractionState` wrapper, `visibilitychange` / `pagehide` / `orientationchange` listeners, `handlePointerAbort`, and `<canvas onPointerCancel={handlePointerAbort} onLostPointerCapture={handlePointerAbort}>`.
2. `src/components/DiagnosticsOverlay.tsx` (`+40 / -12`): Extends `RuntimeDiagnosticsSnapshot` (`webglVersion`, `rendererInit`, `contextStatus`, `fallback2d`), renders explicit rows for each, always renders GPU row with `'Unknown / Not exposed'` fallback, and renders `'N/A'` for `DC`/`Tri` when `null`.
3. `src/game/coreBridge.ts` (`+6 / -0`): Adds `validateCoreSnapshotJson(rawJson: string)` delegating to `validateAndLoadSnapshot(rawJson)`.
4. `src/game/engine.ts` (`+158 / -10`): Modifies `saveGame()`, `tryLoadFromStorageKey()`, and `loadGame()`; adds `lastSaveError`, `lastLoadFailure`, `MAX_SUPPORTED_WRAPPER_VERSION`, `lastLifecycleAutosaveMs`, `lifecycleAutosave()`, `validateStoredSave()`, and `captureLoadRollback()`.
5. `src/game/isoRenderer3D.ts` (`+9 / -0`): Adds `onContextRestored` option and `webglcontextrestored` listener registration/removal in constructor and `dispose()`.
6. `TEST_REPORT.md` (`+9 / -0`): Appends Phase 11.4 test summary.
7. `PHASE_11_3_RELEASE_NOTES.md` (`+8 / -2`): **Unexpected carry-over modification** from prior Phase 11.3 work containing trailing whitespace and stale `BLOCKED` Vercel metadata (`FA-11.4-08`).

### Untracked New Phase 11.4 Code & Test Files
- `src/game/interactionReset.ts` (20 lines): Pure `resetPointerInteractionState()` helper.
- `tests/v14_phase11_4_reliability.test.ts` (186 lines, 15 tests).
- `tests/v14_phase11_4_saveload_forensics.test.ts` (167 lines, 10 tests).
- Untracked Phase 11.3 / Phase 11.4 Markdown documentation files in repository root (22 `.md` files).

---

## 4. Audit A — Save/Load Transactional Safety

### A1. Validation Purity (`validateCoreSnapshotJson`)
**Status: VERIFIED READ-ONLY.**

Tracing `CoreGameBridge.validateCoreSnapshotJson(rawJson)` (`src/game/coreBridge.ts:1015-1018`) → `validateAndLoadSnapshot(rawJson)` (`src/core/inventoryAndSave.ts:1117-1166`):
1. `JSON.parse(rawJson)` creates a fresh detached object graph (`lines 1121-1125`).
2. Structural header checks inspect primitive/truthy properties (`lines 1127-1137`); note `typeof parsed === 'object' && parsed !== null` safely rejects `'null'`, arrays, and primitives without throwing (verified via probe).
3. `computeSnapshotChecksum(rest)` (`lines 975-1000, 1139-1146`) serializes `rest` deterministically to compute a hash; no external state is mutated.
4. `parsed.saveFormatVersion > SAVE_FORMAT_VERSION` (`lines 1148-1153`) returns early before migration.
5. `migrateSnapshotSequential(parsed)` (`lines 1030-1112`) starts with `const copy = JSON.parse(JSON.stringify(rawParsed))` (`line 1034`) and mutates only `copy`.
6. `verifyItemLocationInvariants(snapshot.campaign)` (`line 1157`) only iterates `snapshot.campaign` and returns `{ valid, errors }`.
7. Module-level `let`/`var` audit across all of `src/core/*.ts` and `src/game/*.ts` found **zero** mutable module globals in `src/core/*` (the only module `let` variables in `src/game/*` are 3 2D vignette gradient cache variables in `src/game/renderer.ts:24-26`).
8. `this.sandbox` on `CoreGameBridge` is never read or written by `validateCoreSnapshotJson()`.

### A2 & Section 5. Rollback Completeness Assessment (`captureLoadRollback`)

Every instance property of `GameEngine` (`src/game/engine.ts:57-107, 295-307`) and `CoreGameBridge` (`src/game/coreBridge.ts:201-210`) was enumerated at runtime and cross-checked against `tryLoadFromStorageKey()` (`src/game/engine.ts:351-443`) and `captureLoadRollback()` (`src/game/engine.ts:446-474`):

| Scope | Total Runtime Properties | Captured by `captureLoadRollback()` | Omitted Properties | Mutated Inside `tryLoadFromStorageKey()`? |
|---|---|---|---|---|
| `GameEngine` | 28 (excl. `core`) | **18** in `engineKeys` (`tiles`, `resources`, `stats`, `equipment`, `inventory`, `units`, `buildings`, `idCounter`, `camera`, `projectiles`, `particles`, `floatingTexts`, `dismissedChestObjectId`, `lastCombatTime`, `selectedUnitIds`, `selectedBuildingId`, `buildMode`, `screen`) + `unitPaths` deep-copied + `camera` shallow-copied | `time`, `hitstopTimer`, `mobileMode`, `hoverGrid`, `autoSaveTimer`, `titlePanAngle`, `bannerMessage`, `bannerTimer`, `lastSaveError`, `lastLoadFailure`, `lastLifecycleAutosaveMs` | Only `lastLoadFailure` (intentionally set on return). None of `time`, `hitstopTimer`, `mobileMode`, `hoverGrid`, `autoSaveTimer`, `titlePanAngle` are touched during load. |
| `CoreGameBridge` | 10 | **9** in `coreKeys` (`sandbox`, `fieldSelection`, `fogGrid`, `activeFormation`, `activeLootWindow`, `combatLog`, `combatLogSeq`, `deathEventSeq`, `worldInteractSeq`) | `rendererMode` | No (`rendererMode` is untouched by `reset()` and `importCoreSnapshotJson()`). |

**In-Place Mutation vs. Reference Replacement Analysis:**
- `this.core.reset()` (`coreBridge.ts:219-230`) assigns brand-new objects to `sandbox`, `fieldSelection`, `fogGrid`, and `combatLog`; pre-load objects referenced by `cSaved` are **not** mutated in place.
- `this.core.importCoreSnapshotJson()` (`coreBridge.ts:1020-1030`) assigns a new `this.sandbox` object and calls `attachBattlefieldWorldObjects()` on that **new** `sandbox`, leaving `cSaved.sandbox` untouched.
- `this.tiles = fresh.tiles` (`engine.ts:380`) replaces `this.tiles` before `tileUpdates` mutates `this.tiles[gy][gx]` (`lines 383-395`) and `this.core.fogGrid.tiles[idx]` (which is the **new** `fogGrid` created by `this.core.reset()` at `line 371`), leaving `eSaved.tiles` and `cSaved.fogGrid` untouched.
- `this.core.fieldSelection.controlGroups[slot] = ...` (`line 412`) mutates the **new** `fieldSelection` created by `this.core.reset()`, leaving `cSaved.fieldSelection` untouched.
- `this.clampCamera()` (`line 422`): when `data.camera` is `undefined`, `this.camera` still points to `cameraRef` and `clampCamera()` mutates `x/y/targetX/targetY` in place. `Object.assign(cameraRef, cameraCopy)` (`line 467`) accurately restores those in-place mutations.
- `this.unitPaths.clear()` (`line 426`): mutates the `Map` in place; `pathsSaved` (`lines 462, 471-472`) restores all entries.
- `this.core.syncAvatarToSceneUnit(this.getHero())` (`line 433`): mutates the hero inside `this.units` (`data.units ?? fresh.units`, both distinct from `eSaved.units`) and `this.core.sandbox` (distinct from `cSaved.sandbox`). **Edge case note:** if a crafted save had `data.units` sharing object identity with live `this.units` (impossible after `JSON.parse`), only then would it alias.

**Inaccuracy in Executor's Report:** `PHASE_11_4_4_SAVE_LOAD_HARDENING_REPORT.md` states `captureLoadRollback()` stores *"references to 19 engine fields and 9 CoreGameBridge fields, a copy of unitPaths, and a copy of camera values."* `engineKeys` actually contains **18** keys (`unitPaths` is the 19th only if double-counted), and 8 gameplay/UI fields on `GameEngine` (`time`, `hitstopTimer`, `mobileMode`, `hoverGrid`, `autoSaveTimer`, `titlePanAngle`, `bannerMessage`, `bannerTimer`) plus `core.rendererMode` are not in the rollback snapshot (`FA-11.4-02`).

### A3. Independent Failure Injection Results

An independent test harness (using `Object.keys(engine)` and `Object.keys(engine.core)` dynamically rather than a hardcoded key list, after advancing simulation 30 ticks and mutating nested properties on `hero`, `tiles[3][3]`, `inventory`, `sandbox.campaign`, `combatLog`, `unitPaths`, `camera`, `time`, and `mobileMode`) executed 16 failure-injection scenarios:

| # | Injected Scenario | `loadGame('manual')` | `lastLoadFailure` | Full 38-Field Deep Diff | Stored Save Preserved? |
|---|---|---|---|---|---|
| 1 | Invalid JSON (`"{oops"`) | `false` | `'invalid_json'` | `[]` (0 diffs) | Yes |
| 2 | Invalid `SaveSnapshot` checksum | `false` | `'invalid_snapshot'` | `[]` (0 diffs) | Yes |
| 3 | Missing `campaign` in `SaveSnapshot` | `false` | `'invalid_snapshot'` | `[]` (0 diffs) | Yes |
| 4a | Unsupported outer `saveFormatVersion: 99` | `false` | `'unsupported_version'` | `[]` (0 diffs) | Yes |
| 4b | Unsupported inner `SaveSnapshot` `saveFormatVersion: 99` with valid recomputed checksum | `false` | `'unsupported_version'` | `[]` (0 diffs) | Yes |
| 5 | `importCoreSnapshotJson` returns `false` after `core.reset()` | `false` | `'invalid_snapshot'` | `[]` (0 diffs) | Yes |
| 6a | `importCoreSnapshotJson` throws immediately | `false` | `'load_failed'` | `[]` (0 diffs) | Yes |
| 6b | `importCoreSnapshotJson` mutates `sandbox` + `combatLog` then throws | `false` | `'load_failed'` | `[]` (0 diffs) | Yes |
| 7 | Failure after import (`syncAvatarToSceneUnit` throws) | `false` | `'load_failed'` | `[]` (0 diffs) | Yes |
| 8a | Failure during world restoration (`tileUpdates` contains `null` after valid entry) | `false` | `'load_failed'` | `[]` (0 diffs) | Yes |
| 8b | Failure during hero lookup after world/unit assignment | `false` | `'load_failed'` | `[]` (0 diffs) | Yes |
| 9a | Failure during camera restoration (`clampCamera` throws) | `false` | `'load_failed'` | `[]` (0 diffs) | Yes |
| 9b | Save missing `camera` block + out-of-bounds live `camera.x = 1e7` + late throw | `false` | `'load_failed'` | `[]` (0 diffs) | Yes |
| 10 | Failure during selection sync (`syncSelectionToCore` throws) | `false` | `'load_failed'` | `[]` (0 diffs) | Yes |
| 11a | Failure on final line (`updateFogOfWar` throws after all state replaced) | `false` | `'load_failed'` | `[]` (0 diffs) | Yes |
| 11b | `core.reset()` completes then throws | `false` | `'load_failed'` | `[]` (0 diffs) | Yes |
| 12 | `localStorage.getItem` throws `SecurityError` during read | `false` | `'storage_unavailable'` | `[]` (0 diffs) | Yes |

**However**, two bugs were uncovered outside those 16 cases:
- **Semantic wrapper bypass (`FA-11.4-01`, `HIGH`):** Setting `units: []`, `resources: "not-an-object"`, or deleting `coreSnapshotJson` is **accepted** (`loadGame('manual') === true`), leaving `getHero() === null`, corrupt `resources`, or a fresh reset `core` paired with old engine units.
- **Sticky `storage_unavailable` (`FA-11.4-03`, `MEDIUM`):** After Scenario 12 sets `lastLoadFailure = 'storage_unavailable'`, a subsequent `loadGame('manual')` when storage is healthy again—but empty—falsely reports `lastLoadFailure === 'storage_unavailable'` and displays `"Хранилище браузера недоступно"` instead of `"Сохранение не найдено"`.

### A4. Successful Load Consistency
For well-formed saves produced by `saveGame()`, `loadGame()` accurately restores `core.sandbox` (campaign, mission, activeMap, eventJournal), `tiles` + `tileUpdates` + `fogGrid`, `units`, `buildings`, `resources`, `stats`, `equipment`, non-consumable `inventory`, `controlGroups`, `activeFormation`, `camera`, `selectedUnitIds` (`{'u_hero'}`), `screen` (`'PLAYING'`), and runs `syncAvatarToSceneUnit`, `syncSelectionToCore`, and `updateFogOfWar`. Minor pre-existing omissions on load: `autoSaveTimer`, `hitstopTimer`, `hoverGrid`, and `mobileMode` are not reset (`FA-11.4-02`).

### A5. Autosave Audit
- **Manual slot isolation:** Verified (`lifecycleAutosave` calls `saveGame('auto')` → `AUTO_SAVE_KEY = 'ashen_crown_autosave_v1'`; `MANUAL_SAVE_KEY` is never written).
- **Combat & screen guards on `lifecycleAutosave`:** Verified (`screen === 'PLAYING'`, `!isPlayerInActiveCombat()`, 5,000 ms throttle). Burst of 20 lifecycle events in 2 seconds produced exactly 1 write.
- **No gameplay state mutation:** Verified (only `lastLifecycleAutosaveMs` and `lastSaveError` change).
- **Single-threaded JS execution:** Because `localStorage.setItem` is synchronous on the main thread, `visibilitychange`/`pagehide` and manual save button clicks cannot interleave mid-serialization.
- **Defects found (`FA-11.4-04`, `MEDIUM`):**
  1. Failed `saveGame('auto')` (both `lifecycleAutosave` and the 20s periodic autosave at `engine.ts:1919`) triggers a 5.5-second user error banner (`engine.ts:282`), spamming the player every 20s when `localStorage` quota is full.
  2. Pre-existing periodic 20s autosave (`engine.ts:1919`) calls `this.saveGame('auto')` **without** `!this.isPlayerInActiveCombat()` or `canSaveNow()`, saving mid-combat in violation of `§341.6`.
  3. Both Title `"Продолжить"` (`App.tsx:832`: `loadGame()`) and Pause `"Загрузить"` (`App.tsx:1029`: `loadGame('latest')`) default to `'latest'`, which compares `savedAtIso` timestamps (`engine.ts:495-498`). Because `visibilitychange`/`pagehide` writes a fresh `AUTO_SAVE_KEY` whenever the player switches tabs or locks the phone, `"Загрузить"` in the Pause menu will load the tab-switch autosave rather than the player's explicit `"Сохранить"` slot whenever the tab switch happened later.

---

## 5. Audit A6 — Transactional Architecture Comparison

### Three Distinct Claims Assessment
| Claim | Verdict | Justification |
|---|---|---|
| **1. Tested failure recovery** | **YES (for valid-schema / runtime-fault failures); NO for semantic wrapper corruption** | All 16 runtime/checksum/JSON/import/apply fault injections recover cleanly, but malformed wrapper payloads (`units: []`, missing `coreSnapshotJson`) bypass validation (`FA-11.4-01`). |
| **2. Complete field coverage** | **NO** | 18/28 `GameEngine` fields (+ `unitPaths`) and 9/10 `CoreGameBridge` fields are captured (`FA-11.4-02`). |
| **3. Formal atomicity guarantee** | **NO** | Relies on a manually maintained, untyped string array of field names and the implicit invariant that `tryLoadFromStorageKey()` replaces rather than mutates pre-load object graphs. |

### Comparison of Architectural Options (Without Modifying `src/core/*`)

| Criterion | Option A: Explicit Rollback Field List (Current) | Option B: Staging `CoreGameBridge` + Staged State Swap | Option C: Single Replaceable `CampaignSessionState` Container | Option D: Core-Level Transactional Import |
|---|---|---|---|---|
| **Feasibility under `src/core/*` freeze** | **Feasible** (implemented in `engine.ts`). | **Fully feasible** without touching `src/core/*`: instantiate `const nextCore = new CoreGameBridge()`, run `nextCore.importCoreSnapshotJson(...)`, build `nextTiles`/`nextUnits`/`nextCamera` in local variables, validate all invariants (`nextHero != null`), then swap `this.core = nextCore` and assign fields in an exception-free commit block. | **Feasible** in `src/game/*` (`engine.ts` + `coreBridge.ts`), keeping `src/core/*` untouched. | **BLOCKED** by `src/core/*` freeze (requires modifying `src/core/inventoryAndSave.ts` / `saveManager.ts`). |
| **Required architectural changes** | Minimal (`engine.ts` only). | Small-to-moderate (`engine.ts` only; `this.core` is already a non-`readonly` public property on `GameEngine`, line 57 — verify no external caller caches `engine.core` across loads; `App.tsx` accesses `engine.core` dynamically each frame). | Moderate refactor across `engine.ts` (~3,100 lines) to move all 20+ mutable campaign fields under `this.state`. | Changes inside protected `src/core/*` + still requires wrapper-state staging in `engine.ts`. |
| **Compatibility risk** | Low, but silent drift risk if new fields are added to `GameEngine` or `CoreGameBridge`. | Very low if `rendererMode` is copied (`nextCore.rendererMode = this.core.rendererMode`) and no component holds a long-lived reference to `engine.core`. | Medium (large diff across `engine.ts` references). | High (touches frozen canonical core). |
| **Complexity** | Low (~30 LOC), high cognitive maintenance burden. | Low-to-medium (~60 LOC), eliminates `rollback()` entirely because live `this.core` and `this.*` are untouched until validation + construction finish. | Medium-high (mechanical refactor of `this.x` → `this.state.x`). | Medium, and still incomplete alone because `GameEngine` owns units/tiles/buildings outside `src/core/*`. |
| **Long-term maintainability** | **Weakest** — fragile against future property additions or in-place helpers. | **Strong** — naturally atomic for `CoreGameBridge` and world construction without touching `src/core/*`. | **Strongest** — O(1) atomic pointer swap `this.state = nextState` enforced by TypeScript types. | **Not viable** while `src/core/*` is frozen, and insufficient without Option B/C for wrapper state. |

> **Auditor Note on Executor's `BLOCKED` Claim:** The executor was right to refuse to claim formal atomicity for Option A, **but** true staging-based transactional loading *is* achievable within `src/game/*` (Option B, or Option B + C) without modifying `src/core/*`.

---

## 6. Audit B — Mobile Runtime Diagnostics (`11.4.1`)

| Requirement | Inspection Result | Verdict |
|---|---|---|
| Actual FPS & frame time | Computed from real `requestAnimationFrame` `rawDt` over 0.5s windows (`App.tsx:346-352`: `Math.round(diagFrames / diagAccum)`, `diagFrameMsSum / diagFrames`). Zero extra `setInterval` timers when disabled (`lines 407-411`). | PASS |
| Actual draw calls & triangles | Read directly from `this.renderer.info.render.calls` and `.triangles` (`isoRenderer3D.ts:1367-1368`) after `r3d.render()` executes in the same frame; shown as `'N/A'` in 2D mode (`DiagnosticsOverlay.tsx:121-122`). | PASS |
| WebGL1 / WebGL2 identification | Uses `gl instanceof WebGL2RenderingContext` (`isoRenderer3D.ts:1358-1359`). | PASS |
| GPU information handling | Queries `WEBGL_debug_renderer_info` (`UNMASKED_RENDERER_WEBGL`); displays `'Unknown / Not exposed'` when empty/masked (`DiagnosticsOverlay.tsx:108-110`). Never fabricated. | PASS |
| Canvas resolution & DPR | Reads `canvas.width × canvas.height`, `window.devicePixelRatio`, and `r3d.renderer.getPixelRatio()` / 2D `fallbackDpr`. *Minor note:* in 3D mode `canvasWidth × canvasHeight` reflects the 2D tactical overlay canvas buffer, which matches the viewport × capped DPR (`min(dpr, 1.5|2)`), whereas `IsoWorldRenderer3D` caps mobile/software DPR at `1.25`/`1.0` (`isoRenderer3D.ts:219`). `effectiveDpr` accurately shows the 3D renderer's pixel ratio, though buffer px is read from `canvasRef`. | PASS (minor note) |
| Hidden without `?diag=1` | Initialized strictly from `params.get('diag') === '1' \|\| params.get('diagnostics') === '1'` (`App.tsx:61`); `F9` keyboard toggle on desktop (`line 449`). | PASS |
| Touch pass-through & interactive Hide | `<aside className="... pointer-events-none">` (`DiagnosticsOverlay.tsx:46`); `<button className="pointer-events-auto min-h-[32px] ...">` (`line 54`). | PASS |
| Zero external network requests | Verified across `DiagnosticsOverlay.tsx`, `App.tsx`, and `isoRenderer3D.ts` — no `fetch`, `XMLHttpRequest`, `sendBeacon`, `WebSocket`, or image beacons. | PASS |
| Stale / contradictory state after fallback | **DEFECT (`FA-11.4-05`, `MEDIUM`):** (1) If `r3d.render()` throws (`App.tsx:271-281`), `use3DRef.current` becomes `false` while `contextStatusRef.current` remains `'OK'`, displaying `Context: OK` alongside `WebGL: UNAVAILABLE` and `2D fallback: ACTIVE`. (2) On `webglcontextlost`, `use3DRef.current = false` causes `info3D` to become `null` (`App.tsx:355`), so `webglState` renders `'UNAVAILABLE'` instead of `'CONTEXT LOST'`, making `isoRenderer3D.ts:1363`'s `'CONTEXT LOST'` state unreachable in the overlay. (3) Header still reads `"Диагностика RC 11.3"` (`DiagnosticsOverlay.tsx:49`). | DEFECT |

---

## 7. Audit C — Runtime Stability (`11.4.5`)

1. **Gesture & Keyboard Cleanup (`src/game/interactionReset.ts`, `src/App.tsx:559-590`):**
   - `resetPointerInteractionState()` clears `pointers`, `pinch.active`, `suppressTapAfterPinch`, `drag.active`, `marquee`, and (when `clearKeys = true`) `keysHeld`.
   - `blur`, `visibilitychange` (`hidden`), and `pagehide` pass `clearKeys = true`; `orientationchange` passes `clearKeys = false` (appropriate for hybrid devices).
2. **Pointer Cancel & Lost Capture (`src/App.tsx:722-733, 809-810`):**
   - Previously, `onPointerCancel={handlePointerUp}` ran click-dispatch logic (`!drag.moved` → `engine.handleWorldPrimaryClick`), meaning an incoming call, OS gesture, or palm rejection cancelling a touch before movement threshold issued an unintended move/attack order!
   - `handlePointerAbort` fixes this cleanly: if `e.pointerId` is still tracked, it deletes the pointer and resets gesture state **without** calling `handleWorldPrimaryClick` / `handleWorldSecondaryClick` / `handleMarqueeSelect`. On a normal `pointerup`, `handlePointerUp` deletes `e.pointerId` first (`line 737`), so the subsequent browser `lostpointercapture` event hits `if (!pointersRef.current.has(e.pointerId)) return;` (`line 723`) and exits cleanly as a no-op.
3. **Listener Removal, RAF Cleanup & Repeated Mount/Unmount:**
   - All 6 window/document listeners in the keyboard/lifecycle effect (`keydown`, `keyup`, `blur`, `visibilitychange`, `pagehide`, `orientationchange`, `App.tsx:577-590`) have symmetric `removeEventListener` calls with identical function references.
   - Render loop `rafId` and `resize` listener are cleaned up (`App.tsx:418-421`).
   - Touch-prevention listeners (`gesturestart`, `gesturechange`, `touchmove`) are cleaned up (`App.tsx:439-443`).
   - `IsoWorldRenderer3D.dispose()` (`isoRenderer3D.ts:1393-1416`) removes both `webglcontextlost` and `webglcontextrestored` listeners and disposes geometries, materials, `fogDataTex`, `envRT`, `models`, `textures`, `renderer`, and clears `mountEl.innerHTML`. (`src/main.tsx` mounts `<App />` without `<StrictMode>`, and even under double-mount the mount/cleanup pair in `App.tsx:135-186` is symmetric.)
4. **WebGL Context Loss & Restoration Behavior (`src/App.tsx:150-163`, `src/game/isoRenderer3D.ts:233-246`):**
   - **Does 2D fallback remain usable after `webglcontextrestored`? YES.** Verified in DOM and renderer code: `<div ref={webglMountRef}>` (`App.tsx:803`) is underneath `<canvas ref={canvasRef}>` (`App.tsx:806`) and has `pointer-events-none`. Once `use3DRef.current = false`, `App.tsx:294` calls `renderWorld(ctx, vw, vh, renderState)`, which paints an opaque `#0b0d12` `fillRect(0, 0, width, height)` (`src/game/renderer.ts:123-124`) every frame, completely occluding the stale WebGL canvas. `onContextRestored` keeps `use3DRef.current = false`, preventing Three.js from rendering broken black/untextured meshes whose procedural textures, PMREM environment target (`envRT`), and geometry buffers were invalidated by context loss.
   - **Resource hygiene flaw (`FA-11.4-06`, `LOW`):** Because `isoRenderer3D.ts:234` calls `ev.preventDefault()` on `webglcontextlost` and `onContextLost` never calls `r3d.dispose()`, Three.js's internal `onContextRestore` handler (`node_modules/three/src/renderers/WebGLRenderer.js:406`) still fires on `webglcontextrestored` and re-initializes a live WebGL context that the app will never use until page reload.

---

## 8. Audit D — Code Quality & Mutation Testing

### Code Quality Observations
- **Unsafe `any` (`FA-11.4-09`, `LOW`):** 5 new `any` usages were introduced in `src/game/engine.ts` (`lines 325, 329, 447, 448`), bypassing compile-time property checking on `validateStoredSave()` and `captureLoadRollback()`.
- **Brittle error classification (`FA-11.4-09`, `LOW`):** `engine.ts:345` uses `/новее поддерживаемой/.test(v.error ?? '')` to distinguish `unsupported_version` from `invalid_snapshot`.
- **Overly broad `catch` in `tryLoadFromStorageKey` (`engine.ts:438`):** Appropriate as a last-resort rollback safety net, provided pre-validation (`FA-11.4-01`) rejects malformed save structures cleanly beforehand with `'invalid_snapshot'` rather than letting them crash mid-apply as `'load_failed'`.

### Independent Mutation Testing Results (17 Mutants)

Executed in an isolated scratch copy outside the repository against the 25 Phase 11.4 tests (`tests/v14_phase11_4_reliability.test.ts` + `tests/v14_phase11_4_saveload_forensics.test.ts`):

| Mutant ID | Targeted Mutation | Repo Phase 11.4 Tests (`25`) | Verdict | Analysis |
|---|---|---|---|---|
| M01 | Remove `rollback()` on `import === false` (`engine.ts:375`) | `1/25` failed (`F3`) | **KILLED** | Catches failed-import rollback removal. |
| M02 | Remove `Object.assign(cameraRef, cameraCopy)` (`engine.ts:467`) | `1/25` failed (`F7`) | **KILLED** | Catches in-place `clampCamera()` mutation. |
| M03 | Remove `unitPaths` restore loop (`engine.ts:472`) | `5/25` failed (`F3–F7`) | **KILLED** | Strong coverage. |
| M04 | Drop `'combatLog'` from `coreKeys` in `captureLoadRollback()` (`engine.ts:455`) | **`0/25` failed** | **SURVIVED** | `playingWithProgress()` in `saveload_forensics.test.ts` never pushes a `combatLog` entry (`[]` equals reset `[]`). *(Killed `11/28` by independent audit suite.)* |
| M05 | Drop `'tiles'` from `engineKeys` (`engine.ts:450`) | `1/25` failed (`F6`) | **KILLED** | Caught by `F6`. |
| M06 | Remove `if (this.isPlayerInActiveCombat()) return false;` (`engine.ts:316`) | `2/25` failed | **KILLED** | Caught, though repo tests monkey-patch `isPlayerInActiveCombat` instead of setting real combat state. |
| M07 | Remove 5s throttle check in `lifecycleAutosave` (`engine.ts:317`) | `1/25` failed | **KILLED** | Caught. |
| M08 | Change `lifecycleAutosave` to call `saveGame('manual')` (`engine.ts:318`) | `2/25` failed | **KILLED** | Caught. |
| M09 | Report save failure as `'Кампания сохранена'` + `return true` (`engine.ts:280`) | `3/25` failed | **KILLED** | Caught. |
| M10 | Bypass `validateCoreSnapshotJson` (`engine.ts:343`) | `1/25` failed (`F2`) | **KILLED** | Caught. |
| M11 | Replace `onBlur` body with no-op (`App.tsx:560`) | **`0/25` failed** | **SURVIVED** | Test 14 only regex-greps `addEventListener('blur'` in `App.tsx` source text. |
| M12 | Revert `onLostPointerCapture` to `handlePointerUp` (`App.tsx:810`) | **`0/25` failed** | **SURVIVED** | Test 14 only greps `/onLostPointerCapture=/`; tap-on-cancel regression goes undetected. |
| M13 | Disable `document.visibilityState === 'hidden'` branch (`App.tsx:563`) | **`0/25` failed** | **SURVIVED** | No behavioral DOM/event test for `App.tsx`. |
| M14 | Remove `'Unknown / Not exposed'` from visible `<dd>` text (`DiagnosticsOverlay.tsx:109`) | **`0/25` failed** | **SURVIVED** | Test 15 greps `/Unknown \/ Not exposed/`, which still matches the `title=` attribute on line 107! |
| M15 | Remove `removeEventListener('webglcontextrestored', ...)` (`isoRenderer3D.ts:1396`) | `1/25` failed | **KILLED** | Static regex catches literal removal. |
| M16 | Remove `suppressTapAfterPinch.current = false` (`interactionReset.ts:17`) | `1/25` failed | **KILLED** | Unit test on helper catches it. |
| M17 | Flip `use3DRef.current = false` → `true` inside `onContextRestored` (`App.tsx:159`) | **`0/25` failed** | **SURVIVED** | Critical safety invariant (staying on 2D after context restore) has zero test coverage! |

**Mutation Score:** `11 / 17` killed (`64.7%`). Save/Load unit tests are substantially stronger (`10 / 11` killed), whereas UI/Diagnostics/Renderer integration tests in `App.tsx` and `DiagnosticsOverlay.tsx` rely on superficial regex matching (`1 / 6` killed, `FA-11.4-07`).

---

## 9. Audit E — Regression Results

All mandatory commands were executed directly against `/home/antigravity/Okean0807/Ashen-Crown-2`:

| Command | Exit Code | Result Summary |
|---|---|---|
| `npm test` | `0` | **82 / 82 PASS** (`0` failed, `0` skipped: 57 baseline + 15 in `v14_phase11_4_reliability.test.ts` + 10 in `v14_phase11_4_saveload_forensics.test.ts`) |
| `npx tsc --noEmit` | `0` | **PASS** (0 type errors) |
| `npm run build` | `0` | **PASS** (`dist/index.html` `1.41 kB`, `dist/assets/index-Bk3GzArJ.css` `45.10 kB`, `dist/assets/index-4_rjOutR.js` `1,435.94 kB` / `385.84 kB` gzip; built in `2.86s`) |
| `git diff --check` | **`2`** | **FAIL** — 6 trailing-whitespace errors in `PHASE_11_3_RELEASE_NOTES.md` (`lines 5–10`). Note: `git diff --check -- src tests` exits `0`. |

### Warnings Observed
1. Vite `configLoader: 'native'` deprecation notice from `vite.config.ts` (pre-existing).
2. Vite chunk-size warning (`1,435.94 kB > 500 kB`, pre-existing; bundle splitting is deferred to Phase 11.4.6).

### Environment Limitations
- **Browser / Playwright runtime validation:** **NOT PERFORMED** in Phase 11.4 (neither by the executor nor during this audit).
- **Physical Android device validation:** **NOT_TESTED** (no physical device access from VM).

---

## 10. Classified Findings

### FA-11.4-01 — Incomplete Semantic Validation of Outer Save Wrapper Allows Broken / Hero-less State to Load and Overwrite Autosave
1. **Finding ID:** `FA-11.4-01`
2. **Severity:** **HIGH**
3. **Affected file and function:** `src/game/engine.ts` — `validateStoredSave()` (`lines 324–349`) and `tryLoadFromStorageKey()` (`lines 370–436`)
4. **Exact technical evidence:**
   - Line 342: `if (typeof data.coreSnapshotJson === 'string')` makes `coreSnapshotJson` optional. If absent or non-string, `this.core.reset()` (`line 371`) resets v14.2 campaign progress while `lines 398–405` load old `units`/`buildings`/`resources`, splitting core and engine state.
   - Line 339: `if (data.units !== undefined && !Array.isArray(data.units))` accepts `units: []` (no `u_hero`) and malformed unit entries (`[{ id: 'u_hero' }]` with `undefined` coordinates/HP).
   - Lines 398–403: `data.resources`, `data.stats`, `data.equipment` are never validated as objects (`resources: "not-an-object"` is assigned directly to `this.resources`), and non-array truthy `data.inventory` or `null` elements inside `data.tileUpdates` throw a `TypeError` mid-apply (`catch` at `line 438`), misclassifying a corrupt save as `'load_failed'` instead of `'invalid_snapshot'`.
5. **Reproduction scenario:** Store a wrapper JSON with a valid `coreSnapshotJson` and `units: []` (or missing `coreSnapshotJson`) in `ashen_crown_save_v1`, call `engine.loadGame('manual')`, then advance `engine.update(1/30)` for 20+ seconds.
6. **Expected behavior:** `validateStoredSave()` rejects any save missing a string `coreSnapshotJson`, missing a valid living/present `u_hero` unit with finite `x/y/hp`, or containing malformed `resources`/`stats`/`equipment`/`inventory`/`tileUpdates` with `failure: 'invalid_snapshot'` before `core.reset()`.
7. **Actual behavior:** `loadGame('manual')` returns `true` with `getHero() === null` (or severed core/engine state); 20 seconds later `engine.ts:1919` (`this.saveGame('auto')`) overwrites `ashen_crown_autosave_v1` with the broken campaign.
8. **Impact:** Silent campaign state corruption and overwrite of the backup autosave slot if a partially malformed wrapper save is loaded.
9. **Recommended remediation:** Require `typeof data.coreSnapshotJson === 'string'` for `saveFormatVersion >= 3`, validate `resources`/`stats`/`equipment` object shapes, `Array.isArray` + element shapes for `inventory`, `units` (including presence of `id === 'u_hero'` with finite numbers), `buildings`, and `tileUpdates` inside `validateStoredSave()`.
10. **Protected architecture prevents remediation?** **No** (entirely in `src/game/engine.ts`).

---

### FA-11.4-02 — `captureLoadRollback()` Omits 8 `GameEngine` Fields and `CoreGameBridge.rendererMode`, and Successful Load Leaves Transient Timers/Modes Unreset
1. **Finding ID:** `FA-11.4-02`
2. **Severity:** **MEDIUM**
3. **Affected file and function:** `src/game/engine.ts` — `captureLoadRollback()` (`lines 446–474`) and `tryLoadFromStorageKey()` (`lines 369–437`)
4. **Exact technical evidence:** `engineKeys` (`lines 449–453`) lists 18 properties (misreported as 19 in `PHASE_11_4_4_SAVE_LOAD_HARDENING_REPORT.md`), omitting `time`, `hitstopTimer`, `mobileMode`, `hoverGrid`, `autoSaveTimer`, `titlePanAngle`, `bannerMessage`, and `bannerTimer`; `coreKeys` (`lines 454–457`) omits `rendererMode`. Additionally, a *successful* load (`lines 423–436`) never resets `autoSaveTimer`, `hitstopTimer`, `hoverGrid`, or `mobileMode`.
5. **Reproduction scenario:** Play for `19.9s` (`autoSaveTimer = 19.9`), set `mobileMode = 'select_box'`, load a manual save, and advance `0.2s` — `autoSaveTimer` immediately crosses `20s` and overwrites `ashen_crown_autosave_v1`, while `mobileMode` stays stuck in `'select_box'`. Separately, if any future edit to `tryLoadFromStorageKey()` touches `this.time` or `this.autoSaveTimer` before an exception, `captureLoadRollback()` will not restore it.
6. **Expected behavior:** Either adopt staging swap (Option B) or capture all mutable `GameEngine` and `CoreGameBridge` fields in typed rollback state, and reset transient timers/modes (`autoSaveTimer = 0`, `hitstopTimer = 0`, `hoverGrid = null`, `mobileMode = 'smart'`) on successful load.
7. **Actual behavior:** Partial field list in `captureLoadRollback()`, and transient runtime timers/modes leak across successful loads.
8. **Impact:** Maintenance hazard for rollback completeness and unexpected immediate autosave / lingering mobile selection mode after loading.
9. **Recommended remediation:** Prefer Option B (staging `CoreGameBridge` + staged engine state commit) or expand `captureLoadRollback()` with `keyof`-typed completeness and reset transient fields at commit time.
10. **Protected architecture prevents remediation?** **No.**

---

### FA-11.4-03 — Sticky `lastLoadFailure = 'storage_unavailable'` Misreports Subsequent Empty-Storage Loads
1. **Finding ID:** `FA-11.4-03`
2. **Severity:** **MEDIUM**
3. **Affected file and function:** `src/game/engine.ts` — `loadGame()` (`lines 476–536`)
4. **Exact technical evidence:** `loadGame()` never resets `this.lastLoadFailure = null` at method entry. If an earlier call hit `catch` at `line 509` (`this.lastLoadFailure = 'storage_unavailable'`), and a subsequent `loadGame()` runs when storage is accessible again (`getItem` returns `null` for both keys, so `anyPresent === false`), line 520 evaluates `this.lastLoadFailure === 'storage_unavailable' ? 'storage_unavailable' : 'missing'` against the **stale** previous value.
5. **Reproduction scenario:** Trigger one `loadGame()` while `localStorage.getItem` throws `SecurityError`; restore healthy empty `localStorage`; call `loadGame('manual')`.
6. **Expected behavior:** `lastLoadFailure === 'missing'` and banner `'Сохранение не найдено'`.
7. **Actual behavior:** `lastLoadFailure === 'storage_unavailable'` and banner `'Хранилище браузера недоступно. Загрузка невозможна.'`.
8. **Impact:** Misleading user-facing error banner and incorrect diagnostic failure state after transient storage errors.
9. **Recommended remediation:** Reset `this.lastLoadFailure = null` (or track a local `let storageError = false` boolean inside `loadGame()`) at the top of `loadGame()`.
10. **Protected architecture prevents remediation?** **No.**

---

### FA-11.4-04 — Background Autosaves Surface Disruptive Error Banners, Periodic 20s Autosave Ignores Combat (`§341.6`), and `loadGame('latest')` Prefers Tab-Switch Autosaves Over Manual Saves
1. **Finding ID:** `FA-11.4-04`
2. **Severity:** **MEDIUM**
3. **Affected file and function:** `src/game/engine.ts` — `saveGame()` (`lines 225–292`), `lifecycleAutosave()` (`lines 314–321`), `update()` (`lines 1916–1920`); `src/App.tsx` (`lines 832, 1029`)
4. **Exact technical evidence:**
   - `saveGame()` suppresses `'Кампания сохранена'` when `mode === 'auto'` (`line 268`), **but `catch` (`lines 282–289`) calls `this.showBanner(..., 5.5)` unconditionally for both `'manual'` and `'auto'`**.
   - `engine.ts:1919` calls `this.saveGame('auto')` every 20 seconds **without** checking `this.isPlayerInActiveCombat()` or `this.core.canSaveNow(...)`, whereas `lifecycleAutosave()` checks `isPlayerInActiveCombat()` (`line 316`) but not `this.core.canSaveNow(...)`.
   - `App.tsx:1029` (Pause menu `"Загрузить"`) calls `engine.loadGame('latest')`, which picks `AUTO_SAVE_KEY` whenever `aTs > mTs` (`engine.ts:498`). Switching browser tabs or locking the screen triggers `lifecycleAutosave`, making `aTs > mTs` and causing `"Загрузить"` to load the tab-switch autosave instead of the player's explicit manual save.
5. **Reproduction scenario:** (a) Exhaust `localStorage` quota during gameplay — a 5.5s red failure banner appears every 20s and on every tab hide. (b) Save manually, walk elsewhere, switch tabs (`visibilitychange` writes `AUTO_SAVE_KEY`), then click `"Загрузить"` in Pause menu — the tab-switch state loads instead of the manual save.
6. **Expected behavior:** Background autosave failures should log/record `lastSaveError` (or show at most a one-time non-spamming warning); periodic 20s autosave should respect `canSaveNow(isPlayerInActiveCombat())` (`§341.6`); Pause menu `"Загрузить"` semantics (`'manual'` vs `'latest'`) should be intentional and clear.
7. **Actual behavior:** Repeated banner spam on full storage, combat autosaves every 20s, and tab-hide autosaves shadowing manual saves on `"Загрузить"`.
8. **Impact:** Degraded UX under storage pressure, `§341.6` combat-save inconsistency on periodic autosaves, and surprising `"Загрузить"` behavior after tab switches.
9. **Recommended remediation:** Throttle/suppress repeated banner display when `mode === 'auto'`, guard both `lifecycleAutosave` and the 20s timer with `this.core.canSaveNow(this.isPlayerInActiveCombat()).allowed`, and verify whether Pause `"Загрузить"` should target `'manual'` or expose separate Manual / Autosave load actions.
10. **Protected architecture prevents remediation?** **No.**

---

### FA-11.4-05 — Contradictory Diagnostics Status (`Context: OK` / Unreachable `'CONTEXT LOST'`) After Runtime Render Exception or Context Loss
1. **Finding ID:** `FA-11.4-05`
2. **Severity:** **MEDIUM**
3. **Affected file and function:** `src/App.tsx` (`lines 269–282`, `355–387`) and `src/components/DiagnosticsOverlay.tsx` (`line 49`)
4. **Exact technical evidence:**
   - When `r3d.render()` throws (`App.tsx:271–281`), `use3DRef.current = false` is set, **but `contextStatusRef.current` stays `'OK'`**. On line 355, `const info3D = using3D && r3d ? r3d.getDiagnosticInfo() : null` evaluates to `null`, producing `WebGL: UNAVAILABLE`, `Init: FALLBACK_2D`, `2D fallback: ACTIVE`, and **`Context: OK`** simultaneously.
   - When `webglcontextlost` fires (`App.tsx:151–156`), `use3DRef.current` becomes `false`, so `info3D` is again `null` (`line 355`), causing `webglState` (`line 371`) to display `'UNAVAILABLE'` instead of `'CONTEXT LOST'` (making `isoRenderer3D.ts:1363` dead UI code) and wiping out `webglVersion` and `gpuRenderer`.
   - `DiagnosticsOverlay.tsx:49` still renders hardcoded title `"Диагностика RC 11.3"`.
5. **Reproduction scenario:** Enable `?diag=1` and trigger either `WEBGL_lose_context.loseContext()` or an exception inside `r3d.render()`.
6. **Expected behavior:** Consistent `webglState` (`'CONTEXT LOST'` when lost, `'ERROR'`/`'FALLBACK'` when render threw), consistent `contextStatus` (updated when `r3d.render()` fails), preserved last-known `webglVersion`/`gpuRenderer` if available, and updated Phase 11.4 header label.
7. **Actual behavior:** Contradictory `Context: OK` + `WebGL: UNAVAILABLE` on render error; `'CONTEXT LOST'` in `webglState` replaced by `'UNAVAILABLE'` on context loss.
8. **Impact:** Reduces diagnostic trustworthiness during mobile GPU troubleshooting — the primary purpose of Phase 11.4.1.
9. **Recommended remediation:** Update `contextStatusRef` (or separate render-error status) in the `r3d.render()` `catch` block (`App.tsx:272`), derive `webglState` using `contextStatusRef` when `using3D` is `false`, and update the overlay title.
10. **Protected architecture prevents remediation?** **No.**

---

### FA-11.4-06 — Undisposed `IsoWorldRenderer3D` Allows Three.js Internal Context Re-Allocation After `webglcontextlost`
1. **Finding ID:** `FA-11.4-06`
2. **Severity:** **LOW**
3. **Affected file and function:** `src/game/isoRenderer3D.ts` (`lines 233–246`) and `src/App.tsx` (`lines 150–163`)
4. **Exact technical evidence:** `isoRenderer3D.ts:234` calls `ev.preventDefault()` on `webglcontextlost`, instructing the browser to restore the context later, while `App.tsx:158–161` permanently stays on 2D (`RESTORED_STAY_2D`) without calling `r3d.dispose()`. Three.js (`node_modules/three/src/renderers/WebGLRenderer.js:406`) keeps its own `webglcontextrestored` listener active and re-initializes GL state when restoration occurs, even though `use3DRef.current` remains `false`.
5. **Reproduction scenario:** Lose and restore WebGL context during a mobile session.
6. **Expected behavior:** Since the app intentionally stays on 2D until reload, either do not `preventDefault()` if restoration will never be used, or dispose the dead `IsoWorldRenderer3D` after transitioning permanently to 2D (keeping a lightweight listener or message).
7. **Actual behavior:** 2D gameplay remains visually intact (covered by opaque `#0b0d12` 2D canvas), but an unused WebGL context is re-allocated in the background.
8. **Impact:** Unnecessary GPU/driver memory retention on memory-constrained mobile devices after context loss.
9. **Recommended remediation:** Dispose `r3d` on permanent fallback to 2D (or after recording `RESTORED_STAY_2D`) so unused GL contexts are released.
10. **Protected architecture prevents remediation?** **No.**

---

### FA-11.4-07 — Six of Seventeen Targeted Code Mutations Survive Phase 11.4 Automated Tests
1. **Finding ID:** `FA-11.4-07`
2. **Severity:** **MEDIUM**
3. **Affected file and function:** `tests/v14_phase11_4_reliability.test.ts` (`lines 159–185`) and `tests/v14_phase11_4_saveload_forensics.test.ts` (`lines 17–44`)
4. **Exact technical evidence:** Mutation testing showed 6 surviving mutants (`M04`, `M11`, `M12`, `M13`, `M14`, `M17`):
   - `M04`: Dropping `'combatLog'` from `coreKeys` in `captureLoadRollback()` survived because `playingWithProgress()` leaves `combatLog` empty.
   - `M11–M13`: Breaking `onBlur`, reverting `onLostPointerCapture` to `handlePointerUp` (re-introducing accidental click on cancel), and disabling `visibilityState === 'hidden'` in `App.tsx` all survived because test 14 only greps source strings.
   - `M14`: Deleting `'Unknown / Not exposed'` from the rendered `<dd>` element in `DiagnosticsOverlay.tsx` survived because test 15 greps the file text and matches the `title=` attribute instead.
   - `M17`: Setting `use3DRef.current = true` inside `onContextRestored` (re-enabling broken 3D rendering with stale GPU resources) survived completely.
5. **Reproduction scenario:** Apply any of mutants `M04`, `M11`–`M14`, or `M17` and run `npm test` — all 82 tests still pass (`exit 0`).
6. **Expected behavior:** Regression tests fail when any protected invariant they claim to cover is broken.
7. **Actual behavior:** `82/82 PASS` despite broken blur reset, broken pointer-cancel abort, blank GPU text, unrolled-back `combatLog`, or unsafe 3D re-activation after context restore.
8. **Impact:** False confidence against regressions in `App.tsx`, `DiagnosticsOverlay.tsx`, and `combatLog` rollback.
9. **Recommended remediation:** Populate non-default values for every rolled-back property (including `combatLog`, `activeLootWindow`, `deathEventSeq`, `worldInteractSeq`) in `saveload_forensics.test.ts`; extract testable controller logic or render `DiagnosticsOverlay` / pointer-abort / context-restore transitions in behavioral tests (plus Playwright smoke verification).
10. **Protected architecture prevents remediation?** **No.**

---

### FA-11.4-08 — Unrelated Dirty Working-Tree Diff in `PHASE_11_3_RELEASE_NOTES.md` Breaks `git diff --check`
1. **Finding ID:** `FA-11.4-08`
2. **Severity:** **LOW**
3. **Affected file and function:** `PHASE_11_3_RELEASE_NOTES.md` (`lines 5–10`)
4. **Exact technical evidence:** `git diff --check` exits with code `2` due to 6 trailing-whitespace lines in `PHASE_11_3_RELEASE_NOTES.md`, which also contain stale text (`Vercel Preview URL: BLOCKED`) unrelated to Phase 11.4.
5. **Reproduction scenario:** Run `git diff --check` in repository root.
6. **Expected behavior:** `git diff --check` exits `0` across the entire repository and only Phase 11.4 files are modified on `feature/phase-11.4-reliability`.
7. **Actual behavior:** `git diff --check` exits `2`.
8. **Impact:** Blocks clean commit hygiene check and risks polluting a Phase 11.4 commit with stale Phase 11.3 notes.
9. **Recommended remediation:** Restore or clean `PHASE_11_3_RELEASE_NOTES.md` (`git checkout -- PHASE_11_3_RELEASE_NOTES.md`) before staging Phase 11.4 commits.
10. **Protected architecture prevents remediation?** **No.**

---

### FA-11.4-09 — Unsafe `any` Casts and Localized-Prose Regex Error Classification in `engine.ts`
1. **Finding ID:** `FA-11.4-09`
2. **Severity:** **LOW**
3. **Affected file and function:** `src/game/engine.ts` — `validateStoredSave()` (`lines 325, 329, 345`) and `captureLoadRollback()` (`lines 447–448`)
4. **Exact technical evidence:** `data` is typed as `any`; `captureLoadRollback()` casts `this as any` and `this.core as any` over untyped string arrays; line 345 classifies `unsupported_version` via `/новее поддерживаемой/.test(v.error ?? '')`.
5. **Reproduction scenario:** Rename a field on `GameEngine` or `CoreGameBridge` — `npx tsc --noEmit` will still exit `0` while `captureLoadRollback()` silently copies `undefined`.
6. **Expected behavior:** Strongly typed `SaveWrapperV3` validation (`unknown` → type guard), `keyof GameEngine` / `keyof CoreGameBridge` compile-time checked keys (or Option B staging), and direct numeric inspection of inner `saveFormatVersion` rather than regex matching Russian prose.
7. **Actual behavior:** Untyped `any` reflection and localized string regex.
8. **Impact:** Reduced compile-time safety and long-term maintainability.
9. **Recommended remediation:** Replace `any` with `unknown` + typed guards, type rollback keys with `satisfies readonly (keyof ...)[]` (or switch to Option B staging), and inspect parsed `saveFormatVersion` directly.
10. **Protected architecture prevents remediation?** **No** (inner `saveFormatVersion` can be checked directly on the parsed `coreSnapshotJson` JSON without modifying `src/core/*`).

---

## 11. Recommended Remediation Order

1. **Clean working-tree scope (`FA-11.4-08`, `LOW`):** Revert unrelated `PHASE_11_3_RELEASE_NOTES.md` diff so `git diff --check` passes (`exit 0`).
2. **Harden outer save-wrapper validation (`FA-11.4-01`, `HIGH`):** Require `typeof data.coreSnapshotJson === 'string'`, validate `u_hero` presence and finite numeric fields in `units`, and validate shapes of `resources`, `stats`, `equipment`, `inventory`, `buildings`, and `tileUpdates` entries before `core.reset()`.
3. **Fix `loadGame()` sticky error state & autosave UX/combat guards (`FA-11.4-03`, `FA-11.4-04`, `MEDIUM`):** Reset `lastLoadFailure` at the start of `loadGame()`; suppress recurring error banners on `mode === 'auto'` (or show once per error episode); guard the 20s periodic autosave (`engine.ts:1919`) and `lifecycleAutosave` with `this.core.canSaveNow(this.isPlayerInActiveCombat()).allowed`; confirm intended `"Загрузить"` slot behavior (`'manual'` vs `'latest'`).
4. **Close rollback / load-state completeness (`FA-11.4-02`, `FA-11.4-09`, `MEDIUM`/`LOW`):** Either switch `tryLoadFromStorageKey()` to a staged `new CoreGameBridge()` + staged world swap (Option B — recommended) or complete and type-check the rollback field list and reset transient timers/modes (`autoSaveTimer`, `hitstopTimer`, `hoverGrid`, `mobileMode`) on successful load.
5. **Fix diagnostics fallback state consistency (`FA-11.4-05`, `FA-11.4-06`, `MEDIUM`/`LOW`):** Update `contextStatusRef` on `r3d.render()` failure, surface `'CONTEXT LOST'` accurately in `webglState`, update the `"Диагностика RC 11.3"` label, and dispose `r3d` once permanently on 2D fallback.
6. **Eliminate surviving test mutants & run Playwright runtime smoke (`FA-11.4-07`, `MEDIUM`):** Add behavioral tests covering `combatLog` rollback, `handlePointerAbort` vs `handlePointerUp`, `DiagnosticsOverlay` rendered DOM output for empty GPU, and `onContextRestored` keeping `use3DRef === false`, followed by a headless Playwright check of `/` and `/?diag=1`.

---

## 12. Final Verdict & Explicit Audit Answers

### Final Verdict: **PARTIAL**

The core engineering direction across Phases `11.4.1`, `11.4.4`, and `11.4.5` is sound, all protected files (`src/core/*`, v14.2 spec/lore, `package.json`, `bun.lock`) and frozen Git refs (`main`, `rc/phase-11.3-recovered-baseline`, `rc-phase-11.3-baseline-1`) are completely intact, and zero `CRITICAL` defects exist. However, one `HIGH` wrapper-validation gap (`FA-11.4-01`), five `MEDIUM` implementation/diagnostics/test-coverage issues (`FA-11.4-02`–`05`, `FA-11.4-07`), and a failing `git diff --check` (`FA-11.4-08`) remain and should be resolved before committing and creating a Preview deployment.

### Explicit Answers to Mandatory Questions

1. **Is Save/Load safe for the tested failure scenarios?**
   - **Yes for all 16 tested JSON, checksum, version, storage-error, import-failure, and mid-apply exception scenarios** — both the complete active campaign state and the stored save entry are preserved. **No for semantically truncated outer wrapper objects** (such as `units: []` or missing `coreSnapshotJson`, `FA-11.4-01`), which were not tested and are currently accepted.
2. **Is rollback complete for all current active state?**
   - **No.** `captureLoadRollback()` captures 18 of 28 `GameEngine` properties (+ `unitPaths` and `camera` values) and 9 of 10 `CoreGameBridge` properties (`FA-11.4-02`). It recovers cleanly today only because `tryLoadFromStorageKey()` does not currently mutate the 9 omitted runtime fields.
3. **Is a formal atomicity guarantee justified?**
   - **No** — the executor was right to mark formal atomicity not guaranteed for the current field-list rollback. However, true staged transactional loading **is** achievable without modifying `src/core/*` via a staging `CoreGameBridge` instance (Option B).
4. **Are diagnostics trustworthy?**
   - **Mostly yes during normal WebGL2/WebGL1 or initial 2D fallback operation** (real FPS, draw calls, triangles, DPR, and honest `"Unknown / Not exposed"` GPU reporting with zero network calls), **but degraded after a runtime WebGL error or context loss** due to `Context: OK` / `WebGL: UNAVAILABLE` state desynchronization (`FA-11.4-05`).
5. **Is runtime cleanup correct?**
   - **Yes for pointer/pinch/drag/keyboard reset, `pointercancel`/`lostpointercapture` click suppression, listener symmetry, and RAF/unmount disposal.** On `webglcontextrestored`, the 2D fallback remains visually opaque and playable, with only a minor undisposed background WebGL context (`FA-11.4-06`).
6. **Are all tests meaningful?**
   - **No.** The Save/Load unit and forensic tests are largely meaningful (`10/11` mutants killed, missing only populated `combatLog` state in `M04`), whereas the `App.tsx` and `DiagnosticsOverlay.tsx` tests rely on static file regexes that allowed `5/6` behavioral UI/runtime mutations (`M11`–`M14`, `M17`) to survive (`FA-11.4-07`).
7. **Is the branch safe to proceed to commit and Preview?**
   - **Not yet.** Remediate `FA-11.4-01`, `FA-11.4-03`, `FA-11.4-04`, `FA-11.4-05`, `FA-11.4-07`, and revert the unrelated `PHASE_11_3_RELEASE_NOTES.md` working-tree diff (`FA-11.4-08`) first; then re-run full validation + Playwright smoke before committing and deploying Preview.
