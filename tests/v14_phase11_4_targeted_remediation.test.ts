import test from 'node:test';
import assert from 'node:assert/strict';

import { GameEngine } from '../src/game/engine';
import { ITEM_CATALOG } from '../src/game/types';

class MemStorage {
  public data = new Map<string, string>();
  getItem(k: string) {
    return this.data.has(k) ? this.data.get(k)! : null;
  }
  setItem(k: string, v: string) {
    this.data.set(k, v);
  }
  removeItem(k: string) {
    this.data.delete(k);
  }
}

const MK = 'ashen_crown_save_v1';
const AK = 'ashen_crown_autosave_v1';

const EXCLUDED = new Set([
  'lastLoadFailure',
  'lastSaveError',
  'bannerMessage',
  'bannerTimer',
  'lastLifecycleAutosaveMs',
  'lastAutoSaveNotifiedError',
]);
const replacer = (_k: string, v: unknown) =>
  v instanceof Set ? { __set: [...v] } : v instanceof Map ? { __map: [...v] } : v;

function fullFingerprint(e: GameEngine): string {
  const eng: Record<string, unknown> = {};
  for (const k of Object.keys(e).sort()) {
    if (k === 'core' || EXCLUDED.has(k) || typeof (e as any)[k] === 'function') continue;
    eng[k] = (e as any)[k];
  }
  const core: Record<string, unknown> = {};
  for (const k of Object.keys(e.core).sort()) {
    if (typeof (e.core as any)[k] === 'function') continue;
    core[k] = (e.core as any)[k];
  }
  return JSON.stringify({ eng, core }, replacer);
}

function setupSession(): { m: MemStorage; e: GameEngine; validRaw: string } {
  const m = new MemStorage();
  (globalThis as any).localStorage = m;
  const e = new GameEngine();
  e.screen = 'PLAYING';
  assert.equal(e.saveGame('manual'), true);
  const validRaw = m.getItem(MK)!;
  // Diverge live campaign state from stored save
  e.resources.gold = 5555;
  e.camera.x += 23;
  e.core.pushCombatLog('Live campaign state marker', 'hit');
  return { m, e, validRaw };
}

function assertRejectedBeforeActivation(
  e: GameEngine,
  m: MemStorage,
  mutatedPayload: unknown,
  label: string
) {
  const beforeFp = fullFingerprint(e);
  const prevCore = e.core;
  const prevUnits = e.units;
  const prevBuildings = e.buildings;
  const raw = JSON.stringify(mutatedPayload);
  m.setItem(MK, raw);

  assert.equal(e.loadGame('manual'), false, `must reject: ${label}`);
  assert.equal(e.lastLoadFailure, 'invalid_snapshot', `failure classification for: ${label}`);
  assert.equal(e.core, prevCore, `active CoreGameBridge preserved for: ${label}`);
  assert.equal(e.units, prevUnits, `active units preserved for: ${label}`);
  assert.equal(e.buildings, prevBuildings, `active buildings preserved for: ${label}`);
  assert.equal(fullFingerprint(e), beforeFp, `complete active campaign unchanged for: ${label}`);
  assert.equal(m.getItem(MK), raw, `stored save untouched for: ${label}`);
  // Subsequent simulation tick must never crash
  assert.doesNotThrow(() => e.update(0.05), `engine.update must stay healthy after rejecting: ${label}`);
}

test('RA-11.4-01 regression (Carbon finding): building missing queue is rejected before engine.update()', () => {
  const { m, e, validRaw } = setupSession();
  const payload = JSON.parse(validRaw);
  assert.ok(payload.buildings.length > 0);
  delete payload.buildings[0].queue;

  assertRejectedBeforeActivation(e, m, payload, 'building missing queue');
});

test('RA-11.4-01 rejects malformed buildings (invalid constructed, unknown type, invalid buildTime, invalid queue entries)', () => {
  const { m, e, validRaw } = setupSession();
  const cases: Array<[string, (p: any) => void]> = [
    ['building queue is null', (p) => { p.buildings[0].queue = null; }],
    ['building constructed is string', (p) => { p.buildings[0].constructed = 'yes'; }],
    ['building unknown type', (p) => { p.buildings[0].type = 'spaceship'; }],
    ['building buildTime === 0', (p) => { p.buildings[0].buildTime = 0; }],
    ['building buildProgress negative', (p) => { p.buildings[0].buildProgress = -0.1; }],
    ['building queue entry unknown unitType', (p) => { p.buildings[0].queue = [{ unitType: 'dragon', remaining: 5, total: 10 }]; }],
    ['building queue entry negative remaining', (p) => { p.buildings[0].queue = [{ unitType: 'swordsman', remaining: -1, total: 10 }]; }],
    ['building queue entry zero total', (p) => { p.buildings[0].queue = [{ unitType: 'swordsman', remaining: 0, total: 0 }]; }],
    ['building queue entry null', (p) => { p.buildings[0].queue = [null]; }],
    ['building missing attackTimer', (p) => { delete p.buildings[0].attackTimer; }],
  ];

  for (const [label, mutate] of cases) {
    const payload = JSON.parse(validRaw);
    mutate(payload);
    assertRejectedBeforeActivation(e, m, payload, label);
  }
});

