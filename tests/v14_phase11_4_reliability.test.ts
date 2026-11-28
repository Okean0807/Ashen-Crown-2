import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

import { DiagnosticsOverlay } from '../src/components/DiagnosticsOverlay';
import { GameEngine } from '../src/game/engine';
import {
  abortPointerGesture,
  attachWindowLifecycleHandlers,
  resetPointerInteractionState,
} from '../src/game/interactionReset';
import {
  buildRuntimeDiagnosticsSnapshot,
  createInitialRendererStatus,
  markRendererInitFailed,
} from '../src/game/runtimeDiagnostics';

class MemStorage {
  public data = new Map<string, string>();
  public failWith: (Error & { code?: number }) | null = null;
  getItem(k: string) {
    return this.data.has(k) ? this.data.get(k)! : null;
  }
  setItem(k: string, v: string) {
    if (this.failWith) throw this.failWith;
    this.data.set(k, v);
  }
  removeItem(k: string) {
    this.data.delete(k);
  }
}

function install(): MemStorage {
  const m = new MemStorage();
  (globalThis as any).localStorage = m;
  return m;
}
function quotaError() {
  const e = new Error('quota') as Error & { code?: number };
  e.name = 'QuotaExceededError';
  e.code = 22;
  return e;
}
function newPlaying(): GameEngine {
  const e = new GameEngine();
  e.screen = 'PLAYING';
  return e;
}

test('11.4.4 successful save writes manual slot and reports success', () => {
  const m = install();
  const e = newPlaying();
  assert.equal(e.saveGame('manual'), true);
  assert.ok(m.getItem('ashen_crown_save_v1'));
  assert.equal(e.lastSaveError, null);
  assert.equal(e.bannerMessage, 'Кампания сохранена');
});

test('11.4.4 quota error: failure, no success banner, previous save preserved', () => {
  const m = install();
  const e = newPlaying();
  assert.equal(e.saveGame('manual'), true);
  const before = m.getItem('ashen_crown_save_v1')!;
  m.failWith = quotaError();
  assert.equal(e.saveGame('manual'), false);
  assert.equal(e.lastSaveError, 'quota_exceeded');
  assert.notEqual(e.bannerMessage, 'Кампания сохранена');
  assert.match(e.bannerMessage ?? '', /переполнено/);
  assert.equal(m.getItem('ashen_crown_save_v1'), before);
});

test('11.4.4 generic write failure and unavailable storage are distinguished', () => {
  const m = install();
  const e = newPlaying();
  m.failWith = new Error('boom');
  assert.equal(e.saveGame('manual'), false);
  assert.equal(e.lastSaveError, 'write_failed');
  const sec = new Error('denied');
  sec.name = 'SecurityError';
  m.failWith = sec;
  assert.equal(e.saveGame('manual'), false);
  assert.equal(e.lastSaveError, 'storage_unavailable');
});

function expectFailedLoadPreservesState(mutate: (m: MemStorage, good: string) => void, reason: string) {
  const m = install();
  const e = newPlaying();
  e.saveGame('manual');
  const good = m.getItem('ashen_crown_save_v1')!;
  e.resources.gold = 4242 as any;
  const heroId = e.getHero()?.id;
  mutate(m, good);
  const ok = e.loadGame('manual');
  assert.equal(ok, false);
  assert.equal(e.lastLoadFailure, reason);
  assert.equal((e.resources as any).gold, 4242, 'active campaign preserved');
  assert.equal(e.getHero()?.id, heroId);
  assert.equal(e.screen, 'PLAYING');
}

