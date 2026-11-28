# ASHEN CROWN — Phase 11.4 Final Independent Verification Report

- **Repository:** `Okean0807/Ashen-Crown-2`
- **Audited Branch:** `feature/phase-11.4-reliability` (uncommitted working tree on frozen base `a251cfae6a8f4553460b6ab0cfe61736112a62a6`)
- **Audit Role:** Independent Forensic Auditor (STRICT READ-ONLY)
- **Audit Date:** 2026-11-28
- **Reference Documents Inspected:**
  - `PHASE_11_4_SECOND_INDEPENDENT_REAUDIT_REPORT.md`
  - `PHASE_11_4_FINAL_PATCH_REPORT.md`
  - `PHASE_11_4_FINAL_PATCH_TEST_REPORT.md`

---

## 1. Executive Verdict: **PASS**

**Final Status:** **`READY FOR PHASE 11.4 ACCEPTANCE`**

All code-level findings across all three independent audit passes (`FA-11.4-01` through `FA-11.4-09`, `RA-11.4-01`, `RA-11.4-03`, and `RA2-11.4-01`) are **VERIFIED FIXED**. Zero `CRITICAL`, `HIGH`, `MEDIUM`, or new code defects remain. All `101 / 101` automated regression tests, TypeScript checks, production Vite build, `git diff --check`, 22 independent waypoint & non-regression probes, and an isolated waypoint-validator mutation test passed. Note that Playwright browser validation on the remediated Phase 11.4 build and physical Android device validation have **not** been executed and remain explicitly marked **`NOT TESTED`** (Phase 11.4 acceptance is code/unit/build complete, not yet release-ready without browser smoke and physical device validation).

---

## 2. Verdict for `RA2-11.4-01`

- **Finding:** `RA2-11.4-01` (`LOW` — malformed optional `unit.waypoints` entries passed save validation and crashed `engine.update()` upon patrol arrival).
- **Verdict:** **`VERIFIED FIXED`**
- **Schema & Consumer Match:**
  - Type definition (`src/game/types.ts:116`): `waypoints?: Array<{ x: number; y: number }>;`
  - Simulation consumer (`src/game/engine.ts:1566–1583, 1695, 2176–2194`): checks `if (u.waypoints && u.waypoints.length > 0)` before shifting/rotating waypoints and accessing `next.x` / `next.y`; safely transitions to `order = 'idle'` when `waypoints` is `undefined` or `[]`.
  - Tactical overlay consumer (`src/game/renderer.ts:1241–1252`): iterates `u.waypoints` when `length > 0` and reads `pt.x` / `pt.y`.
  - Validator (`src/game/saveValidation.ts:219–222, 260–261`): `isValidWaypoint(v)` enforces `isPlainObject(v) && isFiniteNumber(v.x) && isFiniteNumber(v.y)` (rejecting `null`, `undefined`, arrays, primitives, missing coordinates, strings, `NaN`, and `±Infinity`), and `isValidUnit(v)` enforces `v.waypoints === undefined || (Array.isArray(v.waypoints) && v.waypoints.every(isValidWaypoint))`, imposing zero stricter assumptions than the runtime requires.

---

## 3. Independent Waypoint Adversarial & Behavioral Test Results

Executed in an isolated temporary scratch copy outside the repository (removed after verification):

