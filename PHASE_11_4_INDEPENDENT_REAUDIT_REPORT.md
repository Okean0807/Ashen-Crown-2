# ASHEN CROWN — Phase 11.4 Independent Re-Audit Report

- **Repository:** `Okean0807/Ashen-Crown-2`
- **Audited Branch:** `feature/phase-11.4-reliability` (uncommitted working tree on frozen base `a251cfae6a8f4553460b6ab0cfe61736112a62a6`)
- **Audit Role:** Independent Forensic Auditor (STRICT READ-ONLY)
- **Audit Date:** 2026-11-28
- **Reference Documents Inspected:** `PHASE_11_4_INDEPENDENT_FORENSIC_AUDIT.md`, `PHASE_11_4_REMEDIATION_REPORT.md`, `PHASE_11_4_REMEDIATION_TEST_REPORT.md`

---

## 1. Executive Verdict: **PARTIAL**

### Summary Rationale
The Phase 11.4 remediation substantially improved architectural reliability across Save/Load, Runtime Diagnostics, Runtime Stability, Type Safety, and Mutation Test Quality:
- **Zero `CRITICAL` or `HIGH` findings remain.**
- **7 of 9 prior audit findings (`FA-11.4-02`, `03`, `05`, `06`, `07`, `08`, `09`) are `VERIFIED FIXED`**, including a genuine **staged transactional loader** (`new CoreGameBridge()` + detached world/camera/fog construction + atomic reference-swap commit), an authoritative renderer diagnostics state machine, idempotent WebGL context disposal without background context re-allocation, zero added `any` in `src/`, clean `git diff --check` (`exit 0`), and **18/21 single-layer mutants killed (`21/21` verified once redundant defense-in-depth pairs `M02`, `M03`, `M08` are disabled together)**.
- **Protected scope is 100% intact:** `src/core/*` (15 files), `public/assets/aistudio/*` (`v14.2` & canonical lore, 5 files), `package.json`, `bun.lock`, `main` (`9032979`), `rc/phase-11.3-recovered-baseline` (`a251cfa`), and annotated tag `rc-phase-11.3-baseline-1` (`00542c0` → `a251cfa`) are byte-for-byte unchanged.

However, independent adversarial probing uncovered **one `MEDIUM` inner-entity validation gap (`RA-11.4-01`)** and **three `LOW` edge-case/pre-existing findings (`RA-11.4-02`, `RA-11.4-03`, `RA-11.4-04`)** that prevent an unconditional `PASS`:
1. **`FA-11.4-01` is `PARTIALLY VERIFIED` (`RA-11.4-01`, `MEDIUM`):** While outer wrapper presence/types, `coreSnapshotJson`, `u_hero` presence, duplicate IDs, resources, stats, equipment, inventory, camera, controlGroups, and tileUpdates are now validated, `isValidBuilding()` (`src/game/saveValidation.ts:158-173`) omits `Array.isArray(v.queue)` and `typeof v.constructed === 'boolean'`. An adversarial probe confirmed that a building entry missing `queue` **passes `validateStoredSavePayload()` (`ok: true`) and `loadGame()` (`return true`), then crashes the main game loop on the very first `engine.update(dt)` tick with `TypeError: Cannot read properties of undefined (reading 'length')` at `src/game/engine.ts:1980`**. Additionally, `isValidBuilding` / `isValidUnit` do not restrict `type` to valid `BuildingType` / `UnitType` values, `u_hero` is not required to have `faction === 'human'`, and `isValidUnit` omits numeric runtime fields (`vx`, `vy`, `animTime`) that produce `NaN` 3D rig transforms in `IsoWorldRenderer3D.syncUnits()` (`src/game/isoRenderer3D.ts:1082, 1103`).
2. **`FA-11.4-04` is `PARTIALLY VERIFIED` (`RA-11.4-03`, `LOW`):** When a manual save exists, Pause `"Загрузить сохранение"` (`loadGame('manual')`, `src/App.tsx:1012`) now properly loads the manual save instead of a newer `lifecycleAutosave`. However, because `loadGame('manual')` sets `candidates = [MANUAL_SAVE_KEY, AUTO_SAVE_KEY]` (`src/game/engine.ts:502-504`) and `PauseModal` enables the button via `hasSavedGame = hasManualSave() || hasAutoSave()` (`src/game/engine.ts:139-140`, `src/components/Overlays.tsx:752`), clicking `"Загрузить сохранение"` when no valid manual save exists still loads the lifecycle autosave (displaying `'Загружено резервное сохранение'`).
3. **Browser Playwright smoke on the remediated build and physical Android device validation remain `NOT TESTED`.**

