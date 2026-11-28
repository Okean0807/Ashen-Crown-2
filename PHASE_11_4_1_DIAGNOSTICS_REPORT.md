# Phase 11.4.1 — Mobile Runtime Diagnostics

Branch `feature/phase-11.4-reliability` (base `a251cfae`).

## Changes
- `src/components/DiagnosticsOverlay.tsx`: new rows WebGL version, Init status (`INITIALIZED|FALLBACK_2D|FAILED`), Context status (`OK|CONTEXT_LOST|RESTORED_STAY_2D|UNAVAILABLE`), 2D fallback (`ACTIVE|INACTIVE`). GPU row always shown; `Unknown / Not exposed` when `WEBGL_debug_renderer_info` is unavailable (never fabricated). `DC`/`Tri` show `N/A` in 2D mode.
- `src/App.tsx`: snapshot populated with the new fields (`contextStatusRef`, `rendererInitFailedRef`).
- Preserved: `?diag=1`, hidden by default, container `pointer-events-none`, Hide button `pointer-events-auto`, no network requests, no personal data.

## Validation
Automated: contract test in `tests/v14_phase11_4_reliability.test.ts` (static source assertions). Physical Android: **NOT_TESTED**. Real-browser Playwright run: **NOT_RUN** in this phase.
