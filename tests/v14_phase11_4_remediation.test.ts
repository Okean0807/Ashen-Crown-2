import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

import { DiagnosticsOverlay } from '../src/components/DiagnosticsOverlay';
import { CoreGameBridge } from '../src/game/coreBridge';
import { GameEngine } from '../src/game/engine';
import {
  buildRuntimeDiagnosticsSnapshot,
  createInitialRendererStatus,
  formatGpuRendererLabel,
  markRendererContextLost,
  markRendererContextRestored,
  markRendererInitFailed,
  markRendererInitialized,
  markRendererRenderError,
} from '../src/game/runtimeDiagnostics';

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

function install(): MemStorage {
  const m = new MemStorage();
  (globalThis as any).localStorage = m;
  return m;
}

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

function makeDivergedSession(): { m: MemStorage; e: GameEngine; validRaw: string } {
  const m = install();
  const e = new GameEngine();
  e.screen = 'PLAYING';
  assert.equal(e.saveGame('manual'), true);
  const validRaw = m.getItem(MK)!;
  e.resources.gold = 9876;
  e.camera.x += 17;
  e.core.pushCombatLog('Active log entry', 'hit');
  (e as any).unitPaths.set('u_hero', [{ x: 3, y: 4 }]);
  return { m, e, validRaw };
}

// ---------- FA-11.4-01: Outer Save-Wrapper Validation ----------

test('FA-11.4-01 rejects missing coreSnapshotJson on v3 save and preserves active campaign + stored save', () => {
  const { m, e, validRaw } = makeDivergedSession();
  const payload = JSON.parse(validRaw);
  delete payload.coreSnapshotJson;
  const badRaw = JSON.stringify(payload);
  m.setItem(MK, badRaw);

  const before = fullFingerprint(e);
  const prevCore = e.core;
  assert.equal(e.loadGame('manual'), false);
  assert.equal(e.lastLoadFailure, 'invalid_snapshot');
  assert.equal(fullFingerprint(e), before);
  assert.equal(e.core, prevCore);
  assert.equal(m.getItem(MK), badRaw, 'stored save must not be erased or overwritten');
});

test('FA-11.4-01 rejects empty units, missing Avatar, invalid resources/stats/equipment/inventory/camera/ids', () => {
  const { m, e, validRaw } = makeDivergedSession();
  const before = fullFingerprint(e);

  const mutations: Array<[string, (p: any) => void]> = [
    ['empty units', (p) => { p.units = []; }],
    ['missing Avatar (u_hero)', (p) => { p.units = p.units.filter((u: any) => u.id !== 'u_hero'); }],
    ['duplicate unit id', (p) => { p.units.push({ ...p.units[0] }); }],
    ['invalid unit reference (bad maxHp)', (p) => { p.units[0].maxHp = 0; }],
    ['invalid building reference (duplicate id)', (p) => { if (p.buildings.length > 0) p.buildings.push({ ...p.buildings[0] }); else p.buildings = [{ id: 'b1', faction: 'bad' }]; }],
    ['invalid building faction', (p) => { p.buildings = [{ id: 'b_bad', faction: 'alien', type: 'tower', gx: 1, gy: 1, size: 1, hp: 10, maxHp: 10 }]; }],
    ['non-object resources', (p) => { p.resources = 'broken'; }],
    ['NaN resources', (p) => { p.resources = { gold: null, wood: 10, stone: 10 }; }],
    ['non-object stats', (p) => { p.stats = null; }],
    ['non-object equipment', (p) => { p.equipment = []; }],
    ['malformed equipment item', (p) => { p.equipment = { weapon: { bad: true }, armor: null, relic: null }; }],
    ['non-array inventory', (p) => { p.inventory = {}; }],
    ['invalid camera (null)', (p) => { p.camera = null; }],
    ['invalid camera (zero zoom)', (p) => { p.camera = { x: 0, y: 0, zoom: 0 }; }],
    ['missing required fields ({})', (p) => { for (const k of Object.keys(p)) delete p[k]; }],
  ];

  for (const [label, mutate] of mutations) {
    const p = JSON.parse(validRaw);
    mutate(p);
    m.setItem(MK, JSON.stringify(p));
    assert.equal(e.loadGame('manual'), false, `must reject: ${label}`);
    assert.equal(e.lastLoadFailure, 'invalid_snapshot', `failure code for: ${label}`);
    assert.equal(fullFingerprint(e), before, `active campaign preserved for: ${label}`);
  }
});