---

## 2. Individual Status for `FA-11.4-01` Through `FA-11.4-09`

| Original Finding | Re-Audit Status | Independent Verification Summary |
|---|---|---|
| **FA-11.4-01** — Outer save-wrapper validation | **PARTIALLY VERIFIED** | Versioned saves missing `coreSnapshotJson`, `units: []`, missing `u_hero`, duplicate unit/building IDs, and malformed `resources`/`stats`/`equipment`/`inventory`/`tileUpdates`/`camera`/`controlGroups` are rejected (`src/game/saveValidation.ts:243-392`), and historical pre-v14.2 unversioned saves remain accepted (`lines 268-287`). However, inner `Building` (`queue`, `constructed`, valid `BuildingType`) and `Unit` (`faction === 'human'` on `u_hero`, valid `UnitType`, finite `vx/vy/animTime`) invariants are incomplete (`RA-11.4-01`, `MEDIUM`). |
| **FA-11.4-02** — Transactional save/load architecture | **VERIFIED FIXED** | `captureLoadRollback()` was replaced with true staged loading (`src/game/engine.ts:369-478`): `createStagingCoreBridge()` instantiates a detached `new CoreGameBridge()`, imports `coreSnapshotJson`, generates detached world tiles, clones/clamps `stagedCamera` via `clampCamera(cam)` (`lines 1792-1805`), syncs Avatar/selection/fog via side-effect-free `computeFogOfWarForState()` (`lines 2815-2841`), and commits via exception-free reference assignments while resetting `hoverGrid`, `hitstopTimer`, `autoSaveTimer`, and `mobileMode`. *(Note pre-existing 3D static-prop cache limitation in `RA-11.4-02`, `LOW`.)* |
| **FA-11.4-03** — Sticky `lastLoadFailure` classification | **VERIFIED FIXED** | `loadGame()` (`src/game/engine.ts:485-555`) clears `this.lastLoadFailure = null` at `line 487` and isolates per-attempt storage errors in local `let sawStorageError = false` (`lines 514-536`). |
| **FA-11.4-04** — Autosave semantics & combat guards | **PARTIALLY VERIFIED** | Combat saves (`§341.6`) are blocked across `saveGame('auto')` (`engine.ts:231-238`), `lifecycleAutosave()` (`lines 324-332`), and the 20s periodic timer (`lines 1933-1940`). Background autosave failures no longer call `showBanner()` (`lines 300-306`), logging once per error class via `lastAutoSaveNotifiedError`, while manual failures show banners. Pause `"Загрузить"` calls `loadGame('manual')` (`App.tsx:1012`), preserving manual saves over newer autosaves when a manual save exists — though `loadGame('manual')` still falls back to `AUTO_SAVE_KEY` (with banner `'Загружено резервное сохранение'`) when no valid manual save exists (`RA-11.4-03`, `LOW`). |
| **FA-11.4-05** — Diagnostics state synchronization | **VERIFIED FIXED** | `RendererRuntimeStatus` and `buildRuntimeDiagnosticsSnapshot()` (`src/game/runtimeDiagnostics.ts:25-200`) enforce single-source consistency across all 6 states: WebGL active (`OK`), init failed (`FAILED` / `UNAVAILABLE`), runtime render error (`FALLBACK_2D` / `RENDER ERROR` / `RENDER_ERROR`, never `Context: OK`), context lost (`CONTEXT LOST` / `CONTEXT_LOST` even when `info3D === null`), context restored (`RESTORED_STAY_2D` with `allow3D: false`), and missing GPU (`'Unknown / Not exposed'`). Header updated to `"Диагностика 11.4"` (`src/components/DiagnosticsOverlay.tsx:50`). |
| **FA-11.4-06** — WebGL context resource retention | **VERIFIED FIXED** | `IsoWorldRenderer3D.onContextLostHandler` (`src/game/isoRenderer3D.ts:235-240`) no longer calls `ev.preventDefault()`; `dispose()` (`lines 1395-1418`) is idempotent (`if (this.disposed) return;`) and removes both context listeners; `App.tsx` disposes and nulls `renderer3DRef.current` in `onContextLost` (`lines 156-159`), `onContextRestored` (`lines 167-170`), and the `r3d.render()` catch block (`lines 286-289`). *(Minor constructor ordering edge case noted as `RA-11.4-04`, `LOW`.)* |
| **FA-11.4-07** — Test quality & mutation resistance | **VERIFIED FIXED** | All 92 tests pass (`exit 0`). Independent 24-run mutation reproduction confirmed **18/21 single-line mutants killed** (including `M09`, which was killed `1/35`, and all 6 previously surviving audit mutants) and empirically verified that the 3 single-line survivors (`M02`, `M03`, `M08`) are genuine two-layer defense-in-depth equivalents (`1/35` killed each when both layers are disabled together). |
| **FA-11.4-08** — Diff whitespace hygiene | **VERIFIED FIXED** | Trailing whitespace on uncommitted lines 5–10 of `PHASE_11_3_RELEASE_NOTES.md` was stripped without altering text; both `git diff --check` and `git diff --check -- src tests` exit `0`. *(Note: uncommitted Phase 11.3 lines in `PHASE_11_3_RELEASE_NOTES.md` remain in the working tree and should stay unstaged when committing Phase 11.4.)* |
| **FA-11.4-09** — Type quality & structured error codes | **VERIFIED FIXED** | Zero `any` in `saveValidation.ts`, `runtimeDiagnostics.ts`, `interactionReset.ts`, and `DiagnosticsOverlay.tsx`, and zero added `any` in `git diff -- src/`. `CoreGameBridge.validateCoreSnapshotJson()` (`src/game/coreBridge.ts:1018-1057`) uses `SAVE_FORMAT_VERSION` and `computeSnapshotChecksum` to return typed `'ok' \| 'invalid_json' \| 'unsupported_version' \| 'invalid_snapshot'` without localized Russian regexes. |

