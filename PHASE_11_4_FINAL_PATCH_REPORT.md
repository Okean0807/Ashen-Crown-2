# ASHEN CROWN — Phase 11.4 Final Validation Patch Report (`RA2-11.4-01`)

- **Repository:** `Okean0807/Ashen-Crown-2`
- **Branch:** `feature/phase-11.4-reliability` (uncommitted working tree; `HEAD` at frozen base `a251cfae6a8f4553460b6ab0cfe61736112a62a6`)
- **Reference Audit:** `PHASE_11_4_SECOND_INDEPENDENT_REAUDIT_REPORT.md`
- **Date:** 2026-11-28
- **Final Status:** **`READY FOR FINAL INDEPENDENT CHECK`**

---

## 1. Remediated Finding

### `RA2-11.4-01` (`LOW` — Malformed Optional `unit.waypoints` Entries Not Validated)
- **Status:** **FIXED**
- **Schema & Runtime Consumer Inspection:**
  - `src/game/types.ts:116`: `waypoints?: Array<{ x: number; y: number }>;`
  - `src/game/engine.ts:1566–1583, 1695, 2176–2189`: pushes `{ x, y }`, shifts `next`, and reads `next.x` / `next.y` upon waypoint arrival.
  - `src/game/renderer.ts:1241–1242`: iterates `u.waypoints` and pushes each `{ x, y }` waypoint for tactical path drawing.
  - Valid runtime shape: `undefined` OR an array where every element is a plain object with finite numeric `x` and `y`.
- **Change Made (`src/game/saveValidation.ts`):**
  - Added `isValidWaypoint(v: unknown)` (`lines 219–222`): requires `isPlainObject(v) && isFiniteNumber(v.x) && isFiniteNumber(v.y)`.
  - Extended `isValidUnit()` (`lines 254–255`) with `(v.waypoints === undefined || (Array.isArray(v.waypoints) && v.waypoints.every(isValidWaypoint)))`.
  - Historical saves and ordinary units without `waypoints` (`undefined`) remain accepted; valid patrol waypoints load and execute normally.

---

## 2. Files Changed in This Patch
- `src/game/saveValidation.ts` (`isValidWaypoint` + optional `v.waypoints` check in `isValidUnit`)
- `tests/v14_phase11_4_targeted_remediation.test.ts` (2 new behavioral tests covering 9 malformed waypoint cases including exact `[null]` patrol probe + valid patrol waypoints load & tick)
- `PHASE_11_4_FINAL_PATCH_REPORT.md`
- `PHASE_11_4_FINAL_PATCH_TEST_REPORT.md`

---

## 3. Git & Protected Systems Integrity
- **Branch:** `feature/phase-11.4-reliability`, `HEAD`: `a251cfae6a8f4553460b6ab0cfe61736112a62a6` (uncommitted; no commit, push, tag, or deploy)
- **`main`:** `9032979656e4336937ac2aa5a671b98de88253d8` — **UNCHANGED**
- **`rc/phase-11.3-recovered-baseline` & `rc-phase-11.3-baseline-1`:** `a251cfae6a8f4553460b6ab0cfe61736112a62a6` — **UNCHANGED**
- **Protected files (`git diff --quiet a251cfa -- src/core public package.json bun.lock` → `exit 0`):**
  - `src/core/*` (15 files), `public/assets/aistudio/*` (5 files), `package.json` (`5ff872a191674ee0f3d2187ce993f481b0a122c4d7a9a1d9e24bdd6093379ad1`), `bun.lock` (`66d07b5b2f862019f790f6830886ae08cc0855ce6bcd05859c73966483bad261`) — **UNCHANGED**.
