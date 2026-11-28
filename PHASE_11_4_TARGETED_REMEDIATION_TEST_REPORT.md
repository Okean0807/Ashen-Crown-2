# ASHEN CROWN — Phase 11.4 Targeted Remediation 2 Test Report

- **Branch:** `feature/phase-11.4-reliability` (base `a251cfae6a8f4553460b6ab0cfe61736112a62a6`)
- **Date:** 2026-11-28

---

## 1. Regression & Build Verification

| Command | Exit Code | Result |
|---|---|---|
| `npm test` | `0` | **99 / 99 PASS** (`0` failed, `0` skipped: 92 prior tests + 7 new behavioral tests in `tests/v14_phase11_4_targeted_remediation.test.ts`) |
| `npx tsc --noEmit` | `0` | **PASS** (`0` errors) |
| `npm run build` | `0` | **PASS** (`dist/index.html` `1.41 kB`, `dist/assets/index-BgaDBoTt.css` `45.15 kB`, `dist/assets/index-C-J-2mNH.js` `1,445.13 kB` / `388.26 kB` gzip; built in `2.51s`) |
| `git diff --check` | `0` | **PASS** (full working tree) |
| `git diff --check -- src tests` | `0` | **PASS** |
| `git diff --quiet a251cfa -- src/core public package.json bun.lock` | `0` | **PASS** (`0` protected diffs) |

---

## 2. Targeted Adversarial Tests Executed (`tests/v14_phase11_4_targeted_remediation.test.ts`)

| # | Test | Coverage | Result |
|---|---|---|---|
| 1 | `RA-11.4-01 regression (Carbon finding): building missing queue is rejected before engine.update()` | Deletes `buildings[0].queue`, verifies `loadGame('manual') === false`, `lastLoadFailure === 'invalid_snapshot'`, full active state fingerprint & `===` object identity preserved, and subsequent `engine.update(0.05)` does not crash. | **PASS** |
| 2 | `RA-11.4-01 rejects malformed buildings (...)` | 10 adversarial building cases (`queue: null`, `constructed: 'yes'`, `type: 'spaceship'`, `buildTime: 0`, `buildProgress: -0.1`, unknown queue `unitType`, negative `remaining`, `total: 0`, `null` queue item, missing `attackTimer`), each verified rejected before activation + `engine.update(0.05)` healthy. | **PASS** |
| 3 | `RA-11.4-01 rejects malformed units (...)` | 10 adversarial unit cases (unknown `type: 'dragon'`, missing `vx`/`vy`/`animTime`/`speed`, `null` `vx`/`animTime`, unknown `order`, `u_hero` with `faction: 'orc'`, `u_hero` with `type: 'swordsman'`), each verified rejected before activation + active campaign unchanged. | **PASS** |
| 4 | `RA-11.4-01 ordinary units are NOT forced to have hero-only fields` | Strips `level`, `xp`, `mana` from an ordinary unit and confirms load + `engine.update(0.05)` succeed. | **PASS** |
| 5 | `RA-11.4-01 rejects equipment slot/key mismatch, consumable in equip slot, unknown equip key, and invalid item types` | 6 adversarial equipment/inventory cases (`crown_plate` in `weapon`, `ember_signet` in `armor`, `healing_draught` in `relic`, unsupported `boots` key, unsupported `rarity: 'mythic'`, unsupported inventory `slot: 'wings'`). | **PASS** |
| 6 | `RA-11.4-01 legitimate historical pre-v14.2 save loads and ticks cleanly` | Unversioned save without `coreSnapshotJson`, `mana`, `maxMana`, `castAnimTimer`, `waypoints`, `minionId`, `dormant` (matching commit `1516d58`) loads cleanly and survives 10 `engine.update(0.05)` ticks + `getHudSnapshot()`. | **PASS** |
| 7 | `RA-11.4-03 loadGame(manual) explicitly informs user when manual slot is unavailable and autosave fallback is loaded` | Verifies both missing manual save and corrupted manual save fall back to `AUTO_SAVE_KEY` and display `'Ручное сохранение недоступно — загружено автосохранение'`. | **PASS** |

---

## 3. Not Tested in This Pass
- **Headless Browser (Playwright) Runtime Check:** `NOT TESTED`
- **Physical Android Device Validation:** `NOT TESTED`