---

## 3. Detailed Technical Evidence by Audit Area

### 3.1 Save Validation (`FA-11.4-01` — `src/game/saveValidation.ts`)
- **Verified protections:**
  - `saveFormatVersion` checked as positive integer `<= 3` (`lines 244-264`).
  - Versioned saves (`version !== undefined`) require non-empty `coreSnapshotJson` (`lines 269-278`); historical pre-v14.2 unversioned saves (`version === undefined`) may omit `coreSnapshotJson` (`lines 278-287`), matching historical commit `1516d58`.
  - `validateCoreSnapshot` invoked before outer entity construction (`lines 289-301`), mapping `unsupported_version` vs `invalid_snapshot`.
  - `isValidResources` (`lines 106-113`), `isValidStats` (`lines 115-130`), `isValidEquipment` (`lines 132-141`), `inventory.every(isValidItemDef)` (`lines 312-314`), non-empty `units` with unique IDs and `id === 'u_hero' && type === 'hero'` (`lines 316-339`), `buildings` with unique IDs (`lines 341-357`), `tileUpdates` bounds/fog/walkable (`lines 175-192, 359-370`), `camera` (`lines 194-202, 372-374`), `controlGroups` (`lines 204-216, 376-378`), `activeFormation` (`lines 380-385`), and `idCounter` (`lines 387-392`).