test('FA-11.4-01 accepts legitimate historical pre-v14.2 save (unversioned, no coreSnapshotJson) and valid current v3 save', () => {
  const { m, e, validRaw } = makeDivergedSession();

  // Historical pre-v14.2 format (commit 1516d58): no saveFormatVersion, no coreSnapshotJson, full outer entities
  const v3 = JSON.parse(validRaw);
  const historical = {
    resources: v3.resources,
    stats: v3.stats,
    equipment: v3.equipment,
    inventory: v3.inventory,
    units: v3.units,
    buildings: v3.buildings,
    camera: v3.camera,
    tileUpdates: v3.tileUpdates,
  };
  m.setItem(MK, JSON.stringify(historical));
  assert.equal(e.loadGame('manual'), true, 'legitimate historical save must load');
  assert.equal(e.lastLoadFailure, null);
  assert.ok(e.getHero(), 'Avatar must be present after historical load');

  // Valid current v3 save
  m.setItem(MK, validRaw);
  assert.equal(e.loadGame('manual'), true, 'valid current v3 save must load');
  assert.equal(e.lastLoadFailure, null);
});

// ---------- FA-11.4-02: Staged Transactional Loading ----------

test('FA-11.4-02 staged load preserves complete active state and object identity on world-gen, camera, avatar-sync, and fog throws', () => {
  const { e } = makeDivergedSession();
  const before = fullFingerprint(e);
  const prevCore = e.core;

  // 1. World restoration throws
  const origGen = (e as any).generateLoadWorld;
  (e as any).generateLoadWorld = () => { throw new Error('world gen boom'); };
  assert.equal(e.loadGame('manual'), false);
  assert.equal(e.lastLoadFailure, 'load_failed');
  assert.equal(e.core, prevCore);
  assert.equal(fullFingerprint(e), before);
  (e as any).generateLoadWorld = origGen;

  // 2. Camera clamping throws
  const origClamp = e.clampCamera.bind(e);
  e.clampCamera = () => { throw new Error('camera boom'); };
  assert.equal(e.loadGame('manual'), false);
  assert.equal(e.lastLoadFailure, 'load_failed');
  assert.equal(e.core, prevCore);
  assert.equal(fullFingerprint(e), before);
  e.clampCamera = origClamp;

  // 3. Avatar sync throws on staged bridge
  (e as any).createStagingCoreBridge = () => {
    const staged = new CoreGameBridge();
    staged.syncAvatarToSceneUnit = () => { throw new Error('avatar sync boom'); };
    return staged;
  };
  assert.equal(e.loadGame('manual'), false);
  assert.equal(e.lastLoadFailure, 'load_failed');
  assert.equal(e.core, prevCore);
  assert.equal(fullFingerprint(e), before);

  // 4. Fog sync throws late in staging
  (e as any).createStagingCoreBridge = () => {
    const staged = new CoreGameBridge();
    staged.syncFogOfWar = () => { throw new Error('fog boom'); };
    return staged;
  };
  assert.equal(e.loadGame('manual'), false);
  assert.equal(e.lastLoadFailure, 'load_failed');
  assert.equal(e.core, prevCore);
  assert.equal(fullFingerprint(e), before);
});

test('FA-11.4-02 successful staged activation preserves core.rendererMode and resets transient timers/modes', () => {
  const { e } = makeDivergedSession();
  e.core.rendererMode = 'canvas2d';
  (e as any).autoSaveTimer = 19.5;
  e.hitstopTimer = 0.4;
  e.hoverGrid = { gx: 2, gy: 3 };
  e.mobileMode = 'select_box';
  const prevCore = e.core;

  assert.equal(e.loadGame('manual'), true);
  assert.notEqual(e.core, prevCore);
  assert.equal(e.core.rendererMode, 'canvas2d', 'rendererMode must carry over to staged bridge');
  assert.equal((e as any).autoSaveTimer, 0);
  assert.equal(e.hitstopTimer, 0);
  assert.equal(e.hoverGrid, null);
  assert.equal(e.mobileMode, 'smart');
});

