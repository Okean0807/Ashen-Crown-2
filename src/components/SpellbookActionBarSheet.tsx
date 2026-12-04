import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  GripVertical,
  Lock,
  Plus,
  Trash2,
  User,
  X,
} from 'lucide-react';
import type { MagicSchoolId } from '../core/types';
import {
  COMPANION_FIELD_UNAVAILABLE_MESSAGE_RU,
  MAGIC_SCHOOL_LABELS_RU,
  type ActionSlotAssignment,
  type SpellbookAbilityEntryView,
} from '../game/actionBarModel';
import type { HudActionBarSummary } from '../game/types';
import { getCombatSkillIcon, getSpellIcon } from './hudIconMap';

export interface SpellbookActionBarSheetProps {
  open: boolean;
  isCompactLandscape?: boolean;
  actionBar: HudActionBarSummary;
  onClose: () => void;
  onSelectHero: (heroId: string) => void;
  onSetPage: (pageIndex: number) => void;
  onAssignSlot: (
    pageIndex: number,
    slotIndex: number,
    assignment: Exclude<ActionSlotAssignment, null>
  ) => void;
  onMoveOrSwapSlots: (
    fromPage: number,
    fromSlot: number,
    toPage: number,
    toSlot: number
  ) => void;
  onClearSlot: (pageIndex: number, slotIndex: number) => void;
  onOpenV14HeroSheet: () => void;
}

type SchoolFilter = 'all' | MagicSchoolId | 'combat';

type DragPayload =
  | {
      source: 'catalog_ability';
      assignment: Exclude<ActionSlotAssignment, null>;
      labelRu: string;
    }
  | {
      source: 'bar_slot';
      fromPage: number;
      fromSlot: number;
      assignment: Exclude<ActionSlotAssignment, null>;
      labelRu: string;
    };

interface ActivePointerDrag {
  pointerId: number;
  startX: number;
  startY: number;
  curX: number;
  curY: number;
  dragging: boolean;
  payload: DragPayload;
  hoverTarget: string | null;
}

const SCHOOL_FILTERS: SchoolFilter[] = [
  'all',
  'elemental',
  'life',
  'dark',
  'mind',
  'light',
  'spatial',
  'combat',
];

const TARGET_CONTEXT_LABELS_RU: Record<string, string> = {
  enemy: 'Вражеская цель',
  ally_or_self: 'Герой / Союзники',
  summon: 'Призыв существа',
  area: 'Область вокруг героя',
};