- **Adversarial payloads that STILL pass validation (`RA-11.4-01`, `MEDIUM`):**
  1. `delete payload.buildings[0].queue` → `validateStoredSavePayload()` returns `ok: true`, `loadGame('manual')` returns `true`, and `engine.update(0.05)` **throws uncaught `TypeError: Cannot read properties of undefined (reading 'length')`** at `src/game/engine.ts:1980` (`if (b.queue.length > 0 ...)`).
  2. `payload.buildings[0].type = "spaceship"` or `payload.units.push({ ..., type: "dragon" })` → passes `isNonEmptyString(v.type)` (`saveValidation.ts:149, 164`).
  3. `u_hero` with `faction: "orc"` → passes `isValidUnit` (`VALID_FACTIONS.has('orc')`) and `saveValidation.ts:329` (`unit.id === 'u_hero' && unit.type === 'hero'`, missing `unit.faction === 'human'`).
  4. `u_hero` missing `vx`, `vy`, `speed`, `animTime`, `order` → passes `isValidUnit` (`lines 143-156`); in 3D mode `IsoWorldRenderer3D.syncUnits` (`src/game/isoRenderer3D.ts:1082, 1103`) computes `u.vx * u.vx + u.vy * u.vy` (`NaN`) and `u.animTime * 11` (`NaN`), producing `NaN` mesh coordinates (`rig.bodyGroup.position.y = Math.sin(NaN) * 0.015`).
  5. `payload.equipment.weapon = { id: 'it_1', name: 'Plate', slot: 'armor', ... }` → passes `isValidEquipment` (`lines 132-141`) without checking `val.slot === slot`.

### 3.2 Transactional Loading & Reference Hygiene (`FA-11.4-02` — `src/game/engine.ts`, `src/game/coreBridge.ts`, `src/App.tsx`, `src/game/isoRenderer3D.ts`)
- **Candidate isolation:** `tryLoadFromStorageKey()` (`src/game/engine.ts:346-483`) performs:
  1. Pure validation (`lines 357-364`).
  2. Detached staging (`lines 370-449`): `stagedCore = this.createStagingCoreBridge()` (`new CoreGameBridge()` with `rendererMode` copied, `lines 335-339`), `stagedCore.importCoreSnapshotJson()`, `fresh = this.generateLoadWorld()`, `stagedTiles = fresh.tiles`, shallow-cloned `stagedResources`/`stagedStats`/`stagedEquipment`, filtered `stagedInventory`, `stagedCamera` clamped via `this.clampCamera(stagedCamera)`, `stagedCore.syncAvatarToSceneUnit(stagedHero)`, `stagedCore.syncSelection(...)`, and `this.computeFogOfWarForState(...)` (which mutates only `stagedCore`, `stagedTiles`, and `stagedStats`, never calling `this.showBanner()`).
  3. Exception-free commit (`lines 453-478`): pure property assignments replacing `this.core`, `this.tiles`, `this.resources`, `this.stats`, `this.equipment`, `this.inventory`, `this.units`, `this.buildings`, `this.idCounter`, `this.camera`, clearing `projectiles`/`particles`/`floatingTexts`/`unitPaths`, and resetting `dismissedChestObjectId`, `lastCombatTime`, `selectedUnitIds`, `selectedBuildingId`, `buildMode`, `hoverGrid`, `hitstopTimer`, `autoSaveTimer`, `mobileMode`, `screen`, and `lastLoadFailure`.
- **UI & Gameplay reference check:** `src/App.tsx` reads `engine.core`, `engine.tiles`, `engine.units`, `engine.buildings`, `engine.camera`, and `engine.selectedUnitIds` dynamically on each frame/handler (`App.tsx:128, 258-273, 327-350, 477, 502, 1078-1085`); no React state or ref caches an old `CoreGameBridge` instance across a load.
- **Temporary object leak check:** `new CoreGameBridge()` and `generateScenarioWorld()` register zero DOM listeners, timers, or GPU handles; discarded staging instances are eligible for immediate GC.
- **Pre-existing 3D renderer static-prop cache (`RA-11.4-02`, `LOW`):** In `IsoWorldRenderer3D.render()` (`src/game/isoRenderer3D.ts:1296-1300`), `worldKey` is `` `${state.tiles.length}_${firstTile?.terrain ?? 'none'}_${state.buildings[0]?.id ?? '0'}` ``, which is constant (`"42_water_b_townhall"`) for all worlds produced by deterministic `generateScenarioWorld()` (`src/game/mapGen.ts:128-162, 418`). Because `syncProps()` (`isoRenderer3D.ts:962-972`) removes depleted resource props from `this.propRigs` and never re-creates them unless `buildWorldStaticGeometry()` runs, loading an earlier save after harvesting trees/mines leaves those restored props invisible in the 3D renderer (2D renderer draws them directly from `state.tiles`). Similarly, `unitRigs` and `buildingRigs` (`lines 1009, 1065`) cache 3D rigs solely by `id` without verifying `type`/`faction` if `idCounter` rewinds to an earlier save.

