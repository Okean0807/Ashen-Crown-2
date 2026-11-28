# ASHEN CROWN — Phase 11.4 Final Validation Patch Test Report

- **Branch:** `feature/phase-11.4-reliability` (base `a251cfae6a8f4553460b6ab0cfe61736112a62a6`)
- **Date:** 2026-11-28

---

## 1. Automated Validation Results

| Command | Exit Code | Result |
|---|---|---|
| `npm test` | `0` | **101 / 101 PASS** (`0` failed, `0` skipped: all 99 prior tests + 2 new waypoint tests in `tests/v14_phase11_4_targeted_remediation.test.ts`) |
| `npx tsc --noEmit` | `0` | **PASS** (`0` errors) |
| `npm run build` | `0` | **PASS** (`dist/index.html` `1.41 kB`, `dist/assets/index-BgaDBoTt.css` `45.15 kB`, `dist/assets/index-DbDqvhJL.js` `1,445.22 kB` / `388.26 kB` gzip; built in `2.59s`) |
| `git diff --check` | `0` | **PASS** (full tree and `src tests`) |
| `git diff --quiet a251cfa -- src/core public package.json bun.lock` | `0` | **PASS** (`0` protected diffs) |

---

## 2. New Behavioral Regression Tests (`tests/v14_phase11_4_targeted_remediation.test.ts`)

1. **`RA2-11.4-01 rejects malformed unit.waypoints (...)` — PASS:**
   - Tests 9 malformed cases including the exact Carbon patrol probe (`order: 'patrol'`, `patrolLoop: true`, `waypoints: [null]`), `waypoints: null`, non-array object, string, `[{}]`, missing `y`, non-finite `x` (`null`), non-numeric `y`, and `[{ x: 10, y: 10 }, null]`.
   - Verifies every case returns `loadGame('manual') === false` with `lastLoadFailure === 'invalid_snapshot'`, preserves complete active campaign deep fingerprint and `===` object identity (`engine.core`, `engine.units`, `engine.buildings`), leaves stored save untouched, and keeps subsequent `engine.update(0.05)` healthy.
2. **`RA2-11.4-01 valid patrol unit.waypoints loads cleanly and advances without error` — PASS:**
   - Loads a patrolling Avatar with `waypoints: [{ x: hero.x, y: hero.y }, { x: hero.x + 2, y: hero.y }]`, verifies `loadGame('manual') === true`, executes 10 `engine.update(0.05)` ticks without error, and confirms `loadedHero.order === 'patrol'` and `waypoints.length === 2`.
3. **Historical compatibility:** Existing test `RA-11.4-01 legitimate historical pre-v14.2 save (unversioned, no coreSnapshotJson, no mana/waypoints) loads and ticks cleanly` continues to **PASS**.

---

## 3. Not Tested in This Pass
- **Browser (Playwright) Runtime Check:** `NOT TESTED`
- **Physical Android Device Validation:** `NOT TESTED`