| Probe ID | Input Case | Expected | Actual Result | Active State Preserved? |
|---|---|---|---|---|
| `WP01` | `waypoints: [null]` on patrol unit (**exact `RA2-11.4-01` crash probe**) | Reject (`invalid_snapshot`) | Rejected (`loadGame === false`) | Yes (`===` & deep fingerprint) |
| `WP02` | `waypoints: [undefined]` serialized via JSON (`[null]`) | Reject (`invalid_snapshot`) | Rejected (`loadGame === false`) | Yes (`===` & deep fingerprint) |
| `WP03` | Missing `x` (`[{ y: 10 }]`) | Reject (`invalid_snapshot`) | Rejected (`loadGame === false`) | Yes (`===` & deep fingerprint) |
| `WP04` | Missing `y` (`[{ x: 10 }]`) | Reject (`invalid_snapshot`) | Rejected (`loadGame === false`) | Yes (`===` & deep fingerprint) |
| `WP05` | JSON-serialized `NaN` (`[{ x: NaN, y: 10 }]`) | Reject (`invalid_snapshot`) | Rejected (`loadGame === false`) | Yes (`===` & deep fingerprint) |
| `WP06` | JSON-serialized `Infinity` (`[{ x: 10, y: Infinity }]`) | Reject (`invalid_snapshot`) | Rejected (`loadGame === false`) | Yes (`===` & deep fingerprint) |
| `WP07` | String `x` (`[{ x: "10", y: 10 }]`) | Reject (`invalid_snapshot`) | Rejected (`loadGame === false`) | Yes (`===` & deep fingerprint) |
| `WP08` | String `y` (`[{ x: 10, y: "10" }]`) | Reject (`invalid_snapshot`) | Rejected (`loadGame === false`) | Yes (`===` & deep fingerprint) |
| `WP09` | Array instead of waypoint object (`[[10, 10]]`) | Reject (`invalid_snapshot`) | Rejected (`loadGame === false`) | Yes (`===` & deep fingerprint) |
| `WP10` | Number primitive (`[42]`) | Reject (`invalid_snapshot`) | Rejected (`loadGame === false`) | Yes (`===` & deep fingerprint) |
| `WP11` | String primitive (`["10,10"]`) | Reject (`invalid_snapshot`) | Rejected (`loadGame === false`) | Yes (`===` & deep fingerprint) |
| `WP12` | Boolean primitive (`[true]`) | Reject (`invalid_snapshot`) | Rejected (`loadGame === false`) | Yes (`===` & deep fingerprint) |
| `WP13` | `waypoints: null` | Reject (`invalid_snapshot`) | Rejected (`loadGame === false`) | Yes (`===` & deep fingerprint) |
| `WP14` | Non-array object (`waypoints: { x: 1, y: 2 }`) | Reject (`invalid_snapshot`) | Rejected (`loadGame === false`) | Yes (`===` & deep fingerprint) |
| `WP15` | Valid first entry + malformed second entry (`[{ x: 10, y: 10 }, { x: 10 }]`) | Reject (`invalid_snapshot`) | Rejected (`loadGame === false`) | Yes (`===` & deep fingerprint) |
| `WP16–WP19` | Direct raw JS in-memory `[undefined]`, `NaN`, `+Infinity`, `-Infinity` (bypassing JSON coercion) | Reject (`ok: false`) | All 4 rejected (`ok: false`) | Read-only validator |
| `WP20` | Empty waypoint array (`waypoints: []`) on patrol unit | Accept & safe tick | Loaded (`true`); transitioned cleanly to `order: 'idle'` on arrival | Valid activation |
| `WP21` | Missing optional `waypoints` property (`undefined`) | Accept & safe tick | Loaded (`true`); `engine.update(0.05)` clean | Valid activation |
| `WP22` | Valid 2-point patrol loop (`[{ x: startX + 1.5, y }, { x: startX, y }]`) | Accept, move & cycle | Loaded (`true`); hero advanced `x: 11.20 → 11.38` with `order === 'patrol'` | Valid activation |

- **Isolated Mutation Verification:** Replacing the `v.waypoints` guard (`src/game/saveValidation.ts:260–261`) with `true` caused `tests/v14_phase11_4_targeted_remediation.test.ts` to fail (`fail=1/9 -> KILLED`), confirming the new regression test is behaviorally discriminating.

---

## 4. Transactional Safety Evidence

Across all 15 full-engine malformed waypoint probes (`WP01`–`WP15`):
1. `validateStoredSavePayload()` rejected the payload prior to `createStagingCoreBridge()` and `generateLoadWorld()` (`src/game/engine.ts:357–364`).
2. Active `engine.core` reference (`===`) and `engine.units` reference (`===`) were unchanged.
3. Full deep JSON fingerprint across every enumerable property of `GameEngine` and `CoreGameBridge` (including `resources.gold = 7331`, `camera.x`, and `core.combatLog`) was byte-identical before and after every failed load.
4. No candidate state became visible at any point.

---

## 5. Regression Results for All Previous Findings & Full Suite

| Check / Prior Finding | Status | Verification Evidence |
|---|---|---|
| `npm test` | **PASS** | Exit `0` — **`101 / 101 PASS`** (`0` fail, `0` skipped) |
| `npx tsc --noEmit` | **PASS** | Exit `0` (`0` type errors) |
| `npm run build` | **PASS** | Exit `0` (`dist/index.html` `1.41 kB`, `dist/assets/index-BgaDBoTt.css` `45.15 kB`, `dist/assets/index-DbDqvhJL.js` `1,445.22 kB` / `388.26 kB` gzip; `2.88s`) |
| `git diff --check` | **PASS** | Exit `0` (full repository and `src tests`) |
| Missing building `queue` crash (`RA-11.4-01` / `B01`) | **VERIFIED FIXED** | Re-tested in `final_verify_probes.ts` and `v14_phase11_4_targeted_remediation.test.ts:74–81` (`PASS`) |
| Building `type` / `constructed` / `buildTime` / `queue` entries | **VERIFIED FIXED** | `v14_phase11_4_targeted_remediation.test.ts:83–104` (`PASS`) |
| Unit `type` / `vx` / `vy` / `animTime` / `order` & Hero `u_hero` faction/type | **VERIFIED FIXED** | Re-tested in `final_verify_probes.ts` and `v14_phase11_4_targeted_remediation.test.ts:106–154` (`PASS`) |
| Equipment slot/key consistency & historical pre-v14.2 compatibility | **VERIFIED FIXED** | Re-tested in `final_verify_probes.ts` and `v14_phase11_4_targeted_remediation.test.ts:156–218` (`PASS`) |
| Manual vs. lifecycle autosave & explicit fallback banner (`FA-11.4-04` / `RA-11.4-03`) | **VERIFIED FIXED** | `v14_phase11_4_remediation.test.ts:248–298`, `v14_phase11_4_targeted_remediation.test.ts:220–243` (`PASS`) |
| Staged transactional loading & non-sticky `lastLoadFailure` (`FA-11.4-02` / `03`) | **VERIFIED FIXED** | `v14_phase11_4_saveload_forensics.test.ts` (`10/10 PASS`), `v14_phase11_4_remediation.test.ts:159–244` (`PASS`) |
| Runtime diagnostics & WebGL disposal/context-loss (`FA-11.4-05` / `06`) | **VERIFIED FIXED** | `v14_phase11_4_remediation.test.ts:301–398`, `v14_phase11_4_reliability.test.ts:191–301` (`PASS`) |

