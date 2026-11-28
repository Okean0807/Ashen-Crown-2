import test from 'node:test';
import assert from 'node:assert/strict';

import { CoreGameBridge } from '../src/game/coreBridge';
import { GameEngine } from '../src/game/engine';
import { computeSnapshotChecksum } from '../src/core/inventoryAndSave';

class MemStorage {
  data = new Map<string, string>();
  getItem(k: string) { return this.data.has(k) ? this.data.get(k)! : null; }
  setItem(k: string, v: string) { this.data.set(k, v); }
  removeItem(k: string) { this.data.delete(k); }
}
const install = () => { const m = new MemStorage(); (globalThis as any).localStorage = m; return m; };

const EXCLUDED = new Set(['lastLoadFailure', 'lastSaveError', 'bannerMessage', 'bannerTimer', 'lastLifecycleAutosaveMs', 'lastAutoSaveNotifiedError']);
const replacer = (_k: string, v: unknown) =>
  v instanceof Set ? { __set: [...v] } : v instanceof Map ? { __map: [...v] } : v;

/** Deep fingerprint of EVERY own property of the active campaign (engine + core bridge). */
function fingerprint(e: GameEngine): string {
  const eng: Record<string, unknown> = {};
  for (const k of Object.keys(e).sort()) {
    if (k === 'core' || EXCLUDED.has(k)) continue;
    if (typeof (e as any)[k] === 'function') continue;
    eng[k] = (e as any)[k];
  }
  const core: Record<string, unknown> = {};
  for (const k of Object.keys(e.core).sort()) {
    if (typeof (e.core as any)[k] === 'function') continue;
    core[k] = (e.core as any)[k];
  }
  return JSON.stringify({ eng, core }, replacer);
}

function playingWithProgress(): { e: GameEngine; m: MemStorage } {
  const m = install();
  const e = new GameEngine();
  e.screen = 'PLAYING';
  assert.equal(e.saveGame('manual'), true);
  // Diverge active state from stored save, including combatLog, event seqs, and nested mutable objects
  e.resources.gold = 777;
  e.camera.x += 5;
  e.core.activeFormation = 'line';
  e.core.pushCombatLog('Active campaign combat log entry', 'hit');
  (e.core as any).deathEventSeq = 4;
  (e.core as any).worldInteractSeq = 7;
  e.selectedUnitIds = new Set(['u_hero']);
  (e as any).unitPaths.set('u_hero', [{ x: 1, y: 2 }]);
  e.time = 42.5;
  e.mobileMode = 'select_box';
  return { e, m };
}

function assertFailedLoadIsInvisible(e: GameEngine, before: string, reason?: string) {
  const prevCore = e.core;
  const prevUnits = e.units;
  const prevTiles = e.tiles;
  const prevCamera = e.camera;
  const prevLog = e.core.combatLog;
  assert.equal(e.loadGame('manual'), false);
  if (reason) assert.equal(e.lastLoadFailure, reason);
  assert.equal(fingerprint(e), before, 'complete active campaign must be unchanged');
  assert.equal(e.core, prevCore, 'active CoreGameBridge identity preserved');
  assert.equal(e.units, prevUnits, 'active units identity preserved');
  assert.equal(e.tiles, prevTiles, 'active tiles identity preserved');
  assert.equal(e.camera, prevCamera, 'active camera identity preserved');
  assert.equal(e.core.combatLog, prevLog, 'active combatLog identity preserved');
}

test('F1 validateCoreSnapshotJson is read-only (valid and invalid inputs)', () => {
  const { e } = playingWithProgress();
  const good = e.core.exportCoreSnapshotJson();
  const before = fingerprint(e);
  assert.equal(e.core.validateCoreSnapshotJson(good).ok, true);
  assert.equal(e.core.validateCoreSnapshotJson('{bad').ok, false);
  assert.equal(e.core.validateCoreSnapshotJson('{}').ok, false);
  assert.equal(fingerprint(e), before);
});

test('F2 malformed / checksum / version snapshots rejected before any mutation', () => {
  const { e, m } = playingWithProgress();
  const before = fingerprint(e);
  const good = JSON.parse(m.getItem('ashen_crown_save_v1')!);
  const snap = JSON.parse(good.coreSnapshotJson);
  const put = (core: unknown) =>
    m.setItem('ashen_crown_save_v1', JSON.stringify({ ...good, coreSnapshotJson: typeof core === 'string' ? core : JSON.stringify(core) }));

  put('{truncated');
  assertFailedLoadIsInvisible(e, before, 'invalid_snapshot');
  put({ ...snap, campaign: undefined });
  assertFailedLoadIsInvisible(e, before, 'invalid_snapshot');
  put({ ...snap, checksum: 'bad' });
  assertFailedLoadIsInvisible(e, before, 'invalid_snapshot');

  // newer snapshot version with a VALID checksum -> unsupported_version
  const { checksum: _c, ...rest } = snap;
  const newer = { ...rest, saveFormatVersion: 999 };
  put({ ...newer, checksum: computeSnapshotChecksum(newer as any) });
  assertFailedLoadIsInvisible(e, before, 'unsupported_version');

  // stored entry itself never erased
  assert.ok(m.getItem('ashen_crown_save_v1'));
});

