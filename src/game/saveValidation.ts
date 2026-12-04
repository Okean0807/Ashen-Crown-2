import type { ControlGroupSlot } from '../core/fieldCommands';
import type { FormationType } from '../core/types';
import { MAP_SIZE } from './iso';
import type {
  Building,
  BuildingType,
  EquipSlot,
  ItemDef,
  PropKind,
  Resources,
  ScenarioStats,
  TrainingItem,
  Unit,
  UnitOrderType,
  UnitType,
} from './types';

export const MAX_SUPPORTED_WRAPPER_VERSION = 3;

export type SaveFailureReason = 'quota_exceeded' | 'storage_unavailable' | 'write_failed';

export type LoadFailureReason =
  | 'missing'
  | 'invalid_json'
  | 'unsupported_version'
  | 'invalid_snapshot'
  | 'storage_unavailable'
  | 'load_failed';

export type CoreSnapshotValidationCode =
  | 'ok'
  | 'invalid_json'
  | 'unsupported_version'
  | 'invalid_snapshot';

export interface SavedTileUpdate {
  gx: number;
  gy: number;
  fog: 0 | 1 | 2;
  chestLooted?: boolean;
  resourceAmount?: number;
  prop?: PropKind;
  walkable: boolean;
}

export interface SavedCameraPayload {
  x: number;
  y: number;
  zoom: number;
}

export interface ValidatedSaveWrapper {
  saveFormatVersion?: number;
  saveKind?: 'manual' | 'auto';
  savedAtIso?: string;
  coreSnapshotJson?: string;
  resources: Resources;
  stats: ScenarioStats;
  equipment: Record<EquipSlot, ItemDef | null>;
  inventory: ItemDef[];
  units: Unit[];
  buildings: Building[];
  camera?: SavedCameraPayload;
  controlGroups?: Partial<Record<ControlGroupSlot, string[]>>;
  activeFormation?: FormationType;
  actionBarState?: Record<string, unknown>;
  idCounter?: number;
  tileUpdates: SavedTileUpdate[];
}

export type SaveValidationResult =
  | { ok: true; data: ValidatedSaveWrapper }
  | { ok: false; failure: LoadFailureReason; detail: string };

type CoreValidatorFn = (rawJson: string) => {
  ok: boolean;
  code: CoreSnapshotValidationCode;
  error?: string;
};

const VALID_EQUIP_SLOTS: readonly EquipSlot[] = ['weapon', 'armor', 'relic'];
const VALID_EQUIP_SLOT_SET: ReadonlySet<string> = new Set(VALID_EQUIP_SLOTS);
const VALID_ITEM_SLOTS: ReadonlySet<string> = new Set([
  'weapon',
  'armor',
  'relic',
  'consumable',
]);
const VALID_ITEM_RARITIES: ReadonlySet<string> = new Set(['common', 'rare', 'epic']);
const VALID_FORMATIONS: ReadonlySet<string> = new Set<FormationType>([
  'compact',
  'line',
  'defensive',
  'loose',
]);
const VALID_FACTIONS: ReadonlySet<string> = new Set(['human', 'orc']);
const VALID_BUILDING_TYPES: ReadonlySet<string> = new Set<BuildingType>([
  'town_hall',
  'barracks',
  'archer_range',
  'farm',
  'tower',
  'orc_stronghold',
  'orc_tower',
]);
const VALID_UNIT_TYPES: ReadonlySet<string> = new Set<UnitType>([
  'hero',
  'laborer',
  'swordsman',
  'archer',
  'skeleton_minion',
  'orc_warrior',
  'orc_archer',
  'orc_commander',
]);
const VALID_UNIT_ORDERS: ReadonlySet<string> = new Set<UnitOrderType>([
  'idle',
  'move',
  'attack_move',
  'attack_unit',
  'attack_building',
  'gather',
  'follow_hero',
  'patrol',
  'interact',
]);

