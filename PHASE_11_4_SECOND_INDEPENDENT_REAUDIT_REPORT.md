# ASHEN CROWN — Phase 11.4 Second Independent Re-Audit Report

- **Repository:** `Okean0807/Ashen-Crown-2`
- **Audited Branch:** `feature/phase-11.4-reliability` (uncommitted working tree on frozen base `a251cfae6a8f4553460b6ab0cfe61736112a62a6`)
- **Audit Role:** Independent Forensic Auditor (STRICT READ-ONLY)
- **Audit Date:** 2026-11-28
- **Reference Documents Inspected:**
  - `PHASE_11_4_INDEPENDENT_REAUDIT_REPORT.md`
  - `PHASE_11_4_TARGETED_REMEDIATION_REPORT.md`
  - `PHASE_11_4_TARGETED_REMEDIATION_TEST_REPORT.md`

---

## 1. Executive Verdict: **PASS**

**Final Status:** **`READY FOR PHASE 11.4 ACCEPTANCE REVIEW`**

Both targeted findings from the first independent re-audit (`RA-11.4-01` and `RA-11.4-03`) are **VERIFIED FIXED** by direct code inspection, 37 independent adversarial probes, 10 targeted validation/banner mutation tests (`10/10 KILLED`), and full automated regression (`99/99 PASS`). Zero `CRITICAL`, `HIGH`, or `MEDIUM` findings remain. One `LOW` optional-field edge case (`RA2-11.4-01`, `unit.waypoints = [null]` on a patrol unit) was confirmed and documented transparently. Headless browser Playwright and physical Android validation remain explicitly **`NOT TESTED`** and must be completed before any release claim.

---

## 2. Separate Verdicts for `RA-11.4-01` and `RA-11.4-03`

| Finding ID | Original Severity | Re-Audit Verdict | Summary |
|---|---|---|---|
| **RA-11.4-01** | MEDIUM | **VERIFIED FIXED** | `isValidBuilding`, `isValidTrainingItem`, `isValidUnit`, `isValidEquipment`, `isValidItemDef`, and the `u_hero` faction/type check in `src/game/saveValidation.ts` reject all 36 malformed building, unit, hero, equipment, and inventory probes — including the exact missing-`queue` crash probe — before candidate staging/activation while preserving historical pre-v14.2 save compatibility. |
| **RA-11.4-03** | LOW | **VERIFIED FIXED** | `GameEngine.loadGame('manual')` (`src/game/engine.ts:526–533`) continues to load the manual slot over newer lifecycle autosaves when valid (`'Сохранение загружено'`), and explicitly displays `'Ручное сохранение недоступно — загружено автосохранение'` when the manual slot is missing or corrupt and autosave fallback is loaded. |

---

## 3. Exact Adversarial Test Cases and Outcomes

Executed independently in an isolated scratch copy outside the repository (removed after execution). Every rejected probe was verified against a full deep JSON fingerprint of all `GameEngine` and `CoreGameBridge` properties plus `e.core === prevCore` object identity.

### Building Validation (`18 / 18` Rejected Before Activation)
| Probe ID | Mutation Applied | `loadGame('manual')` | `lastLoadFailure` | Active State Unchanged? |
|---|---|---|---|---|
| `B01` | Delete `buildings[0].queue` (**Carbon crash probe**) | `false` | `'invalid_snapshot'` | Yes (`===`) |
| `B02` | `buildings[0].queue = null` | `false` | `'invalid_snapshot'` | Yes (`===`) |
| `B03` | `buildings[0].queue = [null]` | `false` | `'invalid_snapshot'` | Yes (`===`) |
| `B04` | `buildings[0].queue = [{ unitType: 'mech', remaining: 1, total: 5 }]` | `false` | `'invalid_snapshot'` | Yes (`===`) |
| `B05` | `buildings[0].queue = [{ unitType: 'swordsman', remaining: -2, total: 5 }]` | `false` | `'invalid_snapshot'` | Yes (`===`) |
| `B06` | `buildings[0].queue = [{ unitType: 'swordsman', remaining: 1, total: 0 }]` | `false` | `'invalid_snapshot'` | Yes (`===`) |
| `B07` | Delete `buildings[0].constructed` | `false` | `'invalid_snapshot'` | Yes (`===`) |
| `B08` | `buildings[0].constructed = 1` (non-boolean) | `false` | `'invalid_snapshot'` | Yes (`===`) |
| `B09` | `buildings[0].type = 'castle_99'` (unknown type) | `false` | `'invalid_snapshot'` | Yes (`===`) |
| `B10` | Delete `buildings[0].gx` | `false` | `'invalid_snapshot'` | Yes (`===`) |
| `B11` | `buildings[0].gy = null` (non-finite) | `false` | `'invalid_snapshot'` | Yes (`===`) |
| `B12` | `buildings[0].maxHp = 0` | `false` | `'invalid_snapshot'` | Yes (`===`) |
| `B13` | `buildings[0].size = 0` | `false` | `'invalid_snapshot'` | Yes (`===`) |
| `B14` | `buildings[0].buildProgress = -1` | `false` | `'invalid_snapshot'` | Yes (`===`) |
| `B15` | `buildings[0].buildTime = 0` | `false` | `'invalid_snapshot'` | Yes (`===`) |
| `B16` | Delete `buildings[0].attackTimer` | `false` | `'invalid_snapshot'` | Yes (`===`) |
| `B17` | Delete `buildings[0].hitFlashTimer` | `false` | `'invalid_snapshot'` | Yes (`===`) |
| `B18` | `buildings[0].faction = 'undead'` | `false` | `'invalid_snapshot'` | Yes (`===`) |

