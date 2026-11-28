/**
 * Phase 11.4.5 — centralized, pure pointer/pinch/drag state reset and lifecycle wiring.
 * Used on blur, visibilitychange(hidden), pagehide, orientationchange, lostpointercapture, pointercancel.
 */
export interface InteractionRefs {
  pointers: { current: Map<number, unknown> };
  pinch: { current: { active: boolean } };
  suppressTapAfterPinch: { current: boolean };
  drag: { current: { active: boolean } };
  marquee: { current: unknown | null };
  keysHeld?: { current: Set<string> };
}

export function resetPointerInteractionState(refs: InteractionRefs, clearKeys = false): void {
  refs.pointers.current.clear();
  refs.pinch.current.active = false;
  refs.suppressTapAfterPinch.current = false;
  refs.drag.current.active = false;
  refs.marquee.current = null;
  if (clearKeys && refs.keysHeld) refs.keysHeld.current.clear();
}

/**
 * Aborts an active pointer gesture (pointercancel / lostpointercapture) without dispatching
 * any world click or selection action. Returns true if the pointer was tracked and aborted.
 */
export function abortPointerGesture(pointerId: number, refs: InteractionRefs): boolean {
  if (!refs.pointers.current.has(pointerId)) return false;
  refs.pointers.current.delete(pointerId);
  if (refs.pointers.current.size === 0) {
    resetPointerInteractionState(refs, false);
  } else if (refs.pointers.current.size < 2) {
    refs.pinch.current.active = false;
    refs.drag.current.active = false;
    refs.marquee.current = null;
  }
  return true;
}

export interface LifecycleEventTarget {
  addEventListener: (type: string, listener: EventListener) => void;
  removeEventListener: (type: string, listener: EventListener) => void;
}

export interface VisibilityDocumentTarget extends LifecycleEventTarget {
  readonly visibilityState: string;
}

export interface WindowLifecycleOptions {
  win: LifecycleEventTarget;
  doc: VisibilityDocumentTarget;
  refs: InteractionRefs;
  onBackgroundAutosave: (nowMs: number) => void;
  now?: () => number;
}

/**
 * Attaches blur, visibilitychange, pagehide, and orientationchange handlers with symmetric cleanup.
 */
export function attachWindowLifecycleHandlers(options: WindowLifecycleOptions): () => void {
  const { win, doc, refs, onBackgroundAutosave, now = () => Date.now() } = options;

  const onBlur: EventListener = () => {
    resetPointerInteractionState(refs, true);
  };
  const onVisibility: EventListener = () => {
    if (doc.visibilityState === 'hidden') {
      resetPointerInteractionState(refs, true);
      onBackgroundAutosave(now());
    }
  };
  const onPageHide: EventListener = () => {
    resetPointerInteractionState(refs, true);
    onBackgroundAutosave(now());
  };
  const onOrientation: EventListener = () => {
    resetPointerInteractionState(refs, false);
  };

  win.addEventListener('blur', onBlur);
  doc.addEventListener('visibilitychange', onVisibility);
  win.addEventListener('pagehide', onPageHide);
  win.addEventListener('orientationchange', onOrientation);

  return () => {
    win.removeEventListener('blur', onBlur);
    doc.removeEventListener('visibilitychange', onVisibility);
    win.removeEventListener('pagehide', onPageHide);
    win.removeEventListener('orientationchange', onOrientation);
  };
}