function isPlainObject(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

function isFiniteNumber(v: unknown): v is number {
  return typeof v === 'number' && Number.isFinite(v);
}

function isOptionalFiniteNumber(v: unknown): boolean {
  return v === undefined || isFiniteNumber(v);
}

function isNonEmptyString(v: unknown): v is string {
  return typeof v === 'string' && v.trim().length > 0;
}

function isValidItemDef(v: unknown, expectedEquipSlot?: EquipSlot): v is ItemDef {
  if (!isPlainObject(v)) return false;
  if (
    !isNonEmptyString(v.id) ||
    typeof v.name !== 'string' ||
    typeof v.slot !== 'string' ||
    !VALID_ITEM_SLOTS.has(v.slot) ||
    typeof v.rarity !== 'string' ||
    !VALID_ITEM_RARITIES.has(v.rarity) ||
    typeof v.description !== 'string'
  ) {
    return false;
  }
  if (expectedEquipSlot !== undefined && v.slot !== expectedEquipSlot) {
    return false;
  }
  return (
    isOptionalFiniteNumber(v.bonusAtk) &&
    isOptionalFiniteNumber(v.bonusHp) &&
    isOptionalFiniteNumber(v.bonusArmor) &&
    isOptionalFiniteNumber(v.healAmount)
  );
}

function isValidResources(v: unknown): v is Resources {
  if (!isPlainObject(v)) return false;
  return (
    isFiniteNumber(v.gold) &&
    isFiniteNumber(v.wood) &&
    isFiniteNumber(v.stone)
  );
}

function isValidStats(v: unknown): v is ScenarioStats {
  if (!isPlainObject(v)) return false;
  return (
    isFiniteNumber(v.elapsedSec) &&
    isFiniteNumber(v.exploredCount) &&
    isFiniteNumber(v.gatheredWood) &&
    isFiniteNumber(v.gatheredGold) &&
    isFiniteNumber(v.gatheredStone) &&
    typeof v.barracksBuilt === 'boolean' &&
    isFiniteNumber(v.swordsmenRecruited) &&
    typeof v.orcCampDiscovered === 'boolean' &&
    typeof v.commanderDefeated === 'boolean' &&
    isFiniteNumber(v.orcsSlain) &&
    isFiniteNumber(v.buildingsConstructed)
  );
}

function isValidEquipment(v: unknown): v is Record<EquipSlot, ItemDef | null> {
  if (!isPlainObject(v)) return false;
  for (const key of Object.keys(v)) {
    if (!VALID_EQUIP_SLOT_SET.has(key)) return false;
  }
  for (const slot of VALID_EQUIP_SLOTS) {
    const val = v[slot];
    if (val !== null && val !== undefined && !isValidItemDef(val, slot)) {
      return false;
    }
  }
  return true;
}

function isValidTrainingItem(v: unknown): v is TrainingItem {
  if (!isPlainObject(v)) return false;
  return (
    typeof v.unitType === 'string' &&
    VALID_UNIT_TYPES.has(v.unitType) &&
    isFiniteNumber(v.remaining) &&
    v.remaining >= 0 &&
    isFiniteNumber(v.total) &&
    v.total > 0
  );
}

function isValidWaypoint(v: unknown): v is { x: number; y: number } {
  if (!isPlainObject(v)) return false;
  return isFiniteNumber(v.x) && isFiniteNumber(v.y);
}

function isValidUnit(v: unknown): v is Unit {
  if (!isPlainObject(v)) return false;
  return (
    isNonEmptyString(v.id) &&
    typeof v.faction === 'string' &&
    VALID_FACTIONS.has(v.faction) &&
    typeof v.type === 'string' &&
    VALID_UNIT_TYPES.has(v.type) &&
    typeof v.name === 'string' &&
    isFiniteNumber(v.x) &&
    isFiniteNumber(v.y) &&
    isFiniteNumber(v.vx) &&
    isFiniteNumber(v.vy) &&
    isFiniteNumber(v.facing) &&
    isFiniteNumber(v.hp) &&
    isFiniteNumber(v.maxHp) &&
    v.maxHp > 0 &&
    isFiniteNumber(v.baseAtk) &&
    isFiniteNumber(v.baseArmor) &&
    isFiniteNumber(v.range) &&
    v.range >= 0 &&
    isFiniteNumber(v.speed) &&
    v.speed >= 0 &&
    isFiniteNumber(v.atkCooldown) &&
    v.atkCooldown >= 0 &&
    isFiniteNumber(v.atkTimer) &&
    typeof v.isRanged === 'boolean' &&
    typeof v.order === 'string' &&
    VALID_UNIT_ORDERS.has(v.order) &&
    isFiniteNumber(v.animTime) &&
    isFiniteNumber(v.attackAnimTimer) &&
    isFiniteNumber(v.hitFlashTimer) &&
    isOptionalFiniteNumber(v.targetX) &&
    isOptionalFiniteNumber(v.targetY) &&
    isOptionalFiniteNumber(v.castAnimTimer) &&
    isOptionalFiniteNumber(v.deadTimer) &&
    (v.waypoints === undefined ||
      (Array.isArray(v.waypoints) && v.waypoints.every(isValidWaypoint)))
  );
}

function isValidBuilding(v: unknown): v is Building {
  if (!isPlainObject(v)) return false;
  return (
    isNonEmptyString(v.id) &&
    typeof v.faction === 'string' &&
    VALID_FACTIONS.has(v.faction) &&
    typeof v.type === 'string' &&
    VALID_BUILDING_TYPES.has(v.type) &&
    typeof v.name === 'string' &&
    isFiniteNumber(v.gx) &&
    isFiniteNumber(v.gy) &&
    isFiniteNumber(v.size) &&
    v.size >= 1 &&
    isFiniteNumber(v.hp) &&
    isFiniteNumber(v.maxHp) &&
    v.maxHp > 0 &&
    typeof v.constructed === 'boolean' &&
    isFiniteNumber(v.buildProgress) &&
    v.buildProgress >= 0 &&
    isFiniteNumber(v.buildTime) &&
    v.buildTime > 0 &&
    Array.isArray(v.queue) &&
    v.queue.every(isValidTrainingItem) &&
    isFiniteNumber(v.attackTimer) &&
    isFiniteNumber(v.hitFlashTimer)
  );
}

function isValidTileUpdate(v: unknown): v is SavedTileUpdate {
  if (!isPlainObject(v)) return false;
  return (
    isFiniteNumber(v.gx) &&
    Number.isInteger(v.gx) &&
    v.gx >= 0 &&
    v.gx < MAP_SIZE &&
    isFiniteNumber(v.gy) &&
    Number.isInteger(v.gy) &&
    v.gy >= 0 &&
    v.gy < MAP_SIZE &&
    (v.fog === 0 || v.fog === 1 || v.fog === 2) &&
    (v.chestLooted === undefined || typeof v.chestLooted === 'boolean') &&
    (v.resourceAmount === undefined || isFiniteNumber(v.resourceAmount)) &&
    (v.prop === undefined || typeof v.prop === 'string') &&
    typeof v.walkable === 'boolean'
  );
}

function isValidCamera(v: unknown): v is SavedCameraPayload {
  if (!isPlainObject(v)) return false;
  return (
    isFiniteNumber(v.x) &&
    isFiniteNumber(v.y) &&
    isFiniteNumber(v.zoom) &&
    v.zoom > 0
  );
}

function isValidControlGroups(
  v: unknown
): v is Partial<Record<ControlGroupSlot, string[]>> {
  if (!isPlainObject(v)) return false;
  for (const slot of [1, 2, 3, 4, 5, 6] as const) {
    const entry = v[String(slot)];
    if (entry === undefined) continue;
    if (!Array.isArray(entry) || !entry.every((id) => typeof id === 'string')) {
      return false;
    }
  }
  return true;
}

/**
 * Pure, read-only validation for stored outer save payloads (FA-11.4-01 / FA-11.4-09).
 * Rejects semantically incomplete saves before any state staging or mutation occurs.
 * Preserves compatibility with legitimate pre-v14.2 unversioned historical saves
 * (saveFormatVersion === undefined) while enforcing coreSnapshotJson on all versioned saves.
 */
export function validateStoredSavePayload(
  raw: string | null,
  validateCoreSnapshot: CoreValidatorFn
): SaveValidationResult {
  if (!raw) {
    return { ok: false, failure: 'missing', detail: 'Empty or missing save entry.' };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return { ok: false, failure: 'invalid_json', detail: 'Save payload is not valid JSON.' };
  }

  if (!isPlainObject(parsed)) {
    return { ok: false, failure: 'invalid_snapshot', detail: 'Save root must be an object.' };
  }

  let version: number | undefined;
  if (parsed.saveFormatVersion !== undefined) {
    if (
      !isFiniteNumber(parsed.saveFormatVersion) ||
      !Number.isInteger(parsed.saveFormatVersion) ||
      parsed.saveFormatVersion < 1
    ) {
      return {
        ok: false,
        failure: 'invalid_snapshot',
        detail: 'Invalid saveFormatVersion.',
      };
    }
    if (parsed.saveFormatVersion > MAX_SUPPORTED_WRAPPER_VERSION) {
      return {
        ok: false,
        failure: 'unsupported_version',
        detail: `Unsupported saveFormatVersion ${parsed.saveFormatVersion}.`,
      };
    }
    version = parsed.saveFormatVersion;
  }

  // Versioned saves (v1..v3) MUST include a valid coreSnapshotJson.
  // Historical pre-v14.2 unversioned saves (saveFormatVersion === undefined) may omit it.
  let coreSnapshotJson: string | undefined;
  if (version !== undefined) {
    if (!isNonEmptyString(parsed.coreSnapshotJson)) {
      return {
        ok: false,
        failure: 'invalid_snapshot',
        detail: 'Versioned save is missing required coreSnapshotJson.',
      };
    }
    coreSnapshotJson = parsed.coreSnapshotJson;
  } else if (parsed.coreSnapshotJson !== undefined) {
    if (!isNonEmptyString(parsed.coreSnapshotJson)) {
      return {
        ok: false,
        failure: 'invalid_snapshot',
        detail: 'coreSnapshotJson must be a non-empty string when present.',
      };
    }
    coreSnapshotJson = parsed.coreSnapshotJson;
  }

  if (coreSnapshotJson !== undefined) {
    const coreCheck = validateCoreSnapshot(coreSnapshotJson);
    if (!coreCheck.ok) {
      return {
        ok: false,
        failure:
          coreCheck.code === 'unsupported_version'
            ? 'unsupported_version'
            : 'invalid_snapshot',
        detail: coreCheck.error ?? 'Core snapshot validation failed.',
      };
    }
  }

  if (!isValidResources(parsed.resources)) {
    return { ok: false, failure: 'invalid_snapshot', detail: 'Invalid resources object.' };
  }
  if (!isValidStats(parsed.stats)) {
    return { ok: false, failure: 'invalid_snapshot', detail: 'Invalid stats object.' };
  }
  if (!isValidEquipment(parsed.equipment)) {
    return { ok: false, failure: 'invalid_snapshot', detail: 'Invalid equipment map.' };
  }
  if (!Array.isArray(parsed.inventory) || !parsed.inventory.every((it) => isValidItemDef(it))) {
    return { ok: false, failure: 'invalid_snapshot', detail: 'Invalid inventory array.' };
  }

  if (!Array.isArray(parsed.units) || parsed.units.length === 0) {
    return { ok: false, failure: 'invalid_snapshot', detail: 'Units array is missing or empty.' };
  }
  const seenUnitIds = new Set<string>();
  let hasAvatar = false;
  for (const unit of parsed.units) {
    if (!isValidUnit(unit)) {
      return { ok: false, failure: 'invalid_snapshot', detail: 'Malformed unit entry.' };
    }
    if (seenUnitIds.has(unit.id)) {
      return { ok: false, failure: 'invalid_snapshot', detail: `Duplicate unit id: ${unit.id}.` };
    }
    seenUnitIds.add(unit.id);
    if (unit.id === 'u_hero') {
      if (unit.type !== 'hero' || unit.faction !== 'human') {
        return {
          ok: false,
          failure: 'invalid_snapshot',
          detail: 'Avatar unit (u_hero) must have type "hero" and faction "human".',
        };
      }
      hasAvatar = true;
    }
  }
  if (!hasAvatar) {
    return {
      ok: false,
      failure: 'invalid_snapshot',
      detail: 'Required Avatar unit (u_hero) is missing.',
    };
  }

  if (!Array.isArray(parsed.buildings)) {
    return { ok: false, failure: 'invalid_snapshot', detail: 'Buildings array is missing.' };
  }
  const seenBuildingIds = new Set<string>();
  for (const b of parsed.buildings) {
    if (!isValidBuilding(b)) {
      return { ok: false, failure: 'invalid_snapshot', detail: 'Malformed building entry.' };
    }
    if (seenBuildingIds.has(b.id)) {
      return {
        ok: false,
        failure: 'invalid_snapshot',
        detail: `Duplicate building id: ${b.id}.`,
      };
    }
    seenBuildingIds.add(b.id);
  }

  const rawTileUpdates = parsed.tileUpdates;
  if (rawTileUpdates !== undefined) {
    if (!Array.isArray(rawTileUpdates) || !rawTileUpdates.every(isValidTileUpdate)) {
      return { ok: false, failure: 'invalid_snapshot', detail: 'Malformed tileUpdates array.' };
    }
  } else if (version !== undefined) {
    return {
      ok: false,
      failure: 'invalid_snapshot',
      detail: 'Versioned save is missing tileUpdates array.',
    };
  }

  if (parsed.camera !== undefined && !isValidCamera(parsed.camera)) {
    return { ok: false, failure: 'invalid_snapshot', detail: 'Invalid camera payload.' };
  }

  if (parsed.controlGroups !== undefined && !isValidControlGroups(parsed.controlGroups)) {
    return { ok: false, failure: 'invalid_snapshot', detail: 'Invalid controlGroups payload.' };
  }

  if (
    parsed.activeFormation !== undefined &&
    (typeof parsed.activeFormation !== 'string' || !VALID_FORMATIONS.has(parsed.activeFormation))
  ) {
    return { ok: false, failure: 'invalid_snapshot', detail: 'Invalid activeFormation value.' };
  }

  if (
    parsed.idCounter !== undefined &&
    (!isFiniteNumber(parsed.idCounter) || !Number.isInteger(parsed.idCounter) || parsed.idCounter < 0)
  ) {
    return { ok: false, failure: 'invalid_snapshot', detail: 'Invalid idCounter value.' };
  }

  if (parsed.actionBarState !== undefined && !isPlainObject(parsed.actionBarState)) {
    return { ok: false, failure: 'invalid_snapshot', detail: 'Invalid actionBarState payload.' };
  }

  const normalizedEquipment: Record<EquipSlot, ItemDef | null> = {
    weapon: (parsed.equipment.weapon as ItemDef | null | undefined) ?? null,
    armor: (parsed.equipment.armor as ItemDef | null | undefined) ?? null,
    relic: (parsed.equipment.relic as ItemDef | null | undefined) ?? null,
  };

  return {
    ok: true,
    data: {
      saveFormatVersion: version,
      saveKind:
        parsed.saveKind === 'manual' || parsed.saveKind === 'auto' ? parsed.saveKind : undefined,
      savedAtIso: typeof parsed.savedAtIso === 'string' ? parsed.savedAtIso : undefined,
      coreSnapshotJson,
      resources: parsed.resources,
      stats: parsed.stats,
      equipment: normalizedEquipment,
      inventory: parsed.inventory,
      units: parsed.units,
      buildings: parsed.buildings,
      camera: parsed.camera,
      controlGroups: parsed.controlGroups,
      activeFormation: parsed.activeFormation as FormationType | undefined,
      actionBarState: parsed.actionBarState as Record<string, unknown> | undefined,
      idCounter: parsed.idCounter,
      tileUpdates: rawTileUpdates ?? [],
    },
  };
}
