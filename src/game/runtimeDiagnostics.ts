import type { RuntimeDiagnosticsSnapshot } from '../components/DiagnosticsOverlay';

export type RendererPhase =
  | 'initializing'
  | 'webgl_active'
  | 'init_failed_2d'
  | 'render_error_2d'
  | 'context_lost_2d'
  | 'context_restored_stay_2d';

export interface RendererDiagnosticInfo3D {
  webglState: 'OK (WebGL2)' | 'OK (WebGL1)' | 'CONTEXT LOST';
  gpuRenderer: string;
  isSoftwareGl: boolean;
  effectiveDpr: number;
  drawCalls: number;
  triangles: number;
  sceneMeshes3D: number;
}

/**
 * Single authoritative renderer runtime status (FA-11.4-05).
 * Prevents contradictory diagnostics states (such as Context: OK with 2D fallback active).
 */
export interface RendererRuntimeStatus {
  phase: RendererPhase;
  lastWebglVersion: 'WebGL2' | 'WebGL1' | 'Unavailable';
  lastGpuRenderer: string;
  lastIsSoftwareGl: boolean;
}

export function createInitialRendererStatus(): RendererRuntimeStatus {
  return {
    phase: 'initializing',
    lastWebglVersion: 'Unavailable',
    lastGpuRenderer: '',
    lastIsSoftwareGl: false,
  };
}

export function markRendererInitialized(
  status: RendererRuntimeStatus,
  info3D: Pick<RendererDiagnosticInfo3D, 'webglState' | 'gpuRenderer' | 'isSoftwareGl'> | null
): void {
  status.phase = 'webgl_active';
  if (info3D) {
    status.lastWebglVersion =
      info3D.webglState === 'OK (WebGL1)'
        ? 'WebGL1'
        : info3D.webglState === 'OK (WebGL2)'
          ? 'WebGL2'
          : 'Unavailable';
    status.lastGpuRenderer = info3D.gpuRenderer;
    status.lastIsSoftwareGl = info3D.isSoftwareGl;
  }
}

export function markRendererInitFailed(status: RendererRuntimeStatus): void {
  status.phase = 'init_failed_2d';
  status.lastWebglVersion = 'Unavailable';
  status.lastGpuRenderer = '';
  status.lastIsSoftwareGl = false;
}

export function markRendererRenderError(status: RendererRuntimeStatus): void {
  status.phase = 'render_error_2d';
}

export function markRendererContextLost(status: RendererRuntimeStatus): void {
  status.phase = 'context_lost_2d';
}

/**
 * Marks WebGL context restoration while explicitly enforcing controlled 2D fallback (allow3D = false).
 */
export function markRendererContextRestored(status: RendererRuntimeStatus): {
  allow3D: false;
} {
  status.phase = 'context_restored_stay_2d';
  return { allow3D: false };
}

export function formatGpuRendererLabel(gpuRenderer: string): string {
  return gpuRenderer && gpuRenderer.trim().length > 0
    ? gpuRenderer.trim()
    : 'Unknown / Not exposed';
}

export interface DiagnosticsFrameMetrics {
  fps: number;
  frameMs: number;
  viewportWidth: number;
  viewportHeight: number;
  canvasWidth: number;
  canvasHeight: number;
  devicePixelRatio: number;
  fallbackDpr: number;
  units: number;
  buildings: number;
  projectiles: number;
  particles: number;
  errors: string[];
}

export function buildRuntimeDiagnosticsSnapshot(
  status: RendererRuntimeStatus,
  info3D: RendererDiagnosticInfo3D | null,
  metrics: DiagnosticsFrameMetrics
): RuntimeDiagnosticsSnapshot {
  const is3D = status.phase === 'webgl_active' && info3D !== null;

  if (is3D && info3D) {
    status.lastWebglVersion =
      info3D.webglState === 'OK (WebGL1)'
        ? 'WebGL1'
        : info3D.webglState === 'OK (WebGL2)'
          ? 'WebGL2'
          : status.lastWebglVersion;
    if (info3D.gpuRenderer) {
      status.lastGpuRenderer = info3D.gpuRenderer;
    }
    status.lastIsSoftwareGl = info3D.isSoftwareGl;
  }

  let webglState: RuntimeDiagnosticsSnapshot['webglState'];
  let rendererInit: RuntimeDiagnosticsSnapshot['rendererInit'];
  let contextStatus: RuntimeDiagnosticsSnapshot['contextStatus'];

  switch (status.phase) {
    case 'webgl_active':
      webglState = info3D ? info3D.webglState : 'OK (WebGL2)';
      rendererInit = 'INITIALIZED';
      contextStatus = info3D?.webglState === 'CONTEXT LOST' ? 'CONTEXT_LOST' : 'OK';
      break;
    case 'context_lost_2d':
      webglState = 'CONTEXT LOST';
      rendererInit = 'FALLBACK_2D';
      contextStatus = 'CONTEXT_LOST';
      break;
    case 'context_restored_stay_2d':
      webglState = 'CONTEXT LOST';
      rendererInit = 'FALLBACK_2D';
      contextStatus = 'RESTORED_STAY_2D';
      break;
    case 'render_error_2d':
      webglState = 'RENDER ERROR';
      rendererInit = 'FALLBACK_2D';
      contextStatus = 'RENDER_ERROR';
      break;
    case 'init_failed_2d':
      webglState = 'UNAVAILABLE';
      rendererInit = 'FAILED';
      contextStatus = 'UNAVAILABLE';
      break;
    case 'initializing':
    default:
      webglState = 'UNAVAILABLE';
      rendererInit = 'FALLBACK_2D';
      contextStatus = 'UNAVAILABLE';
      break;
  }

  const webglVersion: RuntimeDiagnosticsSnapshot['webglVersion'] = is3D && info3D
    ? info3D.webglState === 'OK (WebGL1)'
      ? 'WebGL1'
      : info3D.webglState === 'OK (WebGL2)'
        ? 'WebGL2'
        : 'Unavailable'
    : status.lastWebglVersion;

  return {
    renderer: is3D ? 'WebGL (Three.js)' : '2D (Canvas fallback)',
    fps: metrics.fps,
    frameMs: metrics.frameMs,
    viewportWidth: metrics.viewportWidth,
    viewportHeight: metrics.viewportHeight,
    canvasWidth: metrics.canvasWidth,
    canvasHeight: metrics.canvasHeight,
    devicePixelRatio: metrics.devicePixelRatio,
    effectiveDpr: is3D && info3D ? info3D.effectiveDpr : metrics.fallbackDpr,
    webglState,
    gpuRenderer: is3D && info3D ? info3D.gpuRenderer : status.lastGpuRenderer,
    webglVersion,
    rendererInit,
    contextStatus,
    fallback2d: is3D ? 'INACTIVE' : 'ACTIVE',
    isSoftwareGl: is3D && info3D ? info3D.isSoftwareGl : status.lastIsSoftwareGl,
    gameObjects: {
      total: metrics.units + metrics.buildings + metrics.projectiles + metrics.particles,
      units: metrics.units,
      buildings: metrics.buildings,
      projectiles: metrics.projectiles,
      particles: metrics.particles,
      sceneMeshes3D: is3D && info3D ? info3D.sceneMeshes3D : null,
      drawCalls: is3D && info3D ? info3D.drawCalls : null,
      triangles: is3D && info3D ? info3D.triangles : null,
    },
    errors: [...metrics.errors],
  };
}
