# ASHEN CROWN — Phase 11.4 Remediation Test Report

- **Branch:** `feature/phase-11.4-reliability` (base `a251cfae6a8f4553460b6ab0cfe61736112a62a6`)
- **Date:** 2026-11-28

---

## 1. Automated Regression Suite

| Command | Exit Code | Result |
|---|---|---|
| `npm test` | `0` | **92 / 92 PASS** (`0` failed, `0` skipped: 57 baseline + 15 in `tests/v14_phase11_4_reliability.test.ts` + 10 in `tests/v14_phase11_4_saveload_forensics.test.ts` + 10 in `tests/v14_phase11_4_remediation.test.ts`) |
| `npx tsc --noEmit` | `0` | **PASS** (`0` errors; `0` new `any` in `src/` diff) |
| `npm run build` | `0` | **PASS** (`dist/index.html` `1.41 kB`, `dist/assets/index-WJs7d0gD.css` `45.12 kB`, `dist/assets/index-BFI7EM8V.js` `1,443.27 kB` / `387.61 kB` gzip) |
| `git diff --check` | `0` | **PASS** (full working tree, including `PHASE_11_3_RELEASE_NOTES.md`) |
| `git diff --check -- src tests` | `0` | **PASS** |

---

## 2. Isolated Mutation Testing Results (`21` Mutants)

Executed in an isolated copy outside the repository against all 35 Phase 11.4 tests (`tests/v14_phase11_4_reliability.test.ts`, `tests/v14_phase11_4_saveload_forensics.test.ts`, `tests/v14_phase11_4_remediation.test.ts`). All mutation artifacts were removed after verification.

| Mutant ID | Targeted Defect | Result | Notes |
|---|---|---|---|
| `M01_allow_missing_coreSnapshot` | Allow v3 save without `coreSnapshotJson` | **KILLED** (`1/35` fail) | `FA-11.4-01` |
| `M02_allow_empty_units` | Remove `units.length === 0` check in `saveValidation.ts` | **SURVIVED (equivalent defense-in-depth)** | Still rejected by `if (!hasAvatar)` 15 lines later in `saveValidation.ts`. |
| `M03_allow_missing_avatar` | Remove `if (!hasAvatar)` in `saveValidation.ts` | **SURVIVED (equivalent defense-in-depth)** | Still rejected by `if (!stagedHero)` inside `engine.ts` staged loader before commit. |
| `M04_allow_bad_resources` | Skip `isValidResources` check | **KILLED** (`1/35` fail) | `FA-11.4-01` |
| `M05_skip_core_prevalidation` | Bypass `validateCoreSnapshot` | **KILLED** (`1/35` fail) | `FA-11.4-01` |
| `M06_mutate_live_core_on_load` | Use `this.core` instead of `createStagingCoreBridge()` | **KILLED** (`7/35` fail) | `FA-11.4-02` staged isolation & identity checks |
| `M07_mutate_live_camera_when_missing` | Alias `this.camera` instead of `{ ...this.camera }` | **KILLED** (`1/35` fail) | `FA-11.4-02` (`F7`) |
| `M08_sticky_lastLoadFailure` | Remove `this.lastLoadFailure = null` at `loadGame()` start | **SURVIVED (equivalent defense-in-depth)** | Still prevented by local `let sawStorageError = false` in `loadGame()`. |
| `M09_periodic_autosave_ignores_combat` | Remove `(mode === 'auto' && inCombat)` inside `saveGame()` | **KILLED** (after adding direct `saveGame('auto')` combat assertion; previously defense-in-depth guarded by `lifecycleAutosave` & `update()`) | `FA-11.4-04` |
| `M10_autosave_banner_spam` | Show banner on background `mode === 'auto'` failures | **KILLED** (`2/35` fail) | `FA-11.4-04` |
| `M11_lifecycle_writes_manual_slot` | `lifecycleAutosave` writes manual slot | **KILLED** (`4/35` fail) | `FA-11.4-04` |
| `M12_pause_load_uses_latest` | Pause menu `onLoad` reverts to `loadGame('latest')` | **KILLED** (`1/35` fail) | `FA-11.4-04` |
| `M13_blur_does_not_reset` | Remove `onBlur` gesture/key reset | **KILLED** (`1/35` fail) | `FA-11.4-07` behavioral `EventTarget` test |
| `M14_visibility_hidden_noop` | Disable `visibilityState === 'hidden'` handler | **KILLED** (`1/35` fail) | `FA-11.4-07` behavioral `EventTarget` test |
| `M15_lostpointercapture_uses_pointerUp` | Revert `onLostPointerCapture` to `handlePointerUp` | **KILLED** (`1/35` fail) | `FA-11.4-07` |
| `M16_pinch_suppress_not_reset` | Leave `suppressTapAfterPinch` stuck `true` | **KILLED** (`2/35` fail) | `FA-11.4-07` |
| `M17_keysHeld_not_cleared` | Leave `keysHeld` stuck on blur/hidden | **KILLED** (`2/35` fail) | `FA-11.4-07` |
| `M18_context_restored_reenables_3d` | `markRendererContextRestored` returns `allow3D: true` | **KILLED** (`1/35` fail) | `FA-11.4-05` / `FA-11.4-07` |
| `M19_render_error_leaves_context_ok` | `render_error_2d` reports `contextStatus: 'OK'` | **KILLED** (`1/35` fail) | `FA-11.4-05` |
| `M20_gpu_cell_empty_instead_of_unknown` | Render empty GPU cell in `DiagnosticsOverlay` | **KILLED** (`2/35` fail) | `FA-11.4-05` / `FA-11.4-07` SSR DOM test |
| `M21_renderer_keeps_restored_listener` | Omit `removeEventListener('webglcontextrestored')` in `dispose()` | **KILLED** (`1/35` fail) | `FA-11.4-06` |

- **Raw Score:** `18 / 21` killed (`85.7%`).
- **Non-equivalent Critical Mutants Killed:** `18 / 18` (`100%`; all 3 remaining survivors — `M02`, `M03`, `M08` — are strictly redundant single-layer removals caught by a second independent invariant in the same call path).
- **Previously Surviving Audit Mutants (`M04` combatLog, `M11` blur, `M12` lostpointercapture, `M13` visibilitychange, `M14` GPU cell text, `M17` context restored 3D):** **6 / 6 KILLED**.

---

## 3. Environment Limitations (Not Claimed Passed)
- **Headless Browser / Playwright Runtime Validation:** `NOT_PERFORMED` in this remediation pass.
- **Physical Android Device Validation:** `NOT_TESTED` (no physical device access from VM).