### Unit & Hero Validation (`12 / 12` Rejected; `1` Optional-Field Edge Case Noted)
| Probe ID | Mutation Applied | `loadGame('manual')` | `lastLoadFailure` | Active State Unchanged? |
|---|---|---|---|---|
| `U01` | Unit with unknown `type: 'dragon'` | `false` | `'invalid_snapshot'` | Yes (`===`) |
| `U02` | Delete `units[0].vx` | `false` | `'invalid_snapshot'` | Yes (`===`) |
| `U03` | Delete `units[0].vy` | `false` | `'invalid_snapshot'` | Yes (`===`) |
| `U04` | Delete `units[0].animTime` | `false` | `'invalid_snapshot'` | Yes (`===`) |
| `U05` | `units[0].vx = null` (JSON-serialized `NaN`/`Infinity`) | `false` | `'invalid_snapshot'` | Yes (`===`) |
| `U06` | `units[0].order = 'fly'` (invalid movement order) | `false` | `'invalid_snapshot'` | Yes (`===`) |
| `U07` | `units[0].faction = 'goblin'` | `false` | `'invalid_snapshot'` | Yes (`===`) |
| `U08` | `u_hero` with `faction: 'orc'` | `false` | `'invalid_snapshot'` | Yes (`===`) |
| `U09` | `u_hero` with `type: 'swordsman'` | `false` | `'invalid_snapshot'` | Yes (`===`) |
| `U10` | Delete `units[0].baseAtk` | `false` | `'invalid_snapshot'` | Yes (`===`) |
| `U11` | Delete `units[0].attackAnimTimer` | `false` | `'invalid_snapshot'` | Yes (`===`) |
| `U12` | Delete `units[0].isRanged` | `false` | `'invalid_snapshot'` | Yes (`===`) |
| `W01` | Patrol unit with optional `waypoints: [null]` (`RA2-11.4-01`, `LOW`) | `true` | `null` | Crashed on waypoint arrival at `engine.ts:2181` (`Cannot read properties of null (reading 'x')`). |

### Equipment & Inventory Validation (`6 / 6` Rejected)
| Probe ID | Mutation Applied | `loadGame('manual')` | `lastLoadFailure` | Active State Unchanged? |
|---|---|---|---|---|
| `E01` | `equipment.weapon = crown_plate` (slot/key mismatch) | `false` | `'invalid_snapshot'` | Yes (`===`) |
| `E02` | `equipment.relic = healing_draught` (consumable in equip slot) | `false` | `'invalid_snapshot'` | Yes (`===`) |
| `E03` | `equipment.ring = ember_signet` (unsupported equip slot key) | `false` | `'invalid_snapshot'` | Yes (`===`) |
| `E04` | `equipment.weapon.rarity = 'legendary'` | `false` | `'invalid_snapshot'` | Yes (`===`) |
| `E05` | `equipment.weapon.bonusAtk = null` (non-finite bonus) | `false` | `'invalid_snapshot'` | Yes (`===`) |
| `E06` | `inventory = [{ id: 'x', name: 'x', slot: 'weapon', rarity: 'common' }]` (missing `description`) | `false` | `'invalid_snapshot'` | Yes (`===`) |

