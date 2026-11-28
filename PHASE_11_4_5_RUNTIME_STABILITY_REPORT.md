# Phase 11.4.5 — Runtime Stability

- New `src/game/interactionReset.ts` (`resetPointerInteractionState`) clears `pointersRef`, `pinchStateRef`, `suppressTapAfterPinchRef`, `dragStateRef`, `marqueeRef` (+ `keysHeldRef` optionally).
- `App.tsx` triggers: `blur`, `visibilitychange` (hidden), `pagehide`, `orientationchange`; canvas `onPointerCancel` / `onLostPointerCapture` → `handlePointerAbort` (aborts gesture **without** issuing a world click; before, `pointercancel` was handled as pointerup and could trigger a tap). After a normal pointerup the abort handler is a no-op.
- Listener lifecycle: all new listeners removed in effect cleanup. Renderer `dispose()` now also removes `webglcontextrestored`. RAF cancel/dispose existing paths verified by code review.
- Context loss: unchanged fallback to 2D. On `webglcontextrestored` the app **stays on 2D** and shows a diagnostic message (PMREM env, procedural textures and models are stale; in-place rebuild judged unsafe for this phase). Reload restores WebGL.
- State machine/core untouched. PAUSED/VICTORY/DEFEAT transitions: reviewed, no changes; no browser-level test run.

Validation: unit/static tests only. Physical touch devices **NOT_TESTED**.