test('11.4.4 missing save preserves active state', () => {
  expectFailedLoadPreservesState((m) => m.removeItem('ashen_crown_save_v1'), 'missing');
});
test('11.4.4 invalid JSON preserves active state and does not erase save', () => {
  expectFailedLoadPreservesState((m) => m.setItem('ashen_crown_save_v1', '{not json'), 'invalid_json');
});
test('11.4.4 checksum mismatch preserves active state', () => {
  expectFailedLoadPreservesState((m, good) => {
    const d = JSON.parse(good);
    const snap = JSON.parse(d.coreSnapshotJson);
    snap.checksum = 'deadbeef';
    d.coreSnapshotJson = JSON.stringify(snap);
    m.setItem('ashen_crown_save_v1', JSON.stringify(d));
  }, 'invalid_snapshot');
});
test('11.4.4 unsupported wrapper version preserves active state', () => {
  expectFailedLoadPreservesState((m, good) => {
    const d = JSON.parse(good);
    d.saveFormatVersion = 999;
    m.setItem('ashen_crown_save_v1', JSON.stringify(d));
  }, 'unsupported_version');
});
test('11.4.4 malformed units array preserves active state', () => {
  expectFailedLoadPreservesState((m, good) => {
    const d = JSON.parse(good);
    d.units = 'oops';
    m.setItem('ashen_crown_save_v1', JSON.stringify(d));
  }, 'invalid_snapshot');
});
test('11.4.4 failed load never deletes the stored entry', () => {
  const m = install();
  const e = newPlaying();
  m.setItem('ashen_crown_save_v1', '{bad');
  e.loadGame('manual');
  assert.equal(m.getItem('ashen_crown_save_v1'), '{bad');
});
test('11.4.4 valid save round-trips', () => {
  const m = install();
  const e = newPlaying();
  e.saveGame('manual');
  assert.ok(m.getItem('ashen_crown_save_v1'));
  e.screen = 'PAUSED';
  assert.equal(e.loadGame('manual'), true);
  assert.equal(e.screen, 'PLAYING');
  assert.equal(e.lastLoadFailure, null);
});

test('11.4.4 lifecycle autosave: auto slot only, throttled, PLAYING only', () => {
  const m = install();
  const e = new GameEngine();
  e.screen = 'TITLE';
  assert.equal(e.lifecycleAutosave(100000), false);
  e.screen = 'PLAYING';
  assert.equal(e.lifecycleAutosave(100000), true);
  assert.ok(m.getItem('ashen_crown_autosave_v1'));
  assert.equal(m.getItem('ashen_crown_save_v1'), null, 'manual slot untouched');
  assert.equal(e.lifecycleAutosave(101000), false, 'throttled');
  assert.equal(e.lifecycleAutosave(106000), true);
});

test('11.4.4 lifecycle autosave blocked during active combat (§341.6)', () => {
  const m = install();
  const e = newPlaying();
  (e as any).isPlayerInActiveCombat = () => true;
  assert.equal(e.lifecycleAutosave(500000), false);
  assert.equal(m.getItem('ashen_crown_autosave_v1'), null);
});

test('11.4.5 resetPointerInteractionState clears all stale gesture state', () => {
  const refs = {
    pointers: { current: new Map<number, unknown>([[1, {}], [2, {}]]) },
    pinch: { current: { active: true } },
    suppressTapAfterPinch: { current: true },
    drag: { current: { active: true } },
    marquee: { current: { x0: 0 } as unknown },
    keysHeld: { current: new Set(['KeyW']) },
  };
  resetPointerInteractionState(refs, false);
  assert.equal(refs.pointers.current.size, 0);
  assert.equal(refs.pinch.current.active, false);
  assert.equal(refs.suppressTapAfterPinch.current, false);
  assert.equal(refs.drag.current.active, false);
  assert.equal(refs.marquee.current, null);
  assert.equal(refs.keysHeld.current.size, 1);
  resetPointerInteractionState(refs, true);
  assert.equal(refs.keysHeld.current.size, 0);
});

