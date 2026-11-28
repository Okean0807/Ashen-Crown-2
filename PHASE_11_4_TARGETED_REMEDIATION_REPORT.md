# ASHEN CROWN — Phase 11.4 Targeted Remediation 2 Report (`RA-11.4-01`, `RA-11.4-03`)

- **Repository:** `Okean0807/Ashen-Crown-2`
- **Branch:** `feature/phase-11.4-reliability` (uncommitted working tree; `HEAD` at frozen base `a251cfae6a8f4553460b6ab0cfe61736112a62a6`)
- **Reference Audit:** `PHASE_11_4_INDEPENDENT_REAUDIT_REPORT.md` (untouched)
- **Date:** 2026-11-28
- **Final Status:** **READY FOR SECOND INDEPENDENT RE-AUDIT**

---

## 1. Remediated Findings

### `RA-11.4-01` (MEDIUM — Incomplete Building, Unit, and Equipment Save Validation)
- **Final Status:** **FIXED**
- **Exact Source Files & Functions:**
  - `src/game/saveValidation.ts`: `isValidItemDef()`, `isValidEquipment()`, `isValidTrainingItem()`, `isValidUnit()`, `isValidBuilding()`, and `validateStoredSavePayload()`.
- **Changes Made (derived directly from `src/game/types.ts` and verified against historical `1516d58` schema):**
  1. **Building validation (`isValidBuilding` + `isValidTrainingItem`):**
     - Requires `type` in `VALID_BUILDING_TYPES` (`town_hall`, `barracks`, `archer_range`, `farm`, `tower`, `orc_stronghold`, `orc_tower`), `name` string, valid `faction`, finite `gx`/`gy`/`size >= 1`/`hp`/`maxHp > 0`, boolean `constructed`, finite `buildProgress >= 0`, finite `buildTime > 0`, finite `attackTimer`/`hitFlashTimer`, and `Array.isArray(queue)` where every entry is a valid `TrainingItem` (`unitType` in `VALID_UNIT_TYPES`, finite `remaining >= 0`, finite `total > 0`).
     - Eliminates the reproducible crash (`TypeError: Cannot read properties of undefined (reading 'length')` in `GameEngine.updateBuildings()` when `queue` is missing).
  2. **Unit validation (`isValidUnit` + Avatar invariant in `validateStoredSavePayload`):**
     - Requires `type` in `VALID_UNIT_TYPES` (`hero`, `laborer`, `swordsman`, `archer`, `skeleton_minion`, `orc_warrior`, `orc_archer`, `orc_commander`), `name` string, valid `faction`, finite `x`/`y`/`vx`/`vy`/`facing`/`hp`/`maxHp > 0`/`baseAtk`/`baseArmor`/`range >= 0`/`speed >= 0`/`atkCooldown >= 0`/`atkTimer`/`animTime`/`attackAnimTimer`/`hitFlashTimer`, boolean `isRanged`, `order` in `VALID_UNIT_ORDERS`, and optional finite numbers (`targetX`, `targetY`, `castAnimTimer`, `deadTimer`).
     - Enforces canonical hero identity exclusively for `u_hero` (`type === 'hero' && faction === 'human'`), without imposing hero-only fields (`level`, `xp`, `mana`) on ordinary units.
  3. **Equipment & inventory validation (`isValidEquipment` + `isValidItemDef`):**
     - Rejects unsupported equipment slot keys (only `weapon`, `armor`, `relic`), validates `ItemDef` structure (`id`, `name`, `slot` in supported item slots, `rarity` in `common | rare | epic`, `description`, optional finite numeric bonuses), and requires `item.slot === slot` for every occupied equipment slot (rejecting slot/key mismatches and consumables in equipment slots).
  4. **Historical compatibility:**
     - Verified against commit `1516d58:src/game/types.ts`: all newly validated required fields on `Building`, `TrainingItem`, `Unit`, and `ItemDef` existed in `1516d58`, while v14.2-era fields (`mana`, `maxMana`, `castAnimTimer`, `waypoints`, `minionId`, `dormant`) remain optional. Unversioned pre-v14.2 saves remain loadable.
- **Remaining Risks:**
  - Deep optional nested structures such as `unit.waypoints` entries (when present) are not individually element-checked, though `waypoints` is optional and only populated for patrol/waypoint orders.

### `RA-11.4-03` (LOW — Manual-Load Fallback Semantics)
- **Final Status:** **FIXED**
- **Exact Source Files & Functions:**
  - `src/game/engine.ts`: `GameEngine.loadGame()` (`lines 526–533`).
- **Changes Made:**
  - Preserved the established fallback behavior (`loadGame('manual')` tries `[MANUAL_SAVE_KEY, AUTO_SAVE_KEY]`), and replaced the generic `'Загружено резервное сохранение'` notice with an explicit user-facing banner (`'Ручное сохранение недоступно — загружено автосохранение'`) whenever `source === 'manual'` falls back to `AUTO_SAVE_KEY`.
- **Remaining Risks:**
  - Pause menu button `"Загрузить сохранение"` remains enabled whenever either a manual or auto save exists (`hasSavedGame`); separate manual/auto load buttons can be considered in a future UI pass if desired.

---

## 2. Git State & Protected Systems Integrity

- **Branch:** `feature/phase-11.4-reliability`
- **HEAD:** `a251cfae6a8f4553460b6ab0cfe61736112a62a6` (uncommitted working tree; no commit, push, tag, or deploy performed)
- **`main`:** `9032979656e4336937ac2aa5a671b98de88253d8` — **UNCHANGED**
- **`rc/phase-11.3-recovered-baseline` & `rc-phase-11.3-baseline-1`:** `a251cfae6a8f4553460b6ab0cfe61736112a62a6` — **UNCHANGED**
- **Protected files (`git diff --quiet a251cfa -- src/core public package.json bun.lock` → `exit 0`):**
  - `src/core/*` (15 files): **UNCHANGED**
  - `public/assets/aistudio/*` (`v14.2` & canonical lore, 5 files): **UNCHANGED**
  - `package.json`: `5ff872a191674ee0f3d2187ce993f481b0a122c4d7a9a1d9e24bdd6093379ad1` (**UNCHANGED**)
  - `bun.lock`: `66d07b5b2f862019f790f6830886ae08cc0855ce6bcd05859c73966483bad261` (**UNCHANGED**)

### Files Touched in Targeted Remediation 2
- `src/game/saveValidation.ts` (strengthened `isValidItemDef`, `isValidEquipment`, `isValidTrainingItem`, `isValidUnit`, `isValidBuilding`, and `u_hero` faction check)
- `src/game/engine.ts` (explicit manual-load autosave fallback banner in `loadGame`)
- `tests/v14_phase11_4_targeted_remediation.test.ts` (7 new adversarial & behavioral tests)
- `PHASE_11_4_TARGETED_REMEDIATION_REPORT.md`
- `PHASE_11_4_TARGETED_REMEDIATION_TEST_REPORT.md`