---

## 6. New Findings

- **None (`0` new findings).** Only previously noted non-blocking pre-existing items remain (`RA-11.4-02` 3D static-prop `worldKey` cache on reload in `src/game/isoRenderer3D.ts:1296` and `RA-11.4-04` theoretical synchronous constructor context-loss ordering in `src/App.tsx:174`, both `LOW`).

---

## 7. Exact Files, Functions, and Line References Inspected

- `src/game/saveValidation.ts`: `isPlainObject()` (`lines 123–125`), `isFiniteNumber()` (`lines 127–129`), `isValidWaypoint()` (`lines 219–222`), `isValidUnit()` (`lines 224–263`), `isValidBuilding()` (`lines 265–291`), `validateStoredSavePayload()` (`lines 346–546`).
- `src/game/types.ts`: `Unit` interface (`lines 92–144`, `waypoints` at `line 116`), `Building` interface (`lines 152–168`).
- `src/game/engine.ts`: `saveGame()` (`lines 230–309`), `lifecycleAutosave()` (`lines 324–332`), `tryLoadFromStorageKey()` (`lines 346–483`), `loadGame()` (`lines 485–559`), patrol/waypoint consumers (`lines 1566–1583, 1695, 2170–2195`).
- `src/game/renderer.ts`: `renderTacticalOverlay()` waypoint loop (`lines 1240–1254`).
- `tests/v14_phase11_4_targeted_remediation.test.ts`: `RA2-11.4-01` tests (`lines 245–295`).

---

## 8. Git & Protected Scope Integrity

| Check | Verified Value | Status |
|---|---|---|
| Current branch | `feature/phase-11.4-reliability` | PASS |
| `HEAD` | `a251cfae6a8f4553460b6ab0cfe61736112a62a6` (uncommitted; zero commits, tags, pushes, or deployments) | PASS |
| `main` & `origin/main` | `9032979656e4336937ac2aa5a671b98de88253d8` | PASS (unchanged) |
| `rc/phase-11.3-recovered-baseline` & `rc-phase-11.3-baseline-1` | `a251cfae6a8f4553460b6ab0cfe61736112a62a6` | PASS (unchanged) |
| `package.json` SHA-256 | `5ff872a191674ee0f3d2187ce993f481b0a122c4d7a9a1d9e24bdd6093379ad1` | PASS (unchanged) |
| `bun.lock` SHA-256 | `66d07b5b2f862019f790f6830886ae08cc0855ce6bcd05859c73966483bad261` | PASS (unchanged) |
| `src/core/*` & `public/assets/aistudio/*` | `git diff --quiet a251cfa -- src/core public package.json bun.lock` → `exit 0` | PASS (unchanged) |
| Working-tree note | `PHASE_11_3_RELEASE_NOTES.md` still carries uncommitted Phase 11.3 lines; exclude from Phase 11.4 commit staging. | NOTE |

---

## 9. Browser and Physical Android Test Status

- **Playwright Headless Browser Validation on Remediated Phase 11.4 Build:** **`NOT TESTED`** (not executed during the remediation passes; must not be marked `PASS` until run).
- **Physical Android Device Validation:** **`NOT TESTED`** (requires owner execution on physical Android hardware).

---

## 10. Final Recommendation

- **Final Status:** **`READY FOR PHASE 11.4 ACCEPTANCE`**
- **Recommended Next Step (upon owner authorization):**
  1. Exclude the unrelated working-tree modification in `PHASE_11_3_RELEASE_NOTES.md` when staging Phase 11.4 files.
  2. Run a Playwright browser smoke check (`/` and `/?diag=1`, WebGL + 2D fallback) against the built `dist/` bundle.
  3. Commit `feature/phase-11.4-reliability`, deploy a Preview build if desired, and proceed to physical Android validation.