---

## 4. Code Evidence

- `src/game/saveValidation.ts`:
  - Supported sets: `VALID_EQUIP_SLOTS` / `VALID_EQUIP_SLOT_SET` (`lines 76–77`), `VALID_ITEM_SLOTS` (`lines 78–83`), `VALID_ITEM_RARITIES` (`line 84`), `VALID_BUILDING_TYPES` (`lines 92–100`), `VALID_UNIT_TYPES` (`lines 101–110`), `VALID_UNIT_ORDERS` (`lines 111–121`).
  - `isValidItemDef()` (`lines 138–160`): checks `id`, `name`, `slot`, `rarity`, `description`, optional finite bonuses, and `expectedEquipSlot` equality.
  - `isValidEquipment()` (`lines 188–199`): rejects unknown keys and enforces `isValidItemDef(val, slot)`.
  - `isValidTrainingItem()` (`lines 201–211`): validates `unitType`, `remaining >= 0`, `total > 0`.
  - `isValidUnit()` (`lines 213–249`): validates all required runtime movement, combat, order, and animation fields (`vx`, `vy`, `facing`, `hp`, `maxHp > 0`, `baseAtk`, `baseArmor`, `range >= 0`, `speed >= 0`, `atkCooldown >= 0`, `atkTimer`, `isRanged`, `order`, `animTime`, `attackAnimTimer`, `hitFlashTimer`).
  - `isValidBuilding()` (`lines 251–277`): validates `type`, `name`, `gx`, `gy`, `size >= 1`, `hp`, `maxHp > 0`, `constructed` boolean, `buildProgress >= 0`, `buildTime > 0`, `Array.isArray(queue) && queue.every(isValidTrainingItem)`, `attackTimer`, `hitFlashTimer`.
  - Hero-only invariant in `validateStoredSavePayload()` (`lines 439–448`): enforces `unit.type === 'hero' && unit.faction === 'human'` exclusively when `unit.id === 'u_hero'`.
- `src/game/engine.ts`:
  - `loadGame()` (`lines 526–533`): shows `'Ручное сохранение недоступно — загружено автосохранение'` when `source === 'manual' && key === AUTO_SAVE_KEY`, preserving normal manual load (`'Сохранение загружено'`) when `MANUAL_SAVE_KEY` is valid.

---

## 5. New Findings

### `RA2-11.4-01` (`LOW` — NEW FINDING)
- **Affected file & function:** `src/game/saveValidation.ts` (`isValidUnit`, `lines 213–249`) and `src/game/engine.ts` (`lines 2176–2183`).
- **Evidence:** Probe `W01` set `waypoints: [null]` on a patrol unit (`order: 'patrol'`, `patrolLoop: true`, `targetX: h.x`, `targetY: h.y`). `isValidUnit` does not validate optional `waypoints` elements, so `engine.update(0.05)` threw `TypeError: Cannot read properties of null (reading 'x')` at `engine.ts:2181` upon arrival.
- **Note:** This exact remaining risk was already transparently disclosed in `PHASE_11_4_TARGETED_REMEDIATION_REPORT.md` Section 1. Non-blocking `LOW` polish item for a future hardening pass.

---

## 6. Regression & Targeted Mutation Results

### Regression Suite (Real Repository, Read-Only)
| Command | Exit Code | Result |
|---|---|---|
| `npm test` | `0` | **99 / 99 PASS** (`0` fail, `0` skipped) |
| `npx tsc --noEmit` | `0` | **PASS** (`0` errors) |
| `npm run build` | `0` | **PASS** (`dist/index.html` `1.41 kB`, `dist/assets/index-BgaDBoTt.css` `45.15 kB`, `dist/assets/index-C-J-2mNH.js` `1,445.13 kB` / `388.26 kB` gzip; `2.77s`) |
| `git diff --check` | `0` | **PASS** (full working tree) |
| `git diff --check -- src tests` | `0` | **PASS** |

### Isolated Mutation Testing Against New Validation & Banner Rules (`10 / 10 KILLED`)
Executed in an isolated temporary copy outside the repository against `tests/v14_phase11_4_targeted_remediation.test.ts` (baseline `7/7 PASS`):