test('11.4.5 behavioral lifecycle & abort wiring: EventTarget blur/visibility/pagehide/orientation + listener cleanup', () => {
  const win = new EventTarget();
  const docTarget = new EventTarget() as EventTarget & { visibilityState: string };
  docTarget.visibilityState = 'visible';

  const refs = {
    pointers: { current: new Map<number, unknown>([[1, {}], [2, {}]]) },
    pinch: { current: { active: true } },
    suppressTapAfterPinch: { current: true },
    drag: { current: { active: true } },
    marquee: { current: { x0: 0 } as unknown },
    keysHeld: { current: new Set(['KeyW']) },
  };
  let autosaveCalls = 0;

  const detach = attachWindowLifecycleHandlers({
    win,
    doc: docTarget,
    refs,
    onBackgroundAutosave: () => {
      autosaveCalls += 1;
    },
    now: () => 12345,
  });

  // blur clears gestures + keys
  win.dispatchEvent(new Event('blur'));
  assert.equal(refs.pointers.current.size, 0);
  assert.equal(refs.pinch.current.active, false);
  assert.equal(refs.suppressTapAfterPinch.current, false);
  assert.equal(refs.drag.current.active, false);
  assert.equal(refs.marquee.current, null);
  assert.equal(refs.keysHeld.current.size, 0);

  // visibilitychange(hidden) clears gestures + keys and triggers autosave
  refs.pointers.current.set(1, {});
  refs.keysHeld.current.add('KeyA');
  docTarget.visibilityState = 'hidden';
  docTarget.dispatchEvent(new Event('visibilitychange'));
  assert.equal(refs.pointers.current.size, 0);
  assert.equal(refs.keysHeld.current.size, 0);
  assert.equal(autosaveCalls, 1);

  // orientationchange clears gestures without clearing keys
  refs.pointers.current.set(2, {});
  refs.pinch.current.active = true;
  refs.keysHeld.current.add('KeyD');
  win.dispatchEvent(new Event('orientationchange'));
  assert.equal(refs.pointers.current.size, 0);
  assert.equal(refs.pinch.current.active, false);
  assert.equal(refs.keysHeld.current.size, 1);

  // abortPointerGesture aborts tracked pointer and is no-op for untracked
  refs.pointers.current.set(9, {});
  refs.drag.current.active = true;
  assert.equal(abortPointerGesture(9, refs), true);
  assert.equal(refs.pointers.current.size, 0);
  assert.equal(refs.drag.current.active, false);
  assert.equal(abortPointerGesture(9, refs), false);

  // cleanup detaches all listeners
  detach();
  refs.pointers.current.set(5, {});
  win.dispatchEvent(new Event('blur'));
  assert.equal(refs.pointers.current.size, 1, 'detached blur listener must not fire');

  // Verify App.tsx wires attachWindowLifecycleHandlers, handlePointerAbort, and renderer removes context listeners
  const app = readFileSync('src/App.tsx', 'utf8');
  assert.match(app, /attachWindowLifecycleHandlers\(/);
  assert.match(app, /onPointerCancel=\{handlePointerAbort\}/);
  assert.match(app, /onLostPointerCapture=\{handlePointerAbort\}/);
  const r = readFileSync('src/game/isoRenderer3D.ts', 'utf8');
  assert.match(r, /addEventListener\('webglcontextrestored'/);
  assert.match(r, /removeEventListener\('webglcontextrestored'/);
  assert.match(r, /removeEventListener\('webglcontextlost'/);
});

test('11.4.1 diagnostics overlay rendered DOM contract: honest GPU text, non-intercepting, no network', () => {
  const status = createInitialRendererStatus();
  markRendererInitFailed(status);
  const snap = buildRuntimeDiagnosticsSnapshot(status, null, {
    fps: 60,
    frameMs: 16.6,
    viewportWidth: 360,
    viewportHeight: 800,
    canvasWidth: 540,
    canvasHeight: 1200,
    devicePixelRatio: 2,
    fallbackDpr: 1.5,
    units: 5,
    buildings: 3,
    projectiles: 0,
    particles: 0,
    errors: [],
  });

  const html = renderToStaticMarkup(
    React.createElement(DiagnosticsOverlay, { data: snap, onClose: () => {} })
  );
  assert.match(html, />Unknown \/ Not exposed<\/dd>/, 'visible GPU cell must render Unknown / Not exposed');
  assert.match(html, /pointer-events-none/);
  assert.match(html, /pointer-events-auto/);
  assert.match(html, /Диагностика 11\.4/);
  assert.match(html, /DC: N\/A/);
  assert.match(html, /Tri: N\/A/);

  const o = readFileSync('src/components/DiagnosticsOverlay.tsx', 'utf8');
  assert.doesNotMatch(o, /fetch\(|XMLHttpRequest|sendBeacon|WebSocket/);
  const app = readFileSync('src/App.tsx', 'utf8');
  assert.match(app, /diag'\) === '1'/);
});