export const SpellbookActionBarSheet: React.FC<SpellbookActionBarSheetProps> = ({
  open,
  isCompactLandscape: isCompactLandscapeProp,
  actionBar,
  onClose,
  onSelectHero,
  onSetPage,
  onAssignSlot,
  onMoveOrSwapSlots,
  onClearSlot,
  onOpenV14HeroSheet,
}) => {
  const [schoolFilter, setSchoolFilter] = useState<SchoolFilter>('all');
  const [inspectedKey, setInspectedKey] = useState<string>('spell:spell_elem_fire_bolt');
  const [pendingAbility, setPendingAbility] = useState<{
    assignment: Exclude<ActionSlotAssignment, null>;
    labelRu: string;
  } | null>(null);
  const [selectedSlotIdx, setSelectedSlotIdx] = useState<number | null>(null);
  const [dragVisual, setDragVisual] = useState<ActivePointerDrag | null>(null);
  const [mediaCompactLandscape, setMediaCompactLandscape] = useState<boolean>(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false;
    return window.matchMedia('(max-height: 520px) and (min-width: 560px)').matches;
  });
  const dragRef = useRef<ActivePointerDrag | null>(null);
  const lastDragEndedAtRef = useRef<number>(0);

  const isCompactLandscape = isCompactLandscapeProp ?? mediaCompactLandscape;

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const mql = window.matchMedia('(max-height: 520px) and (min-width: 560px)');
    const onChange = () => setMediaCompactLandscape(mql.matches);
    onChange();
    if (typeof mql.addEventListener === 'function') {
      mql.addEventListener('change', onChange);
      return () => mql.removeEventListener('change', onChange);
    }
    mql.addListener(onChange);
    return () => mql.removeListener(onChange);
  }, []);

  const filteredCatalog = useMemo(() => {
    return actionBar.spellbookCatalog.filter((entry) => {
      if (schoolFilter === 'all') return true;
      return entry.school === schoolFilter;
    });
  }, [actionBar.spellbookCatalog, schoolFilter]);

  const inspectedEntry: SpellbookAbilityEntryView | null = useMemo(() => {
    return (
      actionBar.spellbookCatalog.find((e) => e.entryKey === inspectedKey) ??
      filteredCatalog[0] ??
      actionBar.spellbookCatalog[0] ??
      null
    );
  }, [actionBar.spellbookCatalog, filteredCatalog, inspectedKey]);

  // Reset transient selection if character switches
  useEffect(() => {
    setPendingAbility(null);
    setSelectedSlotIdx(null);
  }, [actionBar.activeHeroId]);

  const latestRef = useRef({
    activePage: actionBar.activePage,
    onAssignSlot,
    onMoveOrSwapSlots,
    onClearSlot,
  });

  useEffect(() => {
    latestRef.current = {
      activePage: actionBar.activePage,
      onAssignSlot,
      onMoveOrSwapSlots,
      onClearSlot,
    };
  }, [actionBar.activePage, onAssignSlot, onMoveOrSwapSlots, onClearSlot]);

  // Global pointer & lifecycle listeners for touch + mouse drag-and-drop (R1 / BLOCKER-01)
  useEffect(() => {
    const abortSheetInteraction = () => {
      dragRef.current = null;
      setDragVisual(null);
      setPendingAbility(null);
    };

    if (!open) {
      abortSheetInteraction();
      return;
    }

    const resolveDropTargetKey = (clientX: number, clientY: number): string | null => {
      const el = document.elementFromPoint(clientX, clientY);
      if (!el) return null;
      const slotEl = el.closest('[data-action-slot-drop]');
      if (slotEl) {
        return `slot:${slotEl.getAttribute('data-action-slot-drop')}`;
      }
      const removeEl = el.closest('[data-action-remove-drop]');
      if (removeEl) {
        return 'remove';
      }
      return null;
    };

    const onPointerMove = (e: PointerEvent) => {
      const cur = dragRef.current;
      if (!cur || e.pointerId !== cur.pointerId) return;
      const dist = Math.hypot(e.clientX - cur.startX, e.clientY - cur.startY);
      const dragging = cur.dragging || dist >= 7;
      const hoverTarget = dragging ? resolveDropTargetKey(e.clientX, e.clientY) : null;
      const next: ActivePointerDrag = {
        ...cur,
        curX: e.clientX,
        curY: e.clientY,
        dragging,
        hoverTarget,
      };
      dragRef.current = next;
      if (dragging) {
        e.preventDefault();
        setDragVisual(next);
      }
    };

    const finishPointer = (e: PointerEvent, commit: boolean) => {
      const cur = dragRef.current;
      if (!cur || e.pointerId !== cur.pointerId) return;
      dragRef.current = null;
      setDragVisual(null);

      if (cur.dragging) {
        lastDragEndedAtRef.current = performance.now();
      }

      if (!commit || !cur.dragging) return;
      const targetKey = resolveDropTargetKey(e.clientX, e.clientY);
      if (!targetKey) return;

      const {
        activePage,
        onAssignSlot: assignSlot,
        onMoveOrSwapSlots: moveOrSwapSlots,
        onClearSlot: clearSlot,
      } = latestRef.current;
      const payload = cur.payload;
      if (targetKey.startsWith('slot:')) {
        const slotIdx = Number(targetKey.slice(5));
        if (!Number.isInteger(slotIdx) || slotIdx < 0) return;
        if (payload.source === 'catalog_ability') {
          assignSlot(activePage, slotIdx, payload.assignment);
          setPendingAbility(null);
          setSelectedSlotIdx(slotIdx);
        } else if (payload.source === 'bar_slot') {
          moveOrSwapSlots(payload.fromPage, payload.fromSlot, activePage, slotIdx);
          setSelectedSlotIdx(slotIdx);
        }
      } else if (targetKey === 'remove') {
        if (payload.source === 'bar_slot') {
          clearSlot(payload.fromPage, payload.fromSlot);
          setSelectedSlotIdx(null);
        }
      }
    };

    const onPointerUp = (e: PointerEvent) => finishPointer(e, true);
    const onPointerCancel = (e: PointerEvent) => finishPointer(e, false);
    const onWindowBlur = () => abortSheetInteraction();
    const onPageHide = () => abortSheetInteraction();
    const onOrientationChange = () => abortSheetInteraction();
    const onVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        abortSheetInteraction();
      }
    };

    window.addEventListener('pointermove', onPointerMove, { passive: false });
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointercancel', onPointerCancel);
    window.addEventListener('blur', onWindowBlur);
    window.addEventListener('pagehide', onPageHide);
    window.addEventListener('orientationchange', onOrientationChange);
    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => {
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerCancel);
      window.removeEventListener('blur', onWindowBlur);
      window.removeEventListener('pagehide', onPageHide);
      window.removeEventListener('orientationchange', onOrientationChange);
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, [open]);

  if (!open) return null;

  const shouldSuppressPostDragClick = (): boolean =>
    performance.now() - lastDragEndedAtRef.current < 260;

  const startPointerDrag = (e: React.PointerEvent, payload: DragPayload) => {
    e.stopPropagation();
    dragRef.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      curX: e.clientX,
      curY: e.clientY,
      dragging: false,
      payload,
      hoverTarget: null,
    };
  };

  const renderEntryIcon = (entry: SpellbookAbilityEntryView, size = 20) => {
    if (entry.kind === 'skill' && entry.skillId) {
      const Icon = getCombatSkillIcon(entry.skillId);
      return <Icon size={size} strokeWidth={2} aria-hidden="true" />;
    }
    const Icon = getSpellIcon(entry.spellId ?? '');
    return <Icon size={size} strokeWidth={2} aria-hidden="true" />;
  };

  const renderHeroSwitcherButtons = () =>
    actionBar.partyHeroes.map((hero) => {
      const active = hero.heroId === actionBar.activeHeroId;
      return (
        <button
          key={hero.heroId}
          type="button"
          data-hero-switch={hero.heroId}
          aria-pressed={active}
          onClick={() => onSelectHero(hero.heroId)}
          className={`min-h-[44px] min-w-[44px] px-2.5 rounded border text-xs font-semibold inline-flex items-center gap-1 shrink-0 cursor-pointer ${
            active
              ? 'bg-[#c49a45] text-[#101218] border-[#facc15]'
              : 'bg-[#171c28] text-[#d6cfc0] border-[#2d3548] hover:bg-[#202737]'
          }`}
        >
          <User size={15} strokeWidth={2} aria-hidden="true" />
          <span>{hero.shortNameRu}</span>
          {!isCompactLandscape && (
            <span className="text-[10px] font-mono-num opacity-80">Ур.{hero.level}</span>
          )}
        </button>
      );
    });

  const renderActionSlotsDock = () => (
    <div
      data-testid="spellbook-slots-dock"
      className={
        isCompactLandscape
          ? 'w-[274px] shrink-0 bg-[#121622] border-l border-[#c49a45]/40 p-1.5 flex flex-col justify-between gap-1.5 overflow-y-auto custom-scroll'
          : 'shrink-0 bg-[#121622] border-t border-[#c49a45]/40 px-2 py-1.5 space-y-1.5'
      }
    >
      {/* Page Switcher + Reorder/Clear Controls */}
      <div className="flex items-center justify-between gap-1">
        <div className="flex items-center gap-1">
          {Array.from({ length: actionBar.pageCount }, (_, pIdx) => {
            const active = actionBar.activePage === pIdx;
            return (
              <button
                key={pIdx}
                type="button"
                data-page-select={pIdx}
                aria-pressed={active}
                onClick={() => {
                  onSetPage(pIdx);
                  setSelectedSlotIdx(null);
                }}
                className={`min-h-[44px] min-w-[44px] px-2.5 rounded border text-xs font-mono-num font-bold cursor-pointer ${
                  active
                    ? 'bg-[#c49a45] text-[#101218] border-[#facc15]'
                    : 'bg-[#181d2b] text-[#d6cfc0] border-[#2d3548]'
                }`}
              >
                Стр.{pIdx + 1}
              </button>
            );
          })}
        </div>

        {/* Slot Reorder / Unassign Toolbar + Drop-to-Remove Target */}
        <div className="flex items-center gap-1">
          {selectedSlotIdx !== null && actionBar.slots[selectedSlotIdx]?.assignment && (
            <>
              <button
                type="button"
                aria-label="Сдвинуть слот влево"
                onClick={() => {
                  const prev =
                    (selectedSlotIdx - 1 + actionBar.slotsPerPage) % actionBar.slotsPerPage;
                  onMoveOrSwapSlots(
                    actionBar.activePage,
                    selectedSlotIdx,
                    actionBar.activePage,
                    prev
                  );
                  setSelectedSlotIdx(prev);
                }}
                className="min-h-[44px] min-w-[44px] w-11 h-11 rounded bg-[#1b2130] hover:bg-[#252d42] border border-[#323b52] flex items-center justify-center text-[#eae3d2] cursor-pointer"
              >
                <ArrowLeft size={18} strokeWidth={2} aria-hidden="true" />
              </button>
              <button
                type="button"
                aria-label="Сдвинуть слот вправо"
                onClick={() => {
                  const nxt = (selectedSlotIdx + 1) % actionBar.slotsPerPage;
                  onMoveOrSwapSlots(
                    actionBar.activePage,
                    selectedSlotIdx,
                    actionBar.activePage,
                    nxt
                  );
                  setSelectedSlotIdx(nxt);
                }}
                className="min-h-[44px] min-w-[44px] w-11 h-11 rounded bg-[#1b2130] hover:bg-[#252d42] border border-[#323b52] flex items-center justify-center text-[#eae3d2] cursor-pointer"
              >
                <ArrowRight size={18} strokeWidth={2} aria-hidden="true" />
              </button>
            </>
          )}
          <button
            type="button"
            data-action-remove-drop="true"
            data-testid="action-slot-clear-btn"
            aria-label="Убрать назначение со слота"
            disabled={
              (selectedSlotIdx === null || !actionBar.slots[selectedSlotIdx]?.assignment) &&
              !dragVisual
            }
            onClick={() => {
              if (selectedSlotIdx !== null && actionBar.slots[selectedSlotIdx]?.assignment) {
                onClearSlot(actionBar.activePage, selectedSlotIdx);
                setSelectedSlotIdx(null);
              }
            }}
            className={`min-h-[44px] min-w-[44px] px-2.5 rounded border text-xs font-semibold inline-flex items-center justify-center gap-1 cursor-pointer disabled:opacity-40 ${
              dragVisual?.hoverTarget === 'remove'
                ? 'bg-[#991b1b] border-[#fca5a5] text-white'
                : 'bg-[#2a171b] hover:bg-[#3b1f25] border-[#7f1d1d] text-[#fca5a5]'
            }`}
          >
            <Trash2 size={16} strokeWidth={2} aria-hidden="true" />
            {!isCompactLandscape && <span className="hidden sm:inline">Убрать</span>}
          </button>
        </div>
      </div>

      {/* Active Hero's Configurable Ability Slots */}
      <div
        data-testid="sheet-ability-slots-grid"
        style={{ gridTemplateColumns: `repeat(${actionBar.columns}, minmax(0, 1fr))` }}
        className="grid gap-1"
      >
        {actionBar.slots.map((slot) => {
          const isDropHover = dragVisual?.hoverTarget === `slot:${slot.slotIndex}`;
          const isSelected = selectedSlotIdx === slot.slotIndex;
          const SlotIcon =
            slot.assignment?.kind === 'skill'
              ? getCombatSkillIcon(slot.assignment.skillId)
              : slot.assignment?.kind === 'spell'
                ? getSpellIcon(slot.assignment.spellId)
                : Plus;

          return (
            <button
              key={slot.slotIndex}
              type="button"
              data-action-slot-drop={slot.slotIndex}
              data-sheet-slot={slot.slotIndex}
              aria-label={`Слот панели ${slot.slotIndex + 1}: ${slot.nameRu}`}
              onPointerDown={(e) => {
                if (!slot.assignment) return;
                startPointerDrag(e, {
                  source: 'bar_slot',
                  fromPage: actionBar.activePage,
                  fromSlot: slot.slotIndex,
                  assignment: slot.assignment,
                  labelRu: slot.nameRu,
                });
              }}
              onClick={() => {
                if (shouldSuppressPostDragClick()) return;
                if (pendingAbility) {
                  onAssignSlot(actionBar.activePage, slot.slotIndex, pendingAbility.assignment);
                  setPendingAbility(null);
                  setSelectedSlotIdx(slot.slotIndex);
                  return;
                }
                if (
                  selectedSlotIdx !== null &&
                  selectedSlotIdx !== slot.slotIndex &&
                  actionBar.slots[selectedSlotIdx]?.assignment
                ) {
                  onMoveOrSwapSlots(
                    actionBar.activePage,
                    selectedSlotIdx,
                    actionBar.activePage,
                    slot.slotIndex
                  );
                  setSelectedSlotIdx(slot.slotIndex);
                  return;
                }
                setSelectedSlotIdx((prev) => (prev === slot.slotIndex ? null : slot.slotIndex));
              }}
              className={`touch-none relative min-w-[44px] min-h-[46px] h-[46px] px-1 rounded border text-[11px] font-semibold inline-flex items-center justify-center gap-1 cursor-pointer transition-colors ${
                isDropHover || pendingAbility
                  ? 'bg-[#2a2415] border-[#facc15] ring-1 ring-[#facc15]'
                  : isSelected
                    ? 'bg-[#252f46] border-[#facc15] text-white'
                    : slot.assignment
                      ? 'bg-[#1a2130] hover:bg-[#232c40] border-[#c49a45]/45 text-[#eae3d2]'
                      : 'bg-[#121620] border-dashed border-[#333c52] text-[#7e8596]'
              }`}
            >
              <span className="absolute top-0.5 left-1 text-[9px] font-mono-num text-[#9e9788] leading-none">
                {slot.slotIndex + 1}
              </span>
              {slot.assignment && !isCompactLandscape && (
                <GripVertical
                  size={11}
                  className="text-[#64748b] shrink-0 hidden sm:inline"
                  aria-hidden="true"
                />
              )}
              <SlotIcon size={18} strokeWidth={2} className="shrink-0 text-[#facc15]" aria-hidden="true" />
              <span className="truncate">{slot.shortLabelRu}</span>
            </button>
          );
        })}
      </div>
    </div>
  );

  return (
    <div
      data-testid="spellbook-actionbar-sheet"
      role="dialog"
      aria-modal="true"
      aria-label="Книга заклинаний и настройка панели умений"
      onPointerDown={(e) => e.stopPropagation()}
      onTouchStart={(e) => e.stopPropagation()}
      onContextMenu={(e) => e.preventDefault()}
      className={`pointer-events-auto fixed z-40 flex flex-col bg-[#0d1018]/98 border border-[#c49a45]/55 rounded-lg shadow-2xl overflow-hidden text-[#eae3d2] select-none ${
        isCompactLandscape
          ? 'inset-1.5'
          : 'inset-1.5 sm:inset-x-auto sm:left-1/2 sm:-translate-x-1/2 sm:top-6 sm:bottom-6 sm:w-[min(40rem,calc(100vw-1.5rem))]'
      }`}
    >
      {/* Header */}
      {isCompactLandscape ? (
        <div className="shrink-0 flex items-center justify-between gap-1.5 px-2 py-1 bg-[#131723] border-b border-[#c49a45]/35">
          <div className="flex items-center gap-1.5 min-w-0 overflow-x-auto custom-scroll">
            <BookOpen size={18} strokeWidth={2} className="text-[#facc15] shrink-0" aria-hidden="true" />
            <div
              data-testid="spellbook-hero-switcher"
              className="flex items-center gap-1 shrink-0"
            >
              {renderHeroSwitcherButtons()}
            </div>
          </div>
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenV14HeroSheet();
              }}
              aria-label="Открыть полный лист героя"
              className="min-h-[44px] min-w-[44px] px-2 bg-[#1a2030] hover:bg-[#242c42] border border-[#323b52] rounded text-[11px] font-semibold text-[#c49a45] cursor-pointer whitespace-nowrap"
            >
              Лист
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Закрыть книгу заклинаний"
              className="min-h-[44px] min-w-[44px] px-2.5 bg-[#c49a45] hover:bg-[#d6ac56] text-[#101218] rounded text-xs font-bold inline-flex items-center justify-center cursor-pointer"
            >
              <X size={18} strokeWidth={2.2} aria-hidden="true" />
            </button>
          </div>
        </div>
      ) : (
        <>
          <div className="shrink-0 flex items-center justify-between gap-1.5 px-2.5 py-1.5 bg-[#131723] border-b border-[#c49a45]/35">
            <div className="flex items-center gap-1.5 min-w-0">
              <BookOpen size={18} strokeWidth={2} className="text-[#facc15] shrink-0" aria-hidden="true" />
              <div className="min-w-0">
                <h2 className="font-display text-xs sm:text-sm font-bold text-[#f2ece0] truncate leading-tight">
                  Гримуар и панель умений
                </h2>
                <div className="text-[10px] text-[#9e9788] font-mono-num truncate leading-tight">
                  {actionBar.activeHeroNameRu} · Ур.{actionBar.activeHeroLevel} · МП{' '}
                  {actionBar.activeHeroMana}/{actionBar.activeHeroMaxMana}
                </div>
              </div>
            </div>
            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenV14HeroSheet();
                }}
                aria-label="Открыть полный лист героя"
                className="min-h-[44px] min-w-[44px] px-2 bg-[#1a2030] hover:bg-[#242c42] border border-[#323b52] rounded text-[11px] font-semibold text-[#c49a45] cursor-pointer whitespace-nowrap"
              >
                Лист героя
              </button>
              <button
                type="button"
                onClick={onClose}
                aria-label="Закрыть книгу заклинаний"
                className="min-h-[44px] min-w-[44px] px-2.5 bg-[#c49a45] hover:bg-[#d6ac56] text-[#101218] rounded text-xs font-bold inline-flex items-center justify-center gap-1 cursor-pointer"
              >
                <X size={18} strokeWidth={2.2} aria-hidden="true" />
              </button>
            </div>
          </div>

          <div className="shrink-0 flex flex-wrap items-center justify-between gap-1 px-2 py-1 bg-[#10141f] border-b border-[#23293a]">
            <div
              data-testid="spellbook-hero-switcher"
              className="flex items-center gap-1 overflow-x-auto max-w-full custom-scroll"
            >
              {renderHeroSwitcherButtons()}
            </div>
          </div>
        </>
      )}

      {/* Body: Vertical stack on Portrait/Desktop, 2-Column Split on Compact Landscape */}
      <div
        className={
          isCompactLandscape
            ? 'flex-1 min-h-0 flex flex-row overflow-hidden'
            : 'flex-1 min-h-0 flex flex-col overflow-hidden'
        }
      >
        {/* Main Scrollable Spell & School Catalog */}
        <div
          data-testid="spellbook-catalog-scroll"
          className="flex-1 min-h-0 min-w-0 overflow-y-auto overscroll-contain touch-pan-y custom-scroll px-2 py-1.5 space-y-1.5"
        >
          {/* D1-A Notice when viewing/editing a Companion profile */}
          {!actionBar.activeHeroIsAvatar && (
            <div
              data-testid="companion-config-only-notice"
              className="px-2.5 py-1.5 rounded bg-[#1b1f2e] border border-[#64748b]/55 text-[11px] text-[#cbd5e1]"
            >
              Профиль спутника: панель сохраняется индивидуально.{' '}
              <strong>{COMPANION_FIELD_UNAVAILABLE_MESSAGE_RU}.</strong>
            </div>
          )}

          {/* Magic School Navigation */}
          <div
            data-testid="spellbook-school-tabs"
            className="flex items-center gap-1 overflow-x-auto pb-0.5 custom-scroll"
          >
            {SCHOOL_FILTERS.map((sch) => {
              const active = schoolFilter === sch;
              return (
                <button
                  key={sch}
                  type="button"
                  data-school-tab={sch}
                  aria-pressed={active}
                  onClick={() => setSchoolFilter(sch)}
                  className={`min-h-[44px] min-w-[44px] px-2.5 rounded border text-[11px] font-semibold whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'bg-[#c49a45]/20 border-[#c49a45] text-[#facc15]'
                      : 'bg-[#151924] border-[#272f40] text-[#b5ae9e] hover:bg-[#1d2332]'
                  }`}
                >
                  {MAGIC_SCHOOL_LABELS_RU[sch]}
                </button>
              );
            })}
          </div>

          {/* Selected / Inspected Spell Summary */}
          {inspectedEntry && (
            <div
              data-testid="spellbook-inspector"
              className="p-2 rounded bg-[#141926] border border-[#2c3549] text-[11px] space-y-0.5"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-bold text-[#f2ece0] truncate">
                  {inspectedEntry.nameRu} · {inspectedEntry.schoolLabelRu}
                </span>
                <span
                  className={`font-mono-num shrink-0 ${
                    inspectedEntry.assignable ? 'text-[#4ade80]' : 'text-[#f87171]'
                  }`}
                >
                  {inspectedEntry.statusBadgeRu}
                </span>
              </div>
              <div className="text-[#9e9788] font-mono-num">
                {inspectedEntry.kind === 'skill'
                  ? `КД ${inspectedEntry.cooldownSec}с · ${
                      TARGET_CONTEXT_LABELS_RU[inspectedEntry.targetContext]
                    }`
                  : `Мана ${inspectedEntry.manaCost}${
                      inspectedEntry.bloodHpCost > 0
                        ? ` · Кровь ${inspectedEntry.bloodHpCost} ОЗ`
                        : ''
                    } · Каст ${inspectedEntry.castTimeSec}с · Strain +${
                      inspectedEntry.magicStrain
                    } · ${TARGET_CONTEXT_LABELS_RU[inspectedEntry.targetContext]}`}
              </div>
              <div className="text-[#c5beae]">
                {inspectedEntry.lockReasonRu ?? inspectedEntry.descriptionRu}
              </div>
            </div>
          )}

          {/* Pending Touch Assignment Banner */}
          {pendingAbility && (
            <div
              data-testid="pending-ability-banner"
              className="flex items-center justify-between gap-2 px-2.5 py-1 rounded bg-[#2b2312] border border-[#facc15]/70 text-xs text-[#fef08a]"
            >
              <span className="truncate">
                Назначение: <strong>{pendingAbility.labelRu}</strong> — выберите слот 1–
                {actionBar.slotsPerPage}
              </span>
              <button
                type="button"
                onClick={() => setPendingAbility(null)}
                className="min-h-[44px] min-w-[44px] px-2 text-xs font-semibold text-[#eae3d2] underline cursor-pointer shrink-0"
              >
                Отмена
              </button>
            </div>
          )}

          {/* Spell & Combat Skill Entries */}
          <div
            className={
              isCompactLandscape
                ? 'grid grid-cols-2 gap-1.5'
                : 'grid grid-cols-1 sm:grid-cols-2 gap-1.5'
            }
          >
            {filteredCatalog.map((entry) => {
              const assignment: Exclude<ActionSlotAssignment, null> =
                entry.kind === 'skill'
                  ? { kind: 'skill', skillId: entry.skillId! }
                  : { kind: 'spell', spellId: entry.spellId! };
              const isPending =
                pendingAbility !== null &&
                ((pendingAbility.assignment.kind === 'skill' &&
                  assignment.kind === 'skill' &&
                  pendingAbility.assignment.skillId === assignment.skillId) ||
                  (pendingAbility.assignment.kind === 'spell' &&
                    assignment.kind === 'spell' &&
                    pendingAbility.assignment.spellId === assignment.spellId));

              return (
                <div
                  key={entry.entryKey}
                  data-spellbook-entry={entry.entryKey}
                  data-assignable={entry.assignable ? 'true' : 'false'}
                  className={`flex items-center gap-1.5 p-1.5 rounded border transition-colors ${
                    isPending
                      ? 'bg-[#262115] border-[#facc15]'
                      : entry.assignable
                        ? 'bg-[#161b27] border-[#2b3347]'
                        : 'bg-[#12151e] border-[#212736] opacity-70'
                  }`}
                >
                  {/* Dedicated Drag Handle + Icon (>= 44x44px, touch-none for clean drag) */}
                  <button
                    type="button"
                    disabled={!entry.assignable}
                    aria-label={
                      entry.assignable
                        ? `Перетащить или выбрать: ${entry.nameRu}`
                        : `Недоступно: ${entry.nameRu}`
                    }
                    onPointerDown={(e) => {
                      if (!entry.assignable) return;
                      startPointerDrag(e, {
                        source: 'catalog_ability',
                        assignment,
                        labelRu: entry.nameRu,
                      });
                    }}
                    onClick={() => {
                      if (shouldSuppressPostDragClick()) return;
                      setInspectedKey(entry.entryKey);
                      if (!entry.assignable) return;
                      setPendingAbility((prev) =>
                        prev && prev.labelRu === entry.nameRu
                          ? null
                          : { assignment, labelRu: entry.nameRu }
                      );
                    }}
                    className={`min-w-[44px] min-h-[44px] w-11 h-11 rounded border flex items-center justify-center shrink-0 ${
                      entry.assignable
                        ? 'touch-none bg-[#1f2738] hover:bg-[#29334a] border-[#c49a45]/55 text-[#facc15] cursor-grab active:cursor-grabbing'
                        : 'bg-[#151923] border-[#252c3d] text-[#64748b] cursor-not-allowed'
                    }`}
                  >
                    {entry.assignable ? (
                      renderEntryIcon(entry, 20)
                    ) : (
                      <Lock size={18} strokeWidth={2} aria-hidden="true" />
                    )}
                  </button>

                  {/* Details + Inspect / Select Button */}
                  <button
                    type="button"
                    onClick={() => {
                      if (shouldSuppressPostDragClick()) return;
                      setInspectedKey(entry.entryKey);
                      if (entry.assignable) {
                        setPendingAbility((prev) =>
                          prev && prev.labelRu === entry.nameRu
                            ? null
                            : { assignment, labelRu: entry.nameRu }
                        );
                      }
                    }}
                    className="flex-1 min-w-0 min-h-[44px] text-left px-1 flex flex-col justify-center cursor-pointer"
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span className="text-xs font-semibold text-[#eae3d2] truncate">
                        {entry.nameRu}
                      </span>
                      {entry.assignedSlot && (
                        <span className="px-1.5 py-0.5 rounded bg-[#c49a45]/25 border border-[#c49a45]/60 text-[10px] font-mono-num text-[#facc15] shrink-0">
                          С{entry.assignedSlot.pageIndex + 1}·#{entry.assignedSlot.slotIndex + 1}
                        </span>
                      )}
                    </div>
                    <div className="text-[10px] font-mono-num text-[#9e9788] truncate">
                      {entry.schoolLabelRu} ·{' '}
                      {entry.kind === 'skill'
                        ? `КД ${entry.cooldownSec}с`
                        : `${entry.manaCost} МП`}{' '}
                      · {entry.statusBadgeRu}
                    </div>
                  </button>
                </div>
              );
            })}
          </div>
        </div>

        {/* Right / Bottom Action Bar Dock */}
        {renderActionSlotsDock()}
      </div>

      {/* Floating Ghost Badge During Pointer Drag */}
      {dragVisual && dragVisual.dragging && (
        <div
          data-testid="actionbar-drag-ghost"
          style={{
            left: `${dragVisual.curX}px`,
            top: `${dragVisual.curY}px`,
            transform: 'translate(-50%, -115%)',
          }}
          className="fixed z-[70] pointer-events-none px-2.5 py-1.5 rounded-md bg-[#c49a45] text-[#101218] border border-[#fef08a] shadow-2xl text-xs font-bold whitespace-nowrap"
        >
          {dragVisual.payload.labelRu}
        </div>
      )}
    </div>
  );
};