// ---------- FA-11.4-03: Non-Sticky Load Failure Classification ----------

test('FA-11.4-03 storage error does not leak into subsequent empty-storage load', () => {
  const m = install();
  const e = new GameEngine();
  e.screen = 'PLAYING';
  const origGet = m.getItem.bind(m);

  m.getItem = () => {
    const err = new Error('denied');
    err.name = 'SecurityError';
    throw err;
  };
  assert.equal(e.loadGame('manual'), false);
  assert.equal(e.lastLoadFailure, 'storage_unavailable');

  // Restore healthy but empty storage
  m.getItem = origGet;
  assert.equal(e.loadGame('manual'), false);
  assert.equal(e.lastLoadFailure, 'missing', 'must report missing, not stale storage_unavailable');
  assert.equal(e.bannerMessage, 'Сохранение не найдено');
});

// ---------- FA-11.4-04: Autosave Correctness ----------

test('FA-11.4-04 periodic 20s autosave respects active combat and does not spam error banners', () => {
  const m = install();
  const e = new GameEngine();
  e.screen = 'PLAYING';

  // Enter genuine combat
  (e as any).lastCombatTime = e.time;
  assert.equal(e.isPlayerInActiveCombat(), true);
  assert.equal(e.saveGame('auto'), false, 'direct saveGame(auto) must be blocked in active combat');
  (e as any).autoSaveTimer = 19.99;
  e.update(0.05);
  assert.equal(m.getItem(AK), null, 'periodic 20s autosave must not write during combat');

  // Exit combat, force quota error: no banner spam on background autosave
  (e as any).lastCombatTime = -999;
  assert.equal(e.isPlayerInActiveCombat(), false);
  e.bannerMessage = null;
  m.setItem = () => {
    const err = new Error('quota');
    err.name = 'QuotaExceededError';
    throw err;
  };
  (e as any).autoSaveTimer = 19.99;
  e.update(0.05);
  assert.equal(e.lastSaveError, 'quota_exceeded');
  assert.equal(e.bannerMessage, null, 'periodic background autosave failure must not pop red banner');
});