### 3.3 Autosave & Manual Load Semantics (`FA-11.4-04` — `src/game/engine.ts`, `src/App.tsx`, `src/components/Overlays.tsx`)
- **Combat blocking:** Verified across all three runtime entry points:
  1. `saveGame(mode)` (`engine.ts:231-238`): blocks when `!check.allowed || (mode === 'auto' && inCombat)`.
  2. `lifecycleAutosave()` (`engine.ts:324-332`): wired from `visibilitychange` (`hidden`) and `pagehide` via `attachWindowLifecycleHandlers` (`App.tsx:553-567`, `interactionReset.ts:66-75`); checks `screen === 'PLAYING'`, `!inCombat && canSaveNow(inCombat).allowed`, and 5s throttle.
  3. Periodic 20s timer in `update()` (`engine.ts:1933-1940`): checks `!inCombat && canSaveNow(inCombat).allowed`.
- **Non-spamming error handling:** In `saveGame()` `catch` (`engine.ts:300-306`), `mode === 'manual'` shows a 5.5s error banner, whereas `mode === 'auto'` suppresses `showBanner` and logs `console.warn` once per distinct `SaveFailureReason` (`lastAutoSaveNotifiedError`), resetting on next successful autosave (`line 275`).
- **Manual vs. auto load (`RA-11.4-03`, `LOW`):** Pause `"Загрузить сохранение"` calls `loadGame('manual')` (`App.tsx:1012`). When a valid manual save exists, `MANUAL_SAVE_KEY` (`candidates[0]`) is always loaded even if `AUTO_SAVE_KEY` has a newer `savedAtIso`. If no manual save exists (or `MANUAL_SAVE_KEY` is corrupt) while `AUTO_SAVE_KEY` exists, `PauseModal` enables the button (`hasSavedGame = hasManualSave() || hasAutoSave()`) and `loadGame('manual')` falls back to `candidates[1]` (`AUTO_SAVE_KEY`), showing banner `'Загружено резервное сохранение'` (`engine.ts:503, 527`).

### 3.4 Diagnostics & WebGL Resource Lifecycle (`FA-11.4-05`, `FA-11.4-06`)
- Verified in `src/game/runtimeDiagnostics.ts` (`lines 105-200`), `src/components/DiagnosticsOverlay.tsx` (`lines 36-110`), `src/App.tsx` (`lines 150-195, 278-296, 375-391`), and `src/game/isoRenderer3D.ts` (`lines 235-246, 1395-1418`).
- After `onContextLost` or `r3d.render()` exception, `renderer3DRef.current.dispose()` immediately removes event listeners, disposes geometries/materials/textures/render targets/`WebGLRenderer`, clears `mountEl.innerHTML`, and nulls `renderer3DRef.current`; subsequent unmount cleanup (`App.tsx:189-192`) is a safe no-op.
- Minor theoretical edge case (`RA-11.4-04`, `LOW`): `renderer3DRef.current = r3d` (`App.tsx:174`) runs after `new IsoWorldRenderer3D(...)` completes, so a hypothetical synchronous `webglcontextlost` inside the constructor would find `renderer3DRef.current === null` and be overwritten by `markRendererInitialized` at `line 177` (real browsers dispatch `webglcontextlost` asynchronously).

---

## 4. New Findings Identified in Re-Audit