test('RA-11.4-01 rejects malformed units (unknown type, missing/NaN vx/vy/animTime, invalid order, wrong hero faction)', () => {
  const { m, e, validRaw } = setupSession();
  const cases: Array<[string, (p: any) => void]> = [
    ['unit unknown type', (p) => { p.units.push({ ...p.units[0], id: 'u_bad_type', type: 'dragon' }); }],
    ['unit missing vx', (p) => { delete p.units[0].vx; }],
    ['unit missing vy', (p) => { delete p.units[0].vy; }],
    ['unit missing animTime', (p) => { delete p.units[0].animTime; }],
    ['unit null vx (simulates JSON-serialized NaN)', (p) => { p.units[0].vx = null; }],
    ['unit null animTime', (p) => { p.units[0].animTime = null; }],
    ['unit missing speed', (p) => { delete p.units[0].speed; }],
    ['unit unknown order', (p) => { p.units[0].order = 'teleport_to_moon'; }],
    ['hero u_hero with wrong faction (orc)', (p) => {
      const hero = p.units.find((u: any) => u.id === 'u_hero');
      hero.faction = 'orc';
    }],
    ['hero u_hero with wrong type (swordsman)', (p) => {
      const hero = p.units.find((u: any) => u.id === 'u_hero');
      hero.type = 'swordsman';
    }],
  ];

  for (const [label, mutate] of cases) {
    const payload = JSON.parse(validRaw);
    mutate(payload);
    assertRejectedBeforeActivation(e, m, payload, label);
  }
});

test('RA-11.4-01 ordinary units are NOT forced to have hero-only fields (level/xp/mana optional)', () => {
  const { m, e, validRaw } = setupSession();
  const payload = JSON.parse(validRaw);
  const ordinary = payload.units.find((u: any) => u.id !== 'u_hero');
  assert.ok(ordinary, 'scenario must include ordinary units');
  delete ordinary.level;
  delete ordinary.xp;
  delete ordinary.mana;
  m.setItem(MK, JSON.stringify(payload));
  assert.equal(e.loadGame('manual'), true);
  assert.doesNotThrow(() => e.update(0.05));
});

test('RA-11.4-01 rejects equipment slot/key mismatch, consumable in equip slot, unknown equip key, and invalid item types', () => {
  const { m, e, validRaw } = setupSession();
  const cases: Array<[string, (p: any) => void]> = [
    ['weapon slot holds armor item', (p) => {
      p.equipment.weapon = { ...ITEM_CATALOG.crown_plate };
    }],
    ['armor slot holds relic item', (p) => {
      p.equipment.armor = { ...ITEM_CATALOG.ember_signet };
    }],
    ['relic slot holds consumable item', (p) => {
      p.equipment.relic = { ...ITEM_CATALOG.healing_draught };
    }],
    ['equipment contains unsupported slot key', (p) => {
      p.equipment.boots = { ...ITEM_CATALOG.crown_plate };
    }],
    ['equipment item has unsupported rarity', (p) => {
      p.equipment.weapon = { ...ITEM_CATALOG.runed_claymore, rarity: 'mythic' };
    }],
    ['inventory item has unsupported slot type', (p) => {
      p.inventory = [{ ...ITEM_CATALOG.runed_claymore, slot: 'wings' }];
    }],
  ];

  for (const [label, mutate] of cases) {
    const payload = JSON.parse(validRaw);
    mutate(payload);
    assertRejectedBeforeActivation(e, m, payload, label);
  }
});