test('F3 failure DURING staged import (returns false) leaves active campaign completely untouched', () => {
  const { e } = playingWithProgress();
  const before = fingerprint(e);
  (e as any).createStagingCoreBridge = () => {
    const staged = new CoreGameBridge();
    staged.importCoreSnapshotJson = () => false;
    return staged;
  };
  assertFailedLoadIsInvisible(e, before, 'invalid_snapshot');
});

test('F4 exception thrown inside staged import leaves active campaign completely untouched', () => {
  const { e } = playingWithProgress();
  const before = fingerprint(e);
  (e as any).createStagingCoreBridge = () => {
    const staged = new CoreGameBridge();
    staged.importCoreSnapshotJson = () => { throw new Error('import boom'); };
    return staged;
  };
  assertFailedLoadIsInvisible(e, before, 'load_failed');
});

test('F5 exception thrown late in staging (syncSelection throws) leaves active campaign untouched', () => {
  const { e } = playingWithProgress();
  const before = fingerprint(e);
  (e as any).createStagingCoreBridge = () => {
    const staged = new CoreGameBridge();
    staged.syncSelection = () => { throw new Error('late boom'); };
    return staged;
  };
  assertFailedLoadIsInvisible(e, before, 'load_failed');
});

test('F6 malformed tileUpdates entry (null) is rejected before staging and preserves active campaign', () => {
  const { e, m } = playingWithProgress();
  const before = fingerprint(e);
  const good = JSON.parse(m.getItem('ashen_crown_save_v1')!);
  good.tileUpdates = [null];
  m.setItem('ashen_crown_save_v1', JSON.stringify(good));
  assertFailedLoadIsInvisible(e, before, 'invalid_snapshot');
});

test('F7 save without camera block: failed staged load does not clamp/mutate live camera', () => {
  const { e, m } = playingWithProgress();
  const good = JSON.parse(m.getItem('ashen_crown_save_v1')!);
  delete good.camera;
  m.setItem('ashen_crown_save_v1', JSON.stringify(good));
  e.camera.x = 1e6; // out of bounds on purpose
  const before = fingerprint(e);
  (e as any).createStagingCoreBridge = () => {
    const staged = new CoreGameBridge();
    staged.syncSelection = () => { throw new Error('late boom'); };
    return staged;
  };
  assertFailedLoadIsInvisible(e, before, 'load_failed');
  assert.equal(e.camera.x, 1e6, 'live camera must not be clamped on failed load');
});

test('F8 successful staged load activates new CoreGameBridge and restores persisted state', () => {
  const { e } = playingWithProgress();
  const prevCore = e.core;
  assert.equal(e.loadGame('manual'), true);
  assert.notEqual(e.core, prevCore, 'staged CoreGameBridge must replace old bridge atomically');
  assert.equal(e.lastLoadFailure, null);
  assert.equal(e.screen, 'PLAYING');
  assert.equal(e.mobileMode, 'smart');
});

test('F9 lifecycle autosave never writes manual slot and never mutates gameplay state', () => {
  const { e, m } = playingWithProgress();
  const manualBefore = m.getItem('ashen_crown_save_v1');
  const before = fingerprint(e);
  assert.equal(e.lifecycleAutosave(1_000_000), true);
  assert.equal(m.getItem('ashen_crown_save_v1'), manualBefore, 'manual save byte-identical');
  assert.ok(m.getItem('ashen_crown_autosave_v1'));
  assert.equal(fingerprint(e), before, 'autosave must not alter active state');
  // PAUSED / TITLE / combat are all skipped
  e.screen = 'PAUSED';
  assert.equal(e.lifecycleAutosave(2_000_000), false);
  e.screen = 'PLAYING';
  (e as any).lastCombatTime = e.time; // genuine combat signal
  assert.equal(e.isPlayerInActiveCombat(), true);
  assert.equal(e.lifecycleAutosave(3_000_000), false);
});

test('F10 failed autosave write preserves previous autosave and manual save without spamming banners', () => {
  const { e, m } = playingWithProgress();
  e.lifecycleAutosave(1_000_000);
  const auto = m.getItem('ashen_crown_autosave_v1');
  const manual = m.getItem('ashen_crown_save_v1');
  e.bannerMessage = null;
  m.setItem = () => { const q = new Error('q'); q.name = 'QuotaExceededError'; throw q; };
  assert.equal(e.lifecycleAutosave(2_000_000), false);
  assert.equal(m.getItem('ashen_crown_autosave_v1'), auto);
  assert.equal(m.getItem('ashen_crown_save_v1'), manual);
  assert.equal(e.bannerMessage, null, 'background autosave failure must not pop a disruptive banner');
});