### RA-11.4-01 (`MEDIUM` — NEW FINDING / Residual `FA-11.4-01`)
- **Location:** `src/game/saveValidation.ts` — `isValidUnit()` (`lines 143–156`), `isValidBuilding()` (`lines 158–173`), `isValidEquipment()` (`lines 132–141`), `validateStoredSavePayload()` (`line 329`); `src/game/engine.ts` — `updateBuildings()` (`line 1980`).
- **Evidence & Reproduction:** Isolated probe mutated a valid `v3` save with `delete payload.buildings[0].queue`. `validateStoredSavePayload()` returned `{ ok: true }`, `loadGame('manual')` returned `true`, and the next `engine.update(0.05)` threw `TypeError: Cannot read properties of undefined (reading 'length')` at `engine.ts:1980`. Probes also confirmed `u_hero` with `faction: 'orc'`, unknown `unit.type` / `building.type`, missing `unit.vx/vy/speed/animTime/order`, and mismatched `equipment[slot].slot` pass validation.
- **Impact:** Crafted, truncated, or partially corrupted inner `Building`/`Unit` objects inside a structurally valid outer wrapper can load and crash the simulation/render loop on the next frame.
- **Recommended Fix:** Validate `v.type` against known `UnitType` / `BuildingType` sets, require `unit.faction === 'human'` for `u_hero`, require `Array.isArray(v.queue)` (with valid `TrainingItem` entries), `typeof v.constructed === 'boolean'`, finite `buildProgress`/`buildTime > 0` on `Building`, finite `vx/vy/speed/range/baseAtk/baseArmor/atkCooldown/atkTimer/animTime` on `Unit`, and matching `slot` on `equipment`.

### RA-11.4-02 (`LOW` — NEW FINDING / Pre-existing 3D Renderer Integration)
- **Location:** `src/game/isoRenderer3D.ts` — `syncProps()` (`lines 962–972`), `syncBuildings()` (`line 1009`), `syncUnits()` (`line 1065`), `render()` (`lines 1295–1300`).
- **Evidence:** `worldKey` (`"42_water_b_townhall"`) does not change when `loadGame()` or `initNewWorld()` replaces `engine.tiles`, so depleted 3D resource props removed from `this.propRigs` are not rebuilt when loading an earlier save, and `unitRigs`/`buildingRigs` key only by `id` without checking `type`/`faction`.
- **Recommended Fix:** Include a monotonic world generation / load counter (or `tiles` object revision) in `worldKey` and clear `buildingRigs`/`unitRigs` (or key rigs by `${id}_${type}_${faction}`) on world reload.

### RA-11.4-03 (`LOW` — Residual `FA-11.4-04` UX Nuance)
- **Location:** `src/game/engine.ts` (`lines 139–140, 502–504, 527`), `src/components/Overlays.tsx` (`line 752`).
- **Evidence:** `loadGame('manual')` falls back to `AUTO_SAVE_KEY` (with banner `'Загружено резервное сохранение'`) when `MANUAL_SAVE_KEY` is absent or invalid, and `PauseModal` enables `"Загрузить сохранение"` whenever either manual or auto save exists.
- **Recommended Fix:** Either gate Pause `"Загрузить сохранение"` on `hasManualSave` / expose separate `"Загрузить ручное"` and `"Загрузить автосохранение"` buttons, or document the backup-fallback banner as intended design.

### RA-11.4-04 (`LOW` — Minor Constructor Ordering Detail)
- **Location:** `src/App.tsx` (`lines 150–177`).
- **Evidence:** `renderer3DRef.current = r3d` is assigned after `new IsoWorldRenderer3D(...)`; capturing a local `let instance: IsoWorldRenderer3D | null = null` or checking `r3d.getDiagnosticInfo().webglState === 'CONTEXT LOST'` before `markRendererInitialized` would harden against synchronous synthetic context loss.

---

## 5. Tests Independently Executed

1. **Full Automated Test Suite (real repository, read-only):**
   - Command: `npm test` (`tsx --test tests/*.test.ts`)
   - Result: **Exit `0` — `92 / 92 PASS`** (`0` failed, `0` skipped).
2. **TypeScript Compiler Verification:**
   - Command: `npx tsc --noEmit`
   - Result: **Exit `0`** (`0` errors).
3. **Production Bundle Build:**
   - Command: `npm run build`
   - Result: **Exit `0`** (`dist/index.html` `1.41 kB`, `dist/assets/index-WJs7d0gD.css` `45.12 kB`, `dist/assets/index-BFI7EM8V.js` `1,443.27 kB` / `387.61 kB` gzip; built in `2.30s`).
4. **Git Whitespace & Diff Hygiene:**
   - `git diff --check`: **Exit `0`**
   - `git diff --check -- src tests`: **Exit `0`**