test('RA-11.4-01 legitimate historical pre-v14.2 save (unversioned, no coreSnapshotJson, no mana/waypoints) loads and ticks cleanly', () => {
  const { m, e, validRaw } = setupSession();
  const v3 = JSON.parse(validRaw);
  // Strip v14.2-era optional fields to faithfully mirror commit 1516d58
  const legacyUnits = v3.units.map((u: any) => {
    const copy = { ...u };
    delete copy.mana;
    delete copy.maxMana;
    delete copy.castAnimTimer;
    delete copy.waypoints;
    delete copy.minionId;
    delete copy.dormant;
    return copy;
  });
  const historical = {
    resources: v3.resources,
    stats: v3.stats,
    equipment: { weapon: ITEM_CATALOG.runed_claymore, armor: null, relic: null },
    inventory: [ITEM_CATALOG.crown_plate],
    units: legacyUnits,
    buildings: v3.buildings,
    camera: v3.camera,
    tileUpdates: v3.tileUpdates,
  };
  m.setItem(MK, JSON.stringify(historical));

  assert.equal(e.loadGame('manual'), true, 'legitimate historical save must load');
  assert.equal(e.lastLoadFailure, null);
  assert.doesNotThrow(() => {
    for (let i = 0; i < 10; i++) e.update(0.05);
    e.getHudSnapshot();
  });
});

test('RA-11.4-03 loadGame(manual) explicitly informs user when manual slot is unavailable and autosave fallback is loaded', () => {
  const { m, e } = setupSession();
  // Create a valid autosave, then remove the manual save
  assert.equal(e.lifecycleAutosave(Date.now() + 10_000), true);
  assert.ok(m.getItem(AK));
  m.removeItem(MK);

  assert.equal(e.loadGame('manual'), true, 'established fallback to autosave preserved');
  assert.equal(
    e.bannerMessage,
    'Ручное сохранение недоступно — загружено автосохранение',
    'user must be explicitly informed that autosave was loaded instead of manual save'
  );

  // Also verify explicit notice when manual save exists but is corrupted
  m.setItem(MK, '{corrupted');
  assert.equal(e.loadGame('manual'), true);
  assert.equal(
    e.bannerMessage,
    'Ручное сохранение недоступно — загружено автосохранение'
  );
});

test('RA2-11.4-01 rejects malformed unit.waypoints (exact [null] patrol probe, non-array, malformed objects, non-finite coords)', () => {
  const { m, e, validRaw } = setupSession();
  const cases: Array<[string, (p: any) => void]> = [
    ['exact Carbon probe: patrol unit with waypoints=[null]', (p) => {
      const h = p.units.find((u: any) => u.id === 'u_hero');
      h.order = 'patrol';
      h.patrolLoop = true;
      h.targetX = h.x;
      h.targetY = h.y;
      h.waypoints = [null];
    }],
    ['waypoints is null', (p) => { p.units[0].waypoints = null; }],
    ['waypoints is non-array object', (p) => { p.units[0].waypoints = { x: 1, y: 2 }; }],
    ['waypoints is string', (p) => { p.units[0].waypoints = 'bad'; }],
    ['waypoints contains empty object', (p) => { p.units[0].waypoints = [{}]; }],
    ['waypoints missing y coordinate', (p) => { p.units[0].waypoints = [{ x: 10 }]; }],
    ['waypoints non-finite x (null from JSON NaN/Infinity)', (p) => { p.units[0].waypoints = [{ x: null, y: 10 }]; }],
    ['waypoints non-numeric y', (p) => { p.units[0].waypoints = [{ x: 10, y: '12' }]; }],
    ['waypoints valid entry followed by null', (p) => { p.units[0].waypoints = [{ x: 10, y: 10 }, null]; }],
  ];

  for (const [label, mutate] of cases) {
    const payload = JSON.parse(validRaw);
    mutate(payload);
    assertRejectedBeforeActivation(e, m, payload, label);
  }
});

test('RA2-11.4-01 valid patrol unit.waypoints loads cleanly and advances without error', () => {
  const { m, e, validRaw } = setupSession();
  const payload = JSON.parse(validRaw);
  const hero = payload.units.find((u: any) => u.id === 'u_hero');
  hero.order = 'patrol';
  hero.patrolLoop = true;
  hero.targetX = hero.x;
  hero.targetY = hero.y;
  hero.waypoints = [
    { x: hero.x, y: hero.y },
    { x: hero.x + 2, y: hero.y },
  ];
  m.setItem(MK, JSON.stringify(payload));

  assert.equal(e.loadGame('manual'), true, 'valid patrol waypoints must load');
  assert.equal(e.lastLoadFailure, null);
  assert.doesNotThrow(() => {
    for (let i = 0; i < 10; i++) e.update(0.05);
  });
  const loadedHero = e.getHero()!;
  assert.equal(loadedHero.order, 'patrol');
  assert.equal(loadedHero.waypoints?.length, 2);
});