| Mutant ID | Targeted Rule Disabled | Result |
|---|---|---|
| `NM01_drop_building_queue_check` | `Array.isArray(v.queue) && v.queue.every(isValidTrainingItem)` | **KILLED** (`2/7` fail) |
| `NM02_drop_building_constructed_check` | `typeof v.constructed === 'boolean'` | **KILLED** (`1/7` fail) |
| `NM03_drop_building_type_set` | `VALID_BUILDING_TYPES.has(v.type)` | **KILLED** (`1/7` fail) |
| `NM04_drop_building_buildTime_gt0` | `v.buildTime > 0` | **KILLED** (`1/7` fail) |
| `NM05_drop_unit_type_set` | `VALID_UNIT_TYPES.has(v.type)` | **KILLED** (`1/7` fail) |
| `NM06_drop_unit_vx_vy_animTime` | `isFiniteNumber(v.vx) && isFiniteNumber(v.vy)` | **KILLED** (`1/7` fail) |
| `NM07_drop_unit_order_set` | `VALID_UNIT_ORDERS.has(v.order)` | **KILLED** (`1/7` fail) |
| `NM08_drop_hero_human_faction_check` | `unit.faction !== 'human'` on `u_hero` | **KILLED** (`1/7` fail) |
| `NM09_drop_equipment_slot_match` | `v.slot !== expectedEquipSlot` | **KILLED** (`1/7` fail) |
| `NM10_drop_manual_fallback_banner` | Explicit manual-load autosave fallback banner | **KILLED** (`1/7` fail) |

---

## 7. Historical Compatibility & Manual-Load Fallback Results

- **Historical Pre-v14.2 Save (`1516d58` format):** Unversioned save omitting `saveFormatVersion`, `coreSnapshotJson`, `mana`, `maxMana`, `waypoints`, and `dormant`, with legacy `ITEM_CATALOG` items (`iron_blade`, `leather_hauberk`, `ward_talisman`), loaded cleanly (`loadGame('manual') === true`) and executed `engine.update(0.05)` without error (`HISTORICAL_LOAD_AND_UPDATE: PASS`).
- **Manual-Load Path & Fallback:** With manual save (`gold = 404`) and a newer lifecycle autosave (`gold = 909`), `loadGame('manual')` restored `gold === 404` with banner `'Сохранение загружено'`. After removing `ashen_crown_save_v1`, `loadGame('manual')` restored `gold === 909` with explicit banner `'Ручное сохранение недоступно — загружено автосохранение'` (`MANUAL_FALLBACK_AND_NORMAL: VERIFIED PASS`).

---

## 8. Transactional Safety Results

Across all 36 rejected adversarial probes (`B01`–`B18`, `U01`–`U12`, `E01`–`E06`):
- Candidate state was rejected in `validateStoredSavePayload()` before `createStagingCoreBridge()` or `generateLoadWorld()` ran.
- Complete active campaign deep fingerprint (every `GameEngine` and `CoreGameBridge` property) remained byte-identical before and after each failed load.
- Active `engine.core` object identity (`===`) remained unchanged. No partial candidate state became visible.

---

## 9. Git Integrity Verification

| Item | Verified Value | Status |
|---|---|---|
| Current branch | `feature/phase-11.4-reliability` | PASS |
| `HEAD` | `a251cfae6a8f4553460b6ab0cfe61736112a62a6` (uncommitted working tree; no commits/tags/pushes) | PASS |
| `main` & `origin/main` | `9032979656e4336937ac2aa5a671b98de88253d8` | PASS (unchanged) |
| `rc/phase-11.3-recovered-baseline` & `rc-phase-11.3-baseline-1` | `a251cfae6a8f4553460b6ab0cfe61736112a62a6` | PASS (unchanged) |
| `package.json` SHA-256 | `5ff872a191674ee0f3d2187ce993f481b0a122c4d7a9a1d9e24bdd6093379ad1` | PASS (unchanged) |
| `bun.lock` SHA-256 | `66d07b5b2f862019f790f6830886ae08cc0855ce6bcd05859c73966483bad261` | PASS (unchanged) |
| `src/core/*` & `public/assets/aistudio/*` | `git diff --quiet a251cfa -- src/core public package.json bun.lock` → `exit 0` | PASS (unchanged) |
| Read-only audit compliance | Only `PHASE_11_4_SECOND_INDEPENDENT_REAUDIT_REPORT.md` created | PASS |

---

## 10. Browser and Physical Android Validation Status

- **Headless Browser (Playwright) Runtime Check on Phase 11.4 Build:** **NOT TESTED**
- **Physical Android Device Validation:** **NOT TESTED**