5. **Independent Adversarial Save-Payload Probes (isolated scratch copy outside repo, cleaned up):**
   - Executed 7 malformed inner-entity probes + 2 `NaN` propagation probes (uncovered `RA-11.4-01`).
6. **Independent 24-Run Mutation Reproduction (isolated scratch copy outside repo, cleaned up):**
   - Reproduced all 21 mutants (`M01`–`M21`) from `PHASE_11_4_REMEDIATION_TEST_REPORT.md` plus 3 multi-layer verification mutants (`M02_both_layers_disabled`, `M03_both_layers_disabled`, `M08_both_layers_disabled`):
     - **Single-layer mutants killed:** **`18 / 21`** (`M01`, `M04`, `M05`, `M06` [`7/35` fail], `M07`, `M09` [`1/35` fail], `M10` [`2/35` fail], `M11` [`4/35` fail], `M12`–`M15` [`1/35` fail], `M16`–`M17` [`2/35` fail], `M18`–`M19` [`1/35` fail], `M20` [`2/35` fail], `M21` [`1/35` fail]).
     - **Verification of `M02`, `M03`, `M08` explanations:** **CONFIRMED TRUE.** Each survives single-line removal (`0/35`) solely because an independent second guard in the same execution path enforces the exact same invariant (`!hasAvatar` + `!stagedHero` for `M02`/`M03`; local `sawStorageError` for `M08`). When both layers are disabled together (`M02_both_layers_disabled`, `M03_both_layers_disabled`, `M08_both_layers_disabled`), **all 3 are killed (`1/35` fail each)**.

---

## 6. Tests Not Executed and Reasons

| Test Category | Status | Reason |
|---|---|---|
| Headless Browser (Playwright) Runtime Verification on Remediated Build | **NOT TESTED** | Not executed during remediation; full DOM/WebGL/Canvas browser smoke should be run after closing `RA-11.4-01` and before RC/Preview freeze. |
| Physical Android Device Validation (WebGL2, touch/pinch/orientation/tab-hide/context-loss) | **NOT TESTED** | No physical Android hardware is connected to this cloud VM; requires owner validation on physical device. |

---

## 7. Git Integrity Verification

| Item | Verified Value | Status |
|---|---|---|
| Current branch | `feature/phase-11.4-reliability` | PASS |
| `HEAD` | `a251cfae6a8f4553460b6ab0cfe61736112a62a6` (uncommitted working tree; no unauthorized commits) | PASS |
| `main` & `origin/main` | `9032979656e4336937ac2aa5a671b98de88253d8` | PASS (unchanged) |
| `rc/phase-11.3-recovered-baseline` | `a251cfae6a8f4553460b6ab0cfe61736112a62a6` | PASS (unchanged) |
| Annotated tag `rc-phase-11.3-baseline-1` | `00542c02e1bed48a67e8c6980165a76b38b9b1c3` → `a251cfae6a8f4553460b6ab0cfe61736112a62a6` | PASS (unchanged) |
| `package.json` SHA-256 | `5ff872a191674ee0f3d2187ce993f481b0a122c4d7a9a1d9e24bdd6093379ad1` | PASS (unchanged) |
| `bun.lock` SHA-256 | `66d07b5b2f862019f790f6830886ae08cc0855ce6bcd05859c73966483bad261` | PASS (unchanged) |
| `src/core/*.ts` (15 files) | `git diff --quiet a251cfa -- src/core` → `exit 0` (`0` diffs) | PASS (unchanged) |
| `public/assets/aistudio/*.md` (`v14.2` & lore, 5 files) | `git diff --quiet a251cfa -- public` → `exit 0` (`0` diffs) | PASS (unchanged) |
| Read-only audit compliance | Only `PHASE_11_4_INDEPENDENT_REAUDIT_REPORT.md` created; zero source/test/report edits | PASS |

---

## 8. Physical Android Validation Status

- **Status:** **NOT TESTED**
- Physical Android runtime, touch/pinch recovery, mobile browser tab backgrounding (`visibilitychange` / `pagehide`), GPU `UNMASKED_RENDERER_WEBGL` exposure, and real mobile GPU context-loss behavior have **not** been tested on a physical Android device and must remain marked **NOT TESTED** until executed by the owner on real hardware.