test('FA-11.4-04 manual load still loads manual slot even after newer lifecycle autosave', () => {
  const m = install();
  const e = new GameEngine();
  e.screen = 'PLAYING';
  e.resources.gold = 321;
  assert.equal(e.saveGame('manual'), true);
  const manualRaw = m.getItem(MK)!;

  // Progress further and trigger lifecycle autosave with newer timestamp
  e.resources.gold = 654;
  assert.equal(e.lifecycleAutosave(Date.now() + 10_000), true);
  assert.equal(m.getItem(MK), manualRaw, 'manual slot must stay byte-identical');
  assert.ok(m.getItem(AK), 'autosave slot must be populated');

  // Pause menu "Загрузить" calls loadGame('manual')
  assert.equal(e.loadGame('manual'), true);
  assert.equal(e.resources.gold, 321, 'manual load must restore manual save, not newer lifecycle autosave');

  // Verify App.tsx PauseModal uses loadGame('manual')
  const app = readFileSync('src/App.tsx', 'utf8');
  assert.match(app, /onLoad=\{\(\) => \{[\s\S]{0,120}loadGame\('manual'\)/);
});

// ---------- FA-11.4-05 & FA-11.4-06: Diagnostics State Synchronization & WebGL Resource Retention ----------

test('FA-11.4-05 all 6 renderer states produce internally consistent diagnostics snapshots and rendered markup', () => {
  const baseMetrics = {
    fps: 60,
    frameMs: 16.6,
    viewportWidth: 360,
    viewportHeight: 800,
    canvasWidth: 540,
    canvasHeight: 1200,
    devicePixelRatio: 2,
    fallbackDpr: 1.5,
    units: 4,
    buildings: 2,
    projectiles: 0,
    particles: 0,
    errors: [] as string[],
  };

  // 1. Normal WebGL2
  const s1 = createInitialRendererStatus();
  const info3D = {
    webglState: 'OK (WebGL2)' as const,
    gpuRenderer: 'ANGLE (Test GPU)',
    isSoftwareGl: false,
    effectiveDpr: 1.25,
    drawCalls: 42,
    triangles: 12000,
    sceneMeshes3D: 30,
  };
  markRendererInitialized(s1, info3D);
  const snap1 = buildRuntimeDiagnosticsSnapshot(s1, info3D, baseMetrics);
  assert.equal(snap1.renderer, 'WebGL (Three.js)');
  assert.equal(snap1.webglState, 'OK (WebGL2)');
  assert.equal(snap1.rendererInit, 'INITIALIZED');
  assert.equal(snap1.contextStatus, 'OK');
  assert.equal(snap1.fallback2d, 'INACTIVE');
  assert.equal(snap1.gameObjects.drawCalls, 42);

  // 2. Init failed 2D fallback (distinct from runtime fallback)
  const s2 = createInitialRendererStatus();
  markRendererInitFailed(s2);
  const snap2 = buildRuntimeDiagnosticsSnapshot(s2, null, baseMetrics);
  assert.equal(snap2.renderer, '2D (Canvas fallback)');
  assert.equal(snap2.webglState, 'UNAVAILABLE');
  assert.equal(snap2.rendererInit, 'FAILED');
  assert.equal(snap2.contextStatus, 'UNAVAILABLE');
  assert.equal(snap2.fallback2d, 'ACTIVE');

  // 3. Runtime render exception (Context must NOT stay OK!)
  const s3 = createInitialRendererStatus();
  markRendererInitialized(s3, info3D);
  markRendererRenderError(s3);
  const snap3 = buildRuntimeDiagnosticsSnapshot(s3, null, baseMetrics);
  assert.equal(snap3.renderer, '2D (Canvas fallback)');
  assert.equal(snap3.webglState, 'RENDER ERROR');
  assert.equal(snap3.rendererInit, 'FALLBACK_2D');
  assert.equal(snap3.contextStatus, 'RENDER_ERROR');
  assert.notEqual(snap3.contextStatus, 'OK');
  assert.equal(snap3.fallback2d, 'ACTIVE');

  // 4. WebGL context lost (visible even when info3D === null)
  const s4 = createInitialRendererStatus();
  markRendererInitialized(s4, info3D);
  markRendererContextLost(s4);
  const snap4 = buildRuntimeDiagnosticsSnapshot(s4, null, baseMetrics);
  assert.equal(snap4.webglState, 'CONTEXT LOST');
  assert.equal(snap4.contextStatus, 'CONTEXT_LOST');
  assert.equal(snap4.fallback2d, 'ACTIVE');
  assert.equal(snap4.webglVersion, 'WebGL2', 'last known WebGL version preserved');

  // 5. WebGL context restored while staying on 2D (allow3D MUST be false)
  const restored = markRendererContextRestored(s4);
  assert.equal(restored.allow3D, false);
  const snap5 = buildRuntimeDiagnosticsSnapshot(s4, null, baseMetrics);
  assert.equal(snap5.contextStatus, 'RESTORED_STAY_2D');
  assert.equal(snap5.fallback2d, 'ACTIVE');
  assert.equal(snap5.renderer, '2D (Canvas fallback)');

  // 6. Missing GPU information (never fabricated)
  assert.equal(formatGpuRendererLabel(''), 'Unknown / Not exposed');
  assert.equal(formatGpuRendererLabel('   '), 'Unknown / Not exposed');
  const html = renderToStaticMarkup(
    React.createElement(DiagnosticsOverlay, { data: snap2, onClose: () => {} })
  );
  assert.match(html, />Unknown \/ Not exposed<\/dd>/);
});

test('FA-11.4-06 IsoWorldRenderer3D avoids preventDefault on context loss, has idempotent dispose, and App disposes on fallback', () => {
  const r = readFileSync('src/game/isoRenderer3D.ts', 'utf8');
  const codeOnly = r.replace(/\/\/[^\n]*/g, '');
  assert.doesNotMatch(codeOnly, /onContextLostHandler[\s\S]{0,160}preventDefault\(\)/);
  assert.match(r, /public dispose\(\): void \{\s*if \(this\.disposed\) return;/);

  const app = readFileSync('src/App.tsx', 'utf8');
  assert.match(app, /onContextLost:[\s\S]{0,450}renderer3DRef\.current\.dispose\(\)/);
  assert.match(app, /onContextRestored:[\s\S]{0,300}markRendererContextRestored/);
  assert.match(app, /use3DRef\.current = allow3D/);
});
