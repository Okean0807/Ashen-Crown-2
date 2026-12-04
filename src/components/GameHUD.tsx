import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Backpack,
  BookOpen,
  BookmarkPlus,
  BowArrow,
  BrickWallShield,
  Castle,
  Crosshair,
  Expand,
  Footprints,
  Gem,
  GripHorizontal,
  Hammer,
  Layers,
  Lock,
  Map,
  Minus,
  Mountain,
  Pickaxe,
  Plus,
  Shield,
  Shrink,
  Sword,
  Swords,
  Tent,
  Trees,
  User,
  Users,
  WandSparkles,
  Wheat,
  X,
} from 'lucide-react';
import {
  getCombatSkillIcon,
  getSpellIcon,
  HUD_COMBAT_ACTION_ICONS,
  HUD_NAV_ICONS,
  HUD_OTHER_ACTION_ICONS,
} from './hudIconMap';
import { SpellbookActionBarSheet } from './SpellbookActionBarSheet';
import type { ControlGroupSlot } from '../core/fieldCommands';
import type { FormationType } from '../core/types';
import type { ActionSlotAssignment, ResolvedActionSlotView } from '../game/actionBarModel';
import {
  BUILDING_BLUEPRINTS,
  BuildingType,
  HudSnapshot,
  MobileActionMode,
  ResourceKind,
  UNIT_BLUEPRINTS,
  UnitType,
} from '../game/types';

interface GameHUDProps {
  hud: HudSnapshot;
  desktopMinimapRef: React.RefObject<HTMLCanvasElement | null>;
  mobileMinimapRef: React.RefObject<HTMLCanvasElement | null>;
  onMinimapNav: (clientX: number, clientY: number, el: HTMLCanvasElement) => void;
  onSelectHero: () => void;
  onSelectArmy: () => void;
  onSelectUnitId: (id: string) => void;
  onToggleBuildMode: (type: BuildingType | null) => void;
  onTrainUnit: (buildingId: string, unitType: UnitType) => void;
  onRepairBuilding: (buildingId: string) => void;
  onAssignLaborer: (kind: ResourceKind) => void;
  onCommand: (cmd: 'stop' | 'follow_hero' | 'attack_move_forward') => void;
  onHeroCleave: () => void;
  onHeroRally: () => void;
  onCastSpell: (spellId: string) => void;
  onActivateActionSlot: (slotIndex: number) => void;
  onSelectBarHero: (heroId: string) => void;
  onSetBarPage: (pageIndex: number) => void;
  onAssignActionSlot: (
    pageIndex: number,
    slotIndex: number,
    assignment: Exclude<ActionSlotAssignment, null>
  ) => void;
  onMoveOrSwapActionSlots: (
    fromPage: number,
    fromSlot: number,
    toPage: number,
    toSlot: number
  ) => void;
  onClearActionSlot: (pageIndex: number, slotIndex: number) => void;
  onAssignControlGroup: (slot: ControlGroupSlot) => void;
  onRecallControlGroup: (slot: ControlGroupSlot) => void;
  onSetFormation: (formation: FormationType) => void;
  onOpenInventory: () => void;
  onOpenV14Slice: () => void;
  spellbookOpen?: boolean;
  onSetSpellbookOpen?: (open: boolean) => void;
  onSetMobileMode: (mode: MobileActionMode) => void;
  onToggleMute: () => void;
  onSave: () => void;
  onPause: () => void;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onResetCamera: () => void;
}

const BUILD_OPTIONS: BuildingType[] = ['barracks', 'archer_range', 'farm', 'tower'];
const CONTROL_SLOTS: ControlGroupSlot[] = [1, 2, 3, 4, 5, 6];
const FORMATIONS: Array<{ id: FormationType; label: string }> = [
  { id: 'compact', label: 'Компактная' },
  { id: 'loose', label: 'Рассред.' },
  { id: 'line', label: 'Линия' },
];

const BUILDING_LABELS_RU: Record<BuildingType, string> = {
  town_hall: 'Ратуша',
  barracks: 'Казармы',
  archer_range: 'Стрельбище',
  farm: 'Ферма',
  tower: 'Дозорная башня',
  orc_stronghold: 'Крепость врага',
  orc_tower: 'Башня врага',
};

const UNIT_LABELS_RU: Record<UnitType, string> = {
  hero: 'Аватар',
  laborer: 'Рабочий',
  swordsman: 'Мечник',
  archer: 'Лучник',
  skeleton_minion: 'Скелет-воин',
  orc_warrior: 'Воин врага',
  orc_archer: 'Стрелок врага',
  orc_commander: 'Командир врага',
};

const UNIT_ORDER_LABELS_RU: Record<string, string> = {
  idle: 'Ожидание',
  move: 'Движение',
  attack: 'Бой',
  attack_unit: 'Атака цели',
  attack_building: 'Осада',
  attack_move: 'Штурм',
  follow_hero: 'За Аватаром',
  interact: 'Взаимодействие',
  gather: 'Добыча',
  build: 'Стройка',
  patrol: 'Патруль',
};

const COMBAT_LOG_COLOR: Record<string, string> = {
  hit: 'text-[#e8e1d1]',
  miss: 'text-[#94a3b8]',
  block: 'text-[#93c5fd]',
  spell: 'text-[#fb923c]',
  kill: 'text-[#f87171]',
  system: 'text-[#d4a442]',
};

function getActionSlotButtonClasses(slot: ResolvedActionSlotView): string {
  if (!slot.assignment || slot.status === 'empty') {
    return 'bg-[#141824]/92 hover:bg-[#1c2233] border border-dashed border-[#343d52] text-[#94a3b8]';
  }
  if (
    slot.status === 'unlearned_or_locked' ||
    slot.status === 'companion_not_on_field' ||
    slot.status === 'tactical_effect_unavailable'
  ) {
    return 'bg-[#161b26] border border-[#334155] text-[#64748b] opacity-65';
  }
  if (slot.status === 'hero_dead') {
    return 'bg-[#22151a] border border-[#7f1d1d]/60 text-[#94a3b8] opacity-55';
  }
  if (slot.status === 'insufficient_mana' || slot.status === 'insufficient_hp') {
    return 'bg-[#162032] border border-[#38bdf8]/45 text-[#94a3b8] opacity-70';
  }
  if (slot.status === 'cooldown') {
    return 'bg-[#1c2230] border border-[#facc15]/55 text-[#fde047] opacity-80';
  }
  if (slot.assignment.kind === 'skill') {
    return slot.assignment.skillId === 'cleave'
      ? 'bg-[#7f1d1d] hover:bg-[#991b1b] border border-[#f87171]/45 text-white'
      : 'bg-[#1e3a8a] hover:bg-[#2549ab] border border-[#93c5fd]/45 text-white';
  }
  switch (slot.schoolOrKind) {
    case 'elemental':
      return 'bg-[#9a3412] hover:bg-[#c2410c] border border-[#fb923c]/45 text-white';
    case 'life':
      return 'bg-[#166534] hover:bg-[#15803d] border border-[#4ade80]/45 text-white';
    case 'dark':
      return 'bg-[#3b0764] hover:bg-[#581c87] border border-[#c084fc]/45 text-white';
    case 'mind':
      return 'bg-[#4c1d95] hover:bg-[#5b21b6] border border-[#a78bfa]/45 text-white';
    case 'light':
      return 'bg-[#854d0e] hover:bg-[#a16207] border border-[#fde047]/45 text-white';
    case 'spatial':
      return 'bg-[#155e75] hover:bg-[#0e7490] border border-[#67e8f9]/45 text-white';
    default:
      return 'bg-[#1f2937] hover:bg-[#374151] border border-[#4b5563] text-white';
  }
}

export const GameHUD: React.FC<GameHUDProps> = ({
  hud,
  desktopMinimapRef,
  mobileMinimapRef,
  onMinimapNav,
  onSelectHero,
  onSelectArmy,
  onSelectUnitId,
  onToggleBuildMode,
  onTrainUnit,
  onRepairBuilding,
  onAssignLaborer,
  onCommand,
  onHeroCleave: _onHeroCleave,
  onHeroRally: _onHeroRally,
  onCastSpell: _onCastSpell,
  onActivateActionSlot,
  onSelectBarHero,
  onSetBarPage,
  onAssignActionSlot,
  onMoveOrSwapActionSlots,
  onClearActionSlot,
  onAssignControlGroup,
  onRecallControlGroup,
  onSetFormation,
  onOpenInventory,
  onOpenV14Slice,
  spellbookOpen,
  onSetSpellbookOpen,
  onSetMobileMode,
  onToggleMute,
  onSave,
  onPause,
  onZoomIn,
  onZoomOut,
  onResetCamera,
}) => {
  const [showObjectives, setShowObjectives] = useState(false);
  const [showCombatLog, setShowCombatLog] = useState(false);
  const [internalSpellbookOpen, setInternalSpellbookOpen] = useState(false);
  const spellbookSheetOpen = spellbookOpen ?? internalSpellbookOpen;
  const setSpellbookSheetOpen = (next: boolean | ((prev: boolean) => boolean)) => {
    const resolved = typeof next === 'function' ? next(spellbookSheetOpen) : next;
    if (onSetSpellbookOpen) {
      onSetSpellbookOpen(resolved);
    } else {
      setInternalSpellbookOpen(resolved);
    }
  };
  const [rightTab, setRightTab] = useState<'build' | 'orders'>('build');
  const [mobileDrawer, setMobileDrawer] = useState<'none' | 'build' | 'map' | 'army'>('none');
  const [portraitWorkerPicker, setPortraitWorkerPicker] = useState(false);
  const [mobileGroupAssignMode, setMobileGroupAssignMode] = useState(false);
  const [landscapePanel, setLandscapePanel] = useState<
    'none' | 'selection' | 'army' | 'build' | 'map'
  >('none');
  const [landscapeArmyGroupsOpen, setLandscapeArmyGroupsOpen] = useState(false);
  const [isCompactLandscape, setIsCompactLandscape] = useState<boolean>(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false;
    return window.matchMedia('(max-height: 520px) and (min-width: 560px)').matches;
  });

  useEffect(() => {
    if (mobileDrawer !== 'build') setPortraitWorkerPicker(false);
  }, [mobileDrawer]);

  useEffect(() => {
    if (landscapePanel !== 'army') setLandscapeArmyGroupsOpen(false);
  }, [landscapePanel]);

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const mql = window.matchMedia('(max-height: 520px) and (min-width: 560px)');
    const handleMediaChange = () => {
      const matches = mql.matches;
      setIsCompactLandscape(matches);
      if (!matches) {
        setLandscapePanel('none');
      }
    };
    handleMediaChange();
    if (typeof mql.addEventListener === 'function') {
      mql.addEventListener('change', handleMediaChange);
      return () => mql.removeEventListener('change', handleMediaChange);
    }
    mql.addListener(handleMediaChange);
    return () => mql.removeListener(handleMediaChange);
  }, []);

  const currentObj =
    hud.objectives.find((o) => !o.completed) ?? hud.objectives[hud.objectives.length - 1];
  const completedCount = hud.objectives.filter((o) => o.completed).length;

  const selectedHero =
    hud.selectedUnits.length === 1 && hud.selectedUnits[0].type === 'hero' ? hud.hero : null;
  const singleUnit = hud.selectedUnits.length === 1 ? hud.selectedUnits[0] : null;
  const selectedBld = hud.selectedBuilding;
  const selectedBldBp = selectedBld ? BUILDING_BLUEPRINTS[selectedBld.type] : null;
  const v14 = hud.v14Core;

  const handleMinimapPointer = (e: React.PointerEvent<HTMLCanvasElement>) => {
    e.stopPropagation();
    onMinimapNav(e.clientX, e.clientY, e.currentTarget);
  };

  const isDuplicateRespawnBanner = Boolean(
    v14 &&
      v14.avatarRespawnSec > 0 &&
      hud.bannerMessage &&
      (hud.bannerMessage === 'Аватар возрождается у Камня Душ' ||
        /^Аватар пал! Возрождение у Камня Душ/.test(hud.bannerMessage))
  );

  const renderBuildingButton = (
    bt: BuildingType,
    onAfterSelect: () => void,
    isPortraitBar: boolean
  ) => {
    const bp = BUILDING_BLUEPRINTS[bt];
    const active = hud.buildMode === bt;
    const affordable =
      hud.resources.gold >= bp.cost.gold &&
      hud.resources.wood >= bp.cost.wood &&
      hud.resources.stone >= bp.cost.stone;
    const BuildIcon =
      bt === 'barracks'
        ? Tent
        : bt === 'archer_range'
        ? BowArrow
        : bt === 'farm'
        ? Wheat
        : BrickWallShield;
    return (
      <button
        key={bt}
        type="button"
        aria-pressed={active}
        aria-label={`${BUILDING_LABELS_RU[bt]} (${bp.cost.wood} дерева, ${bp.cost.gold} золота${bp.cost.stone > 0 ? `, ${bp.cost.stone} камня` : ''})`}
        onClick={() => {
          onToggleBuildMode(active ? null : bt);
          onAfterSelect();
        }}
        style={{ WebkitTouchCallout: 'none' }}
        className={`${
          isPortraitBar ? 'min-w-[44px] min-h-[48px] px-1 py-1' : 'min-w-[74px] min-h-[48px] px-1 py-0.5'
        } flex flex-col items-center justify-center gap-0.5 rounded border transition-colors cursor-pointer ${
          active
            ? 'bg-[#c49a45] text-[#101218] border-[#facc15]/80'
            : affordable
            ? 'bg-[#181c26]/95 hover:bg-[#222836] text-[#eae3d2] border-[#2f3647]'
            : 'bg-[#141720]/90 border-[#252a36] text-[#8f96a8] opacity-55'
        }`}
      >
        <BuildIcon size={20} strokeWidth={2} aria-hidden="true" />
        <span
          className="flex items-center justify-center gap-1 text-[9.5px] font-mono-num leading-none whitespace-nowrap"
          aria-hidden="true"
        >
          {bp.cost.wood > 0 && (
            <span
              className={`inline-flex items-center gap-px ${
                active
                  ? 'text-[#101218]'
                  : hud.resources.wood < bp.cost.wood
                  ? 'text-[#f87171]'
                  : 'text-[#a3e635]'
              }`}
            >
              <Trees size={8} strokeWidth={2.2} />
              {bp.cost.wood}
            </span>
          )}
          {bp.cost.gold > 0 && (
            <span
              className={`inline-flex items-center gap-px ${
                active
                  ? 'text-[#101218]'
                  : hud.resources.gold < bp.cost.gold
                  ? 'text-[#f87171]'
                  : 'text-[#facc15]'
              }`}
            >
              <Gem size={8} strokeWidth={2.2} />
              {bp.cost.gold}
            </span>
          )}
          {bp.cost.stone > 0 && (
            <span
              className={`inline-flex items-center gap-px ${
                active
                  ? 'text-[#101218]'
                  : hud.resources.stone < bp.cost.stone
                  ? 'text-[#f87171]'
                  : 'text-[#cbd5e1]'
              }`}
            >
              <Mountain size={8} strokeWidth={2.2} />
              {bp.cost.stone}
            </span>
          )}
        </span>
      </button>
    );
  };

  /* Landscape Single-Row Construction HUD: [Barracks][Archery][Farm][Tower] | [Wood][Gold][Stone] | [Close] */
  const renderLandscapeBuildRow = (onClose: () => void) => (
    <div className="flex items-center gap-1">
      {BUILD_OPTIONS.map((bt) => renderBuildingButton(bt, onClose, false))}
      <div className="w-px h-7 bg-[#262d3d] mx-0.5 shrink-0" aria-hidden="true" />
      <button
        type="button"
        aria-label="Добыча: Лес"
        onClick={() => {
          onAssignLaborer('wood');
          onClose();
        }}
        style={{ WebkitTouchCallout: 'none' }}
        className="w-11 h-11 min-w-[44px] min-h-[44px] flex items-center justify-center bg-[#1a221c]/95 hover:bg-[#233026] border border-[#3a543f] rounded text-[#a3e635] cursor-pointer shrink-0"
      >
        <Trees size={20} strokeWidth={2} aria-hidden="true" />
      </button>
      <button
        type="button"
        aria-label="Добыча: Руда"
        onClick={() => {
          onAssignLaborer('gold');
          onClose();
        }}
        style={{ WebkitTouchCallout: 'none' }}
        className="w-11 h-11 min-w-[44px] min-h-[44px] flex items-center justify-center bg-[#242014]/95 hover:bg-[#332c19] border border-[#6e5a23] rounded text-[#facc15] cursor-pointer shrink-0"
      >
        <Gem size={20} strokeWidth={2} aria-hidden="true" />
      </button>
      <button
        type="button"
        aria-label="Добыча: Камень"
        onClick={() => {
          onAssignLaborer('stone');
          onClose();
        }}
        style={{ WebkitTouchCallout: 'none' }}
        className="w-11 h-11 min-w-[44px] min-h-[44px] flex items-center justify-center bg-[#1c2128]/95 hover:bg-[#262d37] border border-[#424d5c] rounded text-[#cbd5e1] cursor-pointer shrink-0"
      >
        <Mountain size={20} strokeWidth={2} aria-hidden="true" />
      </button>
      <div className="w-px h-7 bg-[#262d3d] mx-0.5 shrink-0" aria-hidden="true" />
      <button
        type="button"
        onClick={onClose}
        aria-label="Закрыть панель"
        style={{ WebkitTouchCallout: 'none' }}
        className="w-11 h-11 min-w-[44px] min-h-[44px] flex items-center justify-center bg-[#181c26]/95 hover:bg-[#252c3c] border border-[#c49a45]/40 rounded text-[#d6cfc0] cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#facc15]"
      >
        <X size={18} strokeWidth={2} aria-hidden="true" />
      </button>
    </div>
  );

  /* Portrait Minimal Contextual Construction HUD: 4 full-width single-line building buttons + compact floating [Worker][Close] pill */
  const renderPortraitBuildRow = (onClose: () => void) =>
    portraitWorkerPicker ? (
      <div
        onPointerDown={(e) => e.stopPropagation()}
        onTouchStart={(e) => e.stopPropagation()}
        onContextMenu={(e) => e.preventDefault()}
        className="pointer-events-auto w-full bg-[#10131a]/88 backdrop-blur-sm border border-[#c49a45]/40 rounded-lg p-1 shadow-xl flex items-center justify-between gap-1 select-none"
      >
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setPortraitWorkerPicker(false)}
            aria-label="Назад к постройкам"
            style={{ WebkitTouchCallout: 'none' }}
            className="w-11 h-11 min-w-[44px] min-h-[44px] flex items-center justify-center bg-[#181c26]/95 hover:bg-[#222836] border border-[#2f3647] rounded text-[#eae3d2] cursor-pointer shrink-0"
          >
            <ArrowLeft size={18} strokeWidth={2} aria-hidden="true" />
          </button>
          <div className="w-px h-7 bg-[#262d3d] mx-0.5 shrink-0" aria-hidden="true" />
          <button
            type="button"
            aria-label="Добыча: Лес"
            onClick={() => {
              onAssignLaborer('wood');
              setPortraitWorkerPicker(false);
            }}
            style={{ WebkitTouchCallout: 'none' }}
            className="w-11 h-11 min-w-[44px] min-h-[44px] flex items-center justify-center bg-[#1a221c]/95 hover:bg-[#233026] border border-[#3a543f] rounded text-[#a3e635] cursor-pointer shrink-0"
          >
            <Trees size={20} strokeWidth={2} aria-hidden="true" />
          </button>
          <button
            type="button"
            aria-label="Добыча: Руда"
            onClick={() => {
              onAssignLaborer('gold');
              setPortraitWorkerPicker(false);
            }}
            style={{ WebkitTouchCallout: 'none' }}
            className="w-11 h-11 min-w-[44px] min-h-[44px] flex items-center justify-center bg-[#242014]/95 hover:bg-[#332c19] border border-[#6e5a23] rounded text-[#facc15] cursor-pointer shrink-0"
          >
            <Gem size={20} strokeWidth={2} aria-hidden="true" />
          </button>
          <button
            type="button"
            aria-label="Добыча: Камень"
            onClick={() => {
              onAssignLaborer('stone');
              setPortraitWorkerPicker(false);
            }}
            style={{ WebkitTouchCallout: 'none' }}
            className="w-11 h-11 min-w-[44px] min-h-[44px] flex items-center justify-center bg-[#1c2128]/95 hover:bg-[#262d37] border border-[#424d5c] rounded text-[#cbd5e1] cursor-pointer shrink-0"
          >
            <Mountain size={20} strokeWidth={2} aria-hidden="true" />
          </button>
        </div>
        <button
          type="button"
          onClick={() => {
            setPortraitWorkerPicker(false);
            onClose();
          }}
          aria-label="Закрыть панель"
          style={{ WebkitTouchCallout: 'none' }}
          className="w-11 h-11 min-w-[44px] min-h-[44px] flex items-center justify-center bg-[#181c26]/95 hover:bg-[#252c3c] border border-[#c49a45]/40 rounded text-[#d6cfc0] cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#facc15]"
        >
          <X size={18} strokeWidth={2} aria-hidden="true" />
        </button>
      </div>
    ) : (
      <>
        <div
          onPointerDown={(e) => e.stopPropagation()}
          onTouchStart={(e) => e.stopPropagation()}
          onContextMenu={(e) => e.preventDefault()}
          className="pointer-events-auto w-fit bg-[#10131a]/88 backdrop-blur-sm border border-[#c49a45]/40 rounded-lg p-0.5 shadow-lg flex items-center gap-1 select-none"
        >
          <button
            type="button"
            onClick={() => setPortraitWorkerPicker(true)}
            aria-label="Назначить рабочих"
            style={{ WebkitTouchCallout: 'none' }}
            className="w-11 h-11 min-w-[44px] min-h-[44px] flex items-center justify-center bg-[#1a221c]/95 hover:bg-[#233026] border border-[#3a543f] rounded text-[#a3e635] cursor-pointer"
          >
            <Pickaxe size={20} strokeWidth={2} aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label="Закрыть панель"
            style={{ WebkitTouchCallout: 'none' }}
            className="w-11 h-11 min-w-[44px] min-h-[44px] flex items-center justify-center bg-[#181c26]/95 hover:bg-[#252c3c] border border-[#c49a45]/40 rounded text-[#d6cfc0] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#facc15]"
          >
            <X size={18} strokeWidth={2} aria-hidden="true" />
          </button>
        </div>
        <div
          onPointerDown={(e) => e.stopPropagation()}
          onTouchStart={(e) => e.stopPropagation()}
          onContextMenu={(e) => e.preventDefault()}
          className="pointer-events-auto w-full bg-[#10131a]/88 backdrop-blur-sm border border-[#c49a45]/40 rounded-lg p-1 shadow-xl grid grid-cols-4 gap-1 select-none"
        >
          {BUILD_OPTIONS.map((bt) => renderBuildingButton(bt, onClose, true))}
        </div>
      </>
    );

  const renderMicroMapContent = (mapSize: number, onClose: () => void) => (
    <div className="flex items-center gap-1.5">
      <canvas
        ref={mobileMinimapRef}
        width={mapSize}
        height={mapSize}
        onPointerDown={handleMinimapPointer}
        onPointerMove={(e) => {
          if (e.buttons === 1) handleMinimapPointer(e);
        }}
        style={{ width: `${mapSize}px`, height: `${mapSize}px` }}
        className="rounded border border-[#2a3140] cursor-crosshair block shrink-0"
      />
      <div className="grid grid-cols-2 gap-1">
        <button
          type="button"
          onClick={onZoomIn}
          disabled={hud.cameraZoom >= 2.98}
          aria-label="Приблизить карту"
          style={{ WebkitTouchCallout: 'none' }}
          className="w-11 h-11 min-w-[44px] min-h-[44px] flex items-center justify-center bg-[#181c26]/95 hover:bg-[#222836] disabled:opacity-40 border border-[#2f3647] rounded text-[#eae3d2] cursor-pointer"
        >
          <Plus size={20} strokeWidth={2} aria-hidden="true" />
        </button>
        <button
          type="button"
          onClick={onClose}
          aria-label="Закрыть панель"
          style={{ WebkitTouchCallout: 'none' }}
          className="w-11 h-11 min-w-[44px] min-h-[44px] flex items-center justify-center bg-[#181c26]/95 hover:bg-[#252c3c] border border-[#c49a45]/40 rounded text-[#d6cfc0] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#facc15]"
        >
          <X size={18} strokeWidth={2} aria-hidden="true" />
        </button>
        <button
          type="button"
          onClick={onZoomOut}
          disabled={hud.cameraZoom <= 1.02}
          aria-label="Отдалить карту"
          style={{ WebkitTouchCallout: 'none' }}
          className="w-11 h-11 min-w-[44px] min-h-[44px] flex items-center justify-center bg-[#181c26]/95 hover:bg-[#222836] disabled:opacity-40 border border-[#2f3647] rounded text-[#eae3d2] cursor-pointer"
        >
          <Minus size={20} strokeWidth={2} aria-hidden="true" />
        </button>
        <button
          type="button"
          onClick={onResetCamera}
          aria-label="Сбросить камеру"
          style={{ WebkitTouchCallout: 'none' }}
          className="w-11 h-11 min-w-[44px] min-h-[44px] flex items-center justify-center bg-[#181c26]/95 hover:bg-[#222836] border border-[#c49a45]/45 rounded text-[#facc15] cursor-pointer"
        >
          <Crosshair size={20} strokeWidth={2} aria-hidden="true" />
        </button>
      </div>
    </div>
  );

  return (
    <div className="pointer-events-none fixed inset-0 z-10 flex flex-col justify-between">
      {/* TOP BAR — 2 responsive rows on mobile (<640px), single clean row on sm+/desktop, floating pills in compact landscape (DEF-11.5-02) */}
      <header
        className={
          isCompactLandscape
            ? 'pointer-events-none flex flex-row items-start justify-between gap-2 px-2 pt-1 text-xs'
            : 'pointer-events-auto flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between sm:gap-2 px-2 py-1 sm:px-3 lg:px-4 sm:py-2 bg-[#10131a]/96 border-b border-[#c49a45]/30 text-xs'
        }
      >
        {/* Row 1 (mobile) / Left+Right clusters via sm:contents */}
        <div
          className={
            isCompactLandscape
              ? 'contents'
              : 'flex items-center justify-between gap-1.5 min-w-0 sm:contents'
          }
        >
          {/* Resources Cluster */}
          <div
            data-hud-pill={isCompactLandscape ? 'resources' : undefined}
            className={`flex items-center gap-2 sm:gap-3 lg:gap-4 font-mono-num shrink-0 order-1 ${
              isCompactLandscape
                ? 'pointer-events-auto px-2.5 py-1.5 rounded-md bg-[#10131a]/92 border border-[#c49a45]/35 shadow-lg'
                : ''
            }`}
          >
            <div className="flex items-center gap-1" title="Золото / Руда">
              <svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true">
                <circle cx="8" cy="8" r="6" fill="#eab308" stroke="#fef08a" strokeWidth="1.2" />
              </svg>
              <span className="font-semibold text-[#facc15]">{hud.resources.gold}</span>
            </div>
            <div className="flex items-center gap-1" title="Древесина">
              <svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true">
                <path d="M8 2L13 11H3L8 2Z" fill="#65a30d" />
                <rect x="7" y="11" width="2" height="3" fill="#78350f" />
              </svg>
              <span className="font-semibold text-[#a3e635]">{hud.resources.wood}</span>
            </div>
            <div className="flex items-center gap-1" title="Камень">
              <svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true">
                <polygon points="3,13 5,5 11,4 14,13" fill="#94a3b8" />
              </svg>
              <span className="font-semibold text-[#cbd5e1]">{hud.resources.stone}</span>
            </div>
            <div
              className={`${isCompactLandscape ? 'flex' : 'hidden sm:flex'} items-center gap-1 text-[#d6cfc0]`}
              title="Лимит армии"
            >
              <span className="text-[#8f8879]">Отр</span>
              <span className="font-semibold">
                {hud.popUsed}/{hud.popCap}
              </span>
            </div>
            {v14 && !isCompactLandscape && (
              <div
                className="hidden lg:flex items-center gap-3 pl-2 border-l border-[#2a3142] text-[11px]"
                title="Магические показатели и казна Аватара"
              >
                <span className="text-[#38bdf8]">
                  Мана {v14.heroMana}/{v14.heroMaxMana}
                </span>
                <span
                  className={
                    v14.magicStrainStatus === 'critical'
                      ? 'text-[#f87171]'
                      : v14.magicStrainStatus === 'elevated'
                      ? 'text-[#fbbf24]'
                      : 'text-[#86efac]'
                  }
                >
                  Нагрузка {v14.magicStrainIndex}
                </span>
                <span className="text-[#facc15]">{v14.currencyTextRu}</span>
              </div>
            )}
          </div>

          {/* System Controls */}
          <div
            data-hud-pill={isCompactLandscape ? 'system' : undefined}
            className={`flex items-center gap-1 shrink-0 order-3 ${
              isCompactLandscape
                ? 'pointer-events-auto p-0.5 rounded-md bg-[#10131a]/92 border border-[#c49a45]/35 shadow-lg'
                : 'gap-1 sm:gap-1.5'
            }`}
          >
            {!isCompactLandscape && (
              <button
                type="button"
                onClick={onOpenInventory}
                aria-label={`Рюкзак (${v14?.corePartyInventory.length ?? hud.inventory.length})`}
                className="md:hidden relative min-h-[44px] min-w-[44px] w-11 h-11 rounded bg-[#181c26] hover:bg-[#222836] border border-[#c49a45]/45 text-[#facc15] flex items-center justify-center cursor-pointer"
              >
                <Backpack size={19} strokeWidth={2} aria-hidden="true" />
                <span className="absolute top-0.5 right-0.5 px-1 rounded bg-[#c49a45] text-[#101218] text-[9px] font-mono-num font-bold leading-tight">
                  {v14?.corePartyInventory.length ?? hud.inventory.length}
                </span>
              </button>
            )}
            <button
              type="button"
              onClick={onOpenV14Slice}
              className={`${
                isCompactLandscape ? 'min-h-[44px] min-w-[44px]' : 'min-h-[44px] sm:min-h-[34px]'
              } px-2 sm:px-2.5 py-1 rounded bg-[#1c2231] hover:bg-[#252d42] border border-[#c49a45]/50 text-[#facc15] font-semibold cursor-pointer whitespace-nowrap flex items-center gap-1`}
            >
              <span className={isCompactLandscape ? 'hidden' : 'hidden lg:inline'}>Лист героя</span>
              <span className={isCompactLandscape ? 'inline' : 'lg:hidden'}>Герой</span>
              {v14 && v14.unspentTotal > 0 && (
                <span className="px-1 py-0.5 rounded bg-[#c49a45] text-[#101218] text-[10px] font-mono-num font-bold leading-none">
                  +{v14.unspentTotal}
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={onToggleMute}
              className={`${
                isCompactLandscape
                  ? 'inline-flex min-h-[44px] min-w-[44px]'
                  : 'hidden sm:inline-flex min-h-[34px]'
              } items-center justify-center px-2 lg:px-2.5 py-1 rounded bg-[#181c26] hover:bg-[#222836] border border-[#2d3444] text-[#d6cfc0] cursor-pointer whitespace-nowrap`}
            >
              {hud.muted ? 'Без звука' : 'Звук'}
            </button>
            {!isCompactLandscape && (
              <>
                <button
                  type="button"
                  onClick={() => setShowCombatLog((v) => !v)}
                  className={`hidden sm:inline-flex items-center min-h-[34px] px-2 lg:px-2.5 py-1 rounded border text-xs cursor-pointer whitespace-nowrap ${
                    showCombatLog
                      ? 'bg-[#242c3e] border-[#c49a45]/60 text-[#facc15]'
                      : 'bg-[#181c26] hover:bg-[#222836] border-[#2d3444] text-[#d6cfc0]'
                  }`}
                >
                  Журнал
                </button>
                <button
                  type="button"
                  onClick={onSave}
                  className="hidden lg:inline-flex items-center min-h-[34px] px-2.5 py-1 rounded bg-[#181c26] hover:bg-[#222836] border border-[#2d3444] text-[#d6cfc0] cursor-pointer whitespace-nowrap"
                >
                  Сохранить
                </button>
              </>
            )}
            <button
              type="button"
              onClick={onPause}
              className={`${
                isCompactLandscape ? 'min-h-[44px] min-w-[44px]' : 'min-h-[44px] sm:min-h-[34px]'
              } px-2 sm:px-2.5 py-1 rounded bg-[#181c26] hover:bg-[#222836] border border-[#c49a45]/40 text-[#eae3d2] cursor-pointer whitespace-nowrap`}
            >
              Меню
            </button>
          </div>
        </div>

        {/* Row 2 (mobile) / Center Objectives cluster (sm+ / compact landscape) + Mobile Journal & Army Controls Triggers */}
        <div
          className={`flex items-center gap-1.5 min-w-0 ${
            isCompactLandscape
              ? 'pointer-events-none flex-1 justify-center order-2'
              : 'sm:flex-1 sm:justify-center sm:order-2'
          }`}
        >
          <div
            data-hud-pill={isCompactLandscape ? 'objectives' : undefined}
            className={`relative min-w-0 ${
              isCompactLandscape
                ? 'pointer-events-auto flex-initial max-w-[180px]'
                : 'flex-1 sm:flex-initial sm:max-w-[230px] lg:max-w-xs'
            }`}
          >
            <button
              type="button"
              onClick={() => setShowObjectives((s) => !s)}
              className={`w-full ${
                isCompactLandscape
                  ? 'min-h-[44px] bg-[#10131a]/92 shadow-lg'
                  : 'min-h-[44px] sm:min-h-[34px] bg-[#181c26]'
              } flex items-center gap-1.5 sm:gap-2 px-2.5 py-1.5 rounded hover:bg-[#202634] border border-[#c49a45]/35 text-[#eae3d2] cursor-pointer`}
            >
              <span className="text-[11px] font-mono-num text-[#c49a45] shrink-0">
                {completedCount}/{hud.objectives.length}
              </span>
              <span className="truncate text-xs font-medium text-left">{currentObj?.title}</span>
            </button>

            {showObjectives && (
              <div className="absolute left-0 sm:left-1/2 sm:-translate-x-1/2 mt-2 w-[min(18rem,calc(100vw-1rem))] sm:w-80 max-h-[calc(100dvh-5rem)] overflow-y-auto overscroll-contain touch-pan-y custom-scroll bg-[#12151e] border border-[#c49a45]/45 rounded-md p-3.5 shadow-2xl z-30">
                <div className="flex items-center justify-between mb-2 pb-1.5 border-b border-[#252b38]">
                  <span className="font-display text-sm font-bold text-[#eae3d2]">
                    Задачи сектора
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowObjectives(false)}
                    className="min-h-[44px] min-w-[44px] px-2 text-xs text-[#9e9788] hover:text-[#eae3d2] cursor-pointer"
                  >
                    Закрыть
                  </button>
                </div>
                <ul className="flex flex-col gap-2">
                  {hud.objectives.map((obj, idx) => (
                    <li key={obj.id} className="flex items-start justify-between gap-2 text-xs">
                      <span
                        className={obj.completed ? 'text-[#4ade80] line-through' : 'text-[#eae3d2]'}
                      >
                        {idx + 1}. {obj.title}
                      </span>
                      <span className="font-mono-num text-[11px] text-[#9e9788] shrink-0">
                        {obj.progressText}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>

          {/* Mobile-only compact entry points for Combat Log & Squad Groups/Formations (DEF-03) */}
          {!isCompactLandscape && (
            <>
              <button
                type="button"
                onClick={() => setShowCombatLog((v) => !v)}
                className={`sm:hidden shrink-0 min-h-[44px] px-2.5 rounded border text-xs font-medium cursor-pointer whitespace-nowrap ${
                  showCombatLog
                    ? 'bg-[#242c3e] border-[#c49a45]/60 text-[#facc15]'
                    : 'bg-[#181c26] border-[#2d3444] text-[#d6cfc0]'
                }`}
              >
                Журнал
              </button>
              <button
                type="button"
                onClick={() => setMobileDrawer((d) => (d === 'army' ? 'none' : 'army'))}
                className={`md:hidden shrink-0 min-h-[44px] sm:min-h-[34px] px-2.5 rounded border text-xs font-semibold cursor-pointer whitespace-nowrap ${
                  mobileDrawer === 'army'
                    ? 'bg-[#c49a45] border-[#c49a45] text-[#101218]'
                    : 'bg-[#181c26] border-[#c49a45]/40 text-[#eae3d2]'
                }`}
              >
                Строй
              </button>
            </>
          )}
        </div>
      </header>

      {/* Center Top Notification, Respawn Notice & Build Mode Banner (padded away from right zoom bar — DEF-05 & DEF-07) */}
      <div className="flex flex-col items-center gap-1.5 mt-2 pl-2.5 pr-[68px] sm:px-16">
        {v14 && v14.avatarRespawnSec > 0 && (
          <div className="max-w-full px-3.5 py-1.5 rounded bg-[#1a1322]/96 border border-[#38bdf8]/60 text-xs sm:text-sm text-[#bae6fd] shadow-lg text-center font-mono-num">
            Аватар возрождается у Камня Душ: {v14.avatarRespawnSec} с
            {v14.activeMinionsCount > 0
              ? ` · Автономность нежити: ${v14.residualAutonomyPool}`
              : ''}
          </div>
        )}
        {hud.buildMode && (
          <div className="pointer-events-auto max-w-full flex flex-wrap items-center justify-center gap-2 px-3.5 py-1.5 rounded bg-[#12161f]/96 border border-[#c49a45] text-xs text-[#eae3d2] shadow-lg">
            <span>
              Постройка: <strong>{BUILDING_LABELS_RU[hud.buildMode]}</strong> — выберите свободную
              клетку
            </span>
            <button
              type="button"
              onClick={() => onToggleBuildMode(null)}
              className="min-h-[44px] min-w-[44px] px-3 py-1 bg-[#7f1d1d] hover:bg-[#991b1b] text-white rounded cursor-pointer"
            >
              Отмена
            </button>
          </div>
        )}
        {hud.bannerMessage && !isDuplicateRespawnBanner && (
          <div className="max-w-full px-3.5 py-1.5 rounded bg-[#11141c]/96 border border-[#c49a45]/40 text-xs sm:text-sm text-[#f3ead8] shadow-lg text-center">
            {hud.bannerMessage}
          </div>
        )}
      </div>

      {/* Collapsible Live Combat & Event Log (safe positioning below mobile 2-row header — DEF-03, DEF-05) */}
      {showCombatLog && v14 && (
        <div
          onPointerDown={(e) => e.stopPropagation()}
          className="pointer-events-auto fixed left-2.5 right-[68px] sm:right-auto top-[112px] sm:top-14 z-20 sm:w-72 bg-[#10131a]/96 border border-[#c49a45]/40 rounded-md p-2.5 shadow-xl"
        >
          <div className="flex items-center justify-between pb-1 mb-1.5 border-b border-[#252b38]">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-[#c49a45]">
              Журнал боя
            </span>
            <button
              type="button"
              onClick={() => setShowCombatLog(false)}
              aria-label="Закрыть журнал боя"
              className="min-h-[44px] min-w-[44px] -my-2 -mr-1.5 flex items-center justify-center text-xs text-[#9e9788] hover:text-[#eae3d2] cursor-pointer"
            >
              ✕
            </button>
          </div>
          {v14.combatLog.length === 0 ? (
            <p className="text-[11px] text-[#7e8596]">Событий боя пока нет.</p>
          ) : (
            <ul className="flex flex-col gap-1 max-h-40 overflow-y-auto custom-scroll text-[11px]">
              {v14.combatLog.slice(0, 8).map((entry) => (
                <li key={entry.id} className={COMBAT_LOG_COLOR[entry.kind] ?? 'text-[#e8e1d1]'}>
                  {entry.text}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {/* Fixed Camera Controls (Zoom In, Zoom Out, Reset Camera — offset below mobile 2-row header) */}
      <div
        onPointerDown={(e) => e.stopPropagation()}
        onTouchStart={(e) => e.stopPropagation()}
        className={`pointer-events-auto fixed z-20 flex flex-col items-center gap-1 bg-[#10131a]/96 border border-[#c49a45]/35 rounded-md p-1 shadow-xl ${
          isCompactLandscape ? 'right-2 top-[54px]' : 'right-2 top-[112px] sm:right-2.5 sm:top-14'
        }`}
      >
        <button
          type="button"
          onClick={onZoomIn}
          disabled={hud.cameraZoom >= 2.98}
          aria-label="Приблизить"
          title="Приблизить"
          className={`${
            isCompactLandscape ? 'w-11 h-11' : 'w-11 h-11 md:w-9 md:h-9'
          } flex items-center justify-center rounded bg-[#181c26] hover:bg-[#232939] active:scale-95 disabled:opacity-40 text-[#eae3d2] text-base font-bold cursor-pointer`}
        >
          +
        </button>
        <span className="text-[10px] font-mono-num text-[#c49a45] leading-none py-0.5">
          {hud.cameraZoom.toFixed(1)}x
        </span>
        <button
          type="button"
          onClick={onZoomOut}
          disabled={hud.cameraZoom <= 1.02}
          aria-label="Отдалить"
          title="Отдалить"
          className={`${
            isCompactLandscape ? 'w-11 h-11' : 'w-11 h-11 md:w-9 md:h-9'
          } flex items-center justify-center rounded bg-[#181c26] hover:bg-[#232939] active:scale-95 disabled:opacity-40 text-[#eae3d2] text-base font-bold cursor-pointer`}
        >
          -
        </button>
        <button
          type="button"
          onClick={onResetCamera}
          aria-label="Сброс камеры"
          title="Сбросить камеру (R)"
          className={`${
            isCompactLandscape ? 'w-11 h-11' : 'w-11 h-11 md:w-9 md:h-9'
          } flex items-center justify-center rounded bg-[#181c26] hover:bg-[#232939] active:scale-95 border-t border-[#262d3c] text-[#facc15] cursor-pointer`}
        >
          <svg
            width="16"
            height="16"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <circle cx="12" cy="12" r="3" />
            <path d="M12 2v4M12 18v4M2 12h4M18 12h4" />
          </svg>
        </button>
      </div>

      {/* DESKTOP BOTTOM DOCK (disabled in compact smartphone landscape — DEF-11.5-02) */}
      {!isCompactLandscape && (
      <div className="hidden md:flex items-end justify-between gap-3 p-3 mt-auto">
        {/* Bottom-Left: Minimap + Quick Select + 6 Control Groups (§292.7) */}
        <div className="pointer-events-auto flex flex-col gap-1.5 bg-[#10131a]/96 border border-[#c49a45]/35 rounded-md p-2.5 shadow-xl">
          <canvas
            ref={desktopMinimapRef}
            width={148}
            height={148}
            onPointerDown={handleMinimapPointer}
            onPointerMove={(e) => {
              if (e.buttons === 1) handleMinimapPointer(e);
            }}
            className="w-[148px] h-[148px] rounded border border-[#2a3140] cursor-crosshair block"
          />
          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              onClick={onSelectHero}
              className="py-1.5 px-2 bg-[#1a202c] hover:bg-[#252d3d] border border-[#c49a45]/40 rounded text-[11px] font-semibold text-[#facc15] cursor-pointer whitespace-nowrap"
            >
              Аватар (Space)
            </button>
            <button
              type="button"
              onClick={onSelectArmy}
              className="py-1.5 px-2 bg-[#1a202c] hover:bg-[#252d3d] border border-[#323a4d] rounded text-[11px] font-semibold text-[#eae3d2] cursor-pointer whitespace-nowrap"
            >
              Армия
            </button>
          </div>
          {v14 && (
            <div className="grid grid-cols-6 gap-1" title="Группы 1–6: клик — выбрать, Ctrl+клик — назначить">
              {CONTROL_SLOTS.map((slot) => {
                const count = v14.controlGroupCounts[slot] ?? 0;
                return (
                  <button
                    key={slot}
                    type="button"
                    onClick={(e) => {
                      if (e.ctrlKey || e.metaKey) onAssignControlGroup(slot);
                      else onRecallControlGroup(slot);
                    }}
                    className={`py-1 rounded border text-[10px] font-mono-num cursor-pointer ${
                      count > 0
                        ? 'bg-[#1f2636] border-[#c49a45]/60 text-[#facc15]'
                        : 'bg-[#151922] border-[#262d3c] text-[#7e8596]'
                    }`}
                  >
                    {slot}
                    {count > 0 ? `(${count})` : ''}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Bottom-Center: Selection Inspector & Live Customizable Action Bar */}
        <div className="pointer-events-auto flex-1 max-w-xl bg-[#10131a]/96 border border-[#c49a45]/35 rounded-md p-3 shadow-xl min-h-[142px] flex flex-col justify-between">
          {selectedHero ? (
            <div className="flex flex-col gap-2">
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-display text-sm font-bold text-[#facc15]">
                      {v14?.actionBar.activeHeroNameRu ?? 'Аватар'}
                    </span>
                    <span className="text-xs font-mono-num text-[#c49a45]">
                      Ур. {v14?.actionBar.activeHeroLevel ?? selectedHero.level ?? 1} ·{' '}
                      {v14?.specializationRu ?? 'Гибрид'}
                    </span>
                    {v14 && v14.actionBar.partyHeroes.length > 1 && (
                      <div className="inline-flex items-center gap-1">
                        {v14.actionBar.partyHeroes.map((ph) => (
                          <button
                            key={ph.heroId}
                            type="button"
                            onClick={() => onSelectBarHero(ph.heroId)}
                            className={`px-2 py-0.5 rounded border text-[10px] font-semibold cursor-pointer ${
                              ph.heroId === v14.actionBar.activeHeroId
                                ? 'bg-[#c49a45] text-[#101218] border-[#facc15]'
                                : 'bg-[#171c28] text-[#cbd5e1] border-[#2d3548]'
                            }`}
                          >
                            {ph.shortNameRu}
                          </button>
                        ))}
                      </div>
                    )}
                    {v14 && (v14.activeMinionsCount > 0 || v14.dormantMinionsCount > 0) && (
                      <span className="text-[11px] font-mono-num text-[#38bdf8]">
                        Скелеты: {v14.activeMinionsCount} акт.
                        {v14.dormantMinionsCount > 0 ? ` / ${v14.dormantMinionsCount} сон` : ''}
                      </span>
                    )}
                  </div>
                  <div className="text-xs font-mono-num text-[#cbd5e1] mt-0.5">
                    HP {v14?.actionBar.activeHeroHp ?? Math.ceil(selectedHero.hp)}/
                    {v14?.actionBar.activeHeroMaxHp ?? selectedHero.maxHp} · MP{' '}
                    {v14?.actionBar.activeHeroMana ?? v14?.heroMana ?? 0}/
                    {v14?.actionBar.activeHeroMaxMana ?? v14?.heroMaxMana ?? 0} · АТК{' '}
                    {selectedHero.baseAtk} · БРН {selectedHero.baseArmor} · XP{' '}
                    {selectedHero.xp ?? 0}/{selectedHero.xpToNext ?? 100}
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  {v14 && (
                    <>
                      <button
                        type="button"
                        onClick={() =>
                          onSetBarPage((v14.actionBar.activePage + 1) % v14.actionBar.pageCount)
                        }
                        title="Переключить страницу панели умений"
                        className="px-2 py-1.5 bg-[#181f2e] hover:bg-[#232d42] border border-[#323b52] rounded text-xs font-mono-num font-bold text-[#7dd3fc] cursor-pointer whitespace-nowrap"
                      >
                        Стр.{v14.actionBar.activePage + 1}/{v14.actionBar.pageCount}
                      </button>
                      <button
                        type="button"
                        onClick={() => setSpellbookSheetOpen(true)}
                        className="px-2.5 py-1.5 bg-[#231f14] hover:bg-[#332d1c] border border-[#c49a45]/65 rounded text-xs font-semibold text-[#facc15] inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                      >
                        <BookOpen size={14} strokeWidth={2} aria-hidden="true" />
                        <span>Гримуар</span>
                      </button>
                    </>
                  )}
                  <button
                    type="button"
                    onClick={onOpenInventory}
                    className="px-3 py-1.5 bg-[#1f2533] hover:bg-[#2a3245] border border-[#c49a45]/50 rounded text-xs font-semibold text-[#eae3d2] cursor-pointer whitespace-nowrap"
                  >
                    Рюкзак ({v14?.corePartyInventory.length ?? hud.inventory.length})
                  </button>
                </div>
              </div>

              {/* Customizable Ability Slots (dynamic columns — FA-09R-09, D2-A belt removed) */}
              {v14 && (
                <div
                  style={{
                    gridTemplateColumns: `repeat(${v14.actionBar.slotsPerPage}, minmax(0, 1fr))`,
                  }}
                  className="grid gap-1"
                >
                  {v14.actionBar.slots.map((slot) => {
                    const SlotIcon =
                      slot.status === 'unlearned_or_locked'
                        ? Lock
                        : slot.assignment?.kind === 'skill'
                          ? getCombatSkillIcon(slot.assignment.skillId)
                          : slot.assignment?.kind === 'spell'
                            ? getSpellIcon(slot.assignment.spellId)
                            : Plus;
                    return (
                      <button
                        key={slot.slotIndex}
                        type="button"
                        aria-disabled={Boolean(slot.assignment && !slot.canActivate)}
                        onClick={() =>
                          slot.assignment
                            ? onActivateActionSlot(slot.slotIndex)
                            : setSpellbookSheetOpen(true)
                        }
                        title={`${slot.nameRu} (${slot.hotkey}) — ${slot.statusNoteRu}`}
                        className={`min-h-[38px] py-1 px-1.5 rounded text-[11px] font-semibold inline-flex items-center justify-center gap-1 cursor-pointer truncate ${getActionSlotButtonClasses(
                          slot
                        )}`}
                      >
                        <SlotIcon size={15} strokeWidth={2} className="shrink-0" aria-hidden="true" />
                        <span className="truncate">
                          {slot.status === 'cooldown'
                            ? `${slot.cooldownRemainingSec}с`
                            : slot.shortLabelRu}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          ) : singleUnit ? (
            <div className="flex flex-col justify-between gap-2 h-full">
              <div className="flex items-center justify-between">
                <div>
                  <div className="font-display text-sm font-bold text-[#eae3d2]">
                    {UNIT_LABELS_RU[singleUnit.type] ?? singleUnit.name}
                  </div>
                  <div className="text-xs font-mono-num text-[#9e9788] mt-0.5">
                    HP {Math.ceil(singleUnit.hp)}/{singleUnit.maxHp} · АТК {singleUnit.baseAtk} · БРН{' '}
                    {singleUnit.baseArmor}
                  </div>
                </div>
                <span className="text-xs text-[#c49a45]">
                  {singleUnit.dormant
                    ? 'Покой (нет маны)'
                    : UNIT_ORDER_LABELS_RU[singleUnit.order] ?? singleUnit.order}
                </span>
              </div>
              <p className="text-xs text-[#a69f90]">
                {UNIT_BLUEPRINTS[singleUnit.type]?.description}
              </p>
            </div>
          ) : hud.selectedUnits.length > 1 ? (
            <div className="flex flex-col gap-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-display font-bold text-[#eae3d2]">
                  Выбран отряд ({hud.selectedUnits.length})
                </span>
                <span className="text-[#9e9788]">
                  Shift+ПКМ — точка · Alt+ПКМ — патруль
                </span>
              </div>
              <div className="flex flex-wrap gap-1.5 max-h-[82px] overflow-y-auto custom-scroll">
                {hud.selectedUnits.map((u) => (
                  <button
                    key={u.id}
                    type="button"
                    onClick={() => onSelectUnitId(u.id)}
                    className="px-2 py-1 rounded bg-[#191e29] hover:bg-[#252c3c] border border-[#323a4d] text-[11px] text-[#eae3d2] cursor-pointer font-mono-num"
                  >
                    {UNIT_LABELS_RU[u.type] ?? u.name} · {Math.ceil((u.hp / u.maxHp) * 100)}%
                  </button>
                ))}
              </div>
            </div>
          ) : selectedBld && selectedBldBp ? (
            <div className="flex flex-col gap-2">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <span className="font-display text-sm font-bold text-[#eae3d2]">
                    {BUILDING_LABELS_RU[selectedBld.type] ?? selectedBld.name}
                  </span>
                  <span className="ml-2 text-xs font-mono-num text-[#9e9788]">
                    HP {Math.ceil(selectedBld.hp)}/{selectedBld.maxHp}
                  </span>
                </div>
                {!selectedBld.constructed ? (
                  <span className="text-xs font-mono-num text-[#facc15]">
                    Строится {Math.round(selectedBld.buildProgress * 100)}%
                  </span>
                ) : selectedBld.faction === 'human' && selectedBld.hp < selectedBld.maxHp ? (
                  <button
                    type="button"
                    onClick={() => onRepairBuilding(selectedBld.id)}
                    className="px-2.5 py-1 bg-[#1e2d1f] hover:bg-[#283d29] border border-[#84cc16]/55 rounded text-xs font-semibold text-[#bef264] cursor-pointer whitespace-nowrap"
                  >
                    Ремонт (15Д)
                  </button>
                ) : null}
              </div>
              {selectedBld.constructed && selectedBld.faction === 'human' && selectedBld.hp < selectedBld.maxHp && (
                <div className="text-[11px] text-[#fbbf24]">
                  Постройка повреждена — очередь обучения на паузе до ремонта древесиной.
                </div>
              )}
              {selectedBld.constructed && selectedBldBp.trains ? (
                <div className="flex flex-wrap items-center gap-2">
                  {selectedBldBp.trains.map((uType) => {
                    const ubp = UNIT_BLUEPRINTS[uType];
                    return (
                      <button
                        key={uType}
                        type="button"
                        onClick={() => onTrainUnit(selectedBld.id, uType)}
                        className="px-3 py-1.5 bg-[#1b2230] hover:bg-[#252f42] border border-[#c49a45]/45 rounded text-xs text-[#eae3d2] cursor-pointer text-left"
                      >
                        <div className="font-semibold">
                          Нанять: {UNIT_LABELS_RU[uType] ?? ubp.name}
                        </div>
                        <div className="text-[11px] font-mono-num text-[#9e9788]">
                          {ubp.cost.gold}З {ubp.cost.wood > 0 ? `· ${ubp.cost.wood}Д` : ''}
                        </div>
                      </button>
                    );
                  })}
                  {selectedBld.queue.length > 0 && (
                    <div className="text-xs font-mono-num text-[#60a5fa] ml-auto">
                      {selectedBld.hp < selectedBld.maxHp ? 'Пауза: ' : 'Обучение: '}
                      {UNIT_LABELS_RU[selectedBld.queue[0].unitType]} (
                      {Math.ceil(selectedBld.queue[0].remaining)}с) · Очередь{' '}
                      {selectedBld.queue.length}
                    </div>
                  )}
                </div>
              ) : (
                <p className="text-xs text-[#9e9788]">{selectedBldBp.description}</p>
              )}
            </div>
          ) : (
            <div className="flex flex-col justify-center items-center h-full text-center text-xs text-[#8f8879]">
              <span>Выберите Аватара, воинов или постройку для отдачи приказов и найма.</span>
              <span className="mt-1">
                Совет: ПКМ по дереву, жиле или каменоломне отправляет рабочего · F/G/X — заклинания.
              </span>
            </div>
          )}
        </div>

        {/* Bottom-Right: Construction, Formations (§292.10) & Orders Card */}
        <div className="pointer-events-auto w-80 bg-[#10131a]/96 border border-[#c49a45]/35 rounded-md p-2.5 shadow-xl flex flex-col gap-2">
          <div className="grid grid-cols-2 gap-1 p-0.5 bg-[#181c26] rounded">
            <button
              type="button"
              onClick={() => setRightTab('build')}
              className={`py-1.5 text-xs font-semibold rounded cursor-pointer ${
                rightTab === 'build'
                  ? 'bg-[#c49a45] text-[#101218]'
                  : 'text-[#b5ae9e] hover:text-[#eae3d2]'
              }`}
            >
              Стройка и добыча
            </button>
            <button
              type="button"
              onClick={() => setRightTab('orders')}
              className={`py-1.5 text-xs font-semibold rounded cursor-pointer ${
                rightTab === 'orders'
                  ? 'bg-[#c49a45] text-[#101218]'
                  : 'text-[#b5ae9e] hover:text-[#eae3d2]'
              }`}
            >
              Приказы и строй
            </button>
          </div>

          {rightTab === 'build' ? (
            <div className="flex flex-col gap-1.5">
              <div className="grid grid-cols-2 gap-1.5">
                {BUILD_OPTIONS.map((bt) => {
                  const bp = BUILDING_BLUEPRINTS[bt];
                  const active = hud.buildMode === bt;
                  const affordable =
                    hud.resources.gold >= bp.cost.gold &&
                    hud.resources.wood >= bp.cost.wood &&
                    hud.resources.stone >= bp.cost.stone;
                  return (
                    <button
                      key={bt}
                      type="button"
                      onClick={() => onToggleBuildMode(active ? null : bt)}
                      className={`p-2 rounded border text-left transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#c49a45]/25 border-[#facc15]'
                          : affordable
                          ? 'bg-[#181c26] hover:bg-[#222836] border-[#2e3545]'
                          : 'bg-[#151820] border-[#252a36] opacity-55'
                      }`}
                    >
                      <div className="text-xs font-semibold text-[#eae3d2] truncate">
                        {BUILDING_LABELS_RU[bt]}
                      </div>
                      <div className="text-[10px] font-mono-num text-[#a69f90] mt-0.5">
                        {bp.cost.wood}Д · {bp.cost.gold}З
                        {bp.cost.stone > 0 ? ` · ${bp.cost.stone}К` : ''}
                      </div>
                    </button>
                  );
                })}
              </div>
              <div className="grid grid-cols-3 gap-1.5 pt-1 border-t border-[#232938]">
                <button
                  type="button"
                  onClick={() => onAssignLaborer('wood')}
                  className="py-1.5 px-2 bg-[#1a221c] hover:bg-[#233026] border border-[#3a543f] rounded text-[11px] font-medium text-[#a3e635] cursor-pointer"
                >
                  Лес
                </button>
                <button
                  type="button"
                  onClick={() => onAssignLaborer('gold')}
                  className="py-1.5 px-2 bg-[#242014] hover:bg-[#332c19] border border-[#6e5a23] rounded text-[11px] font-medium text-[#facc15] cursor-pointer"
                >
                  Руда
                </button>
                <button
                  type="button"
                  onClick={() => onAssignLaborer('stone')}
                  className="py-1.5 px-2 bg-[#1c2128] hover:bg-[#262d37] border border-[#424d5c] rounded text-[11px] font-medium text-[#cbd5e1] cursor-pointer"
                >
                  Камень
                </button>
              </div>
            </div>
          ) : (
            <div className="flex flex-col gap-2">
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={() => onCommand('follow_hero')}
                  className="py-2 px-2.5 bg-[#181c26] hover:bg-[#232938] border border-[#2f3647] rounded text-xs font-medium text-[#eae3d2] cursor-pointer"
                >
                  За Аватаром
                </button>
                <button
                  type="button"
                  onClick={() => onCommand('attack_move_forward')}
                  className="py-2 px-2.5 bg-[#2a1719] hover:bg-[#3b1e21] border border-[#7f1d1d] rounded text-xs font-medium text-[#fca5a5] cursor-pointer"
                >
                  Атака на восток
                </button>
                <button
                  type="button"
                  onClick={() => onCommand('stop')}
                  className="py-2 px-2.5 bg-[#181c26] hover:bg-[#232938] border border-[#2f3647] rounded text-xs font-medium text-[#eae3d2] cursor-pointer"
                >
                  Удерживать
                </button>
                <button
                  type="button"
                  onClick={onSelectArmy}
                  className="py-2 px-2.5 bg-[#181c26] hover:bg-[#232938] border border-[#2f3647] rounded text-xs font-medium text-[#c49a45] cursor-pointer"
                >
                  Вся армия
                </button>
              </div>
              {v14 && (
                <div className="pt-1.5 border-t border-[#232938]">
                  <div className="flex items-center justify-between text-[10px] text-[#9e9788] mb-1">
                    <span>Формации отряда</span>
                    {!v14.canUseFormation && (
                      <span className="text-[#fbbf24]">Нужны войска</span>
                    )}
                  </div>
                  <div className="grid grid-cols-3 gap-1">
                    {FORMATIONS.map((f) => (
                      <button
                        key={f.id}
                        type="button"
                        disabled={!v14.canUseFormation}
                        title={v14.formationReasonRu ?? `Построение: ${f.label}`}
                        onClick={() => onSetFormation(f.id)}
                        className={`py-1.5 px-1.5 rounded text-[11px] font-semibold border cursor-pointer disabled:opacity-40 ${
                          v14.activeFormation === f.id
                            ? 'bg-[#c49a45] text-[#101218] border-[#c49a45]'
                            : 'bg-[#181c26] text-[#d6cfc0] border-[#2e3545] hover:bg-[#222836]'
                        }`}
                      >
                        {f.label}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
      )}

      {/* MOBILE RESPONSIVE BOTTOM BAR & DRAWERS (< 768px portrait — disabled in compact landscape) */}
      {!isCompactLandscape && (
      <div className="md:hidden flex flex-col gap-1 px-1.5 pb-1 pt-0.5 mt-auto">
        {mobileDrawer === 'none' &&
          (selectedHero || selectedBld || hud.selectedUnits.length > 0) && (
            <div data-testid="portrait-contextual-row" className="pointer-events-auto flex flex-col gap-1">
              {selectedHero && v14 ? (
                <>
                  {v14.actionBar.partyHeroes.length > 1 && (
                    <div
                      data-testid="portrait-hero-switcher"
                      className="flex items-center gap-1 bg-[#10131a]/96 border border-[#c49a45]/35 rounded-md p-0.5 overflow-x-auto custom-scroll"
                    >
                      {v14.actionBar.partyHeroes.map((ph) => {
                        const active = ph.heroId === v14.actionBar.activeHeroId;
                        return (
                          <button
                            key={ph.heroId}
                            type="button"
                            data-hud-hero-btn={ph.heroId}
                            aria-pressed={active}
                            onClick={() => onSelectBarHero(ph.heroId)}
                            className={`min-w-[44px] min-h-[44px] px-2.5 rounded text-xs font-semibold inline-flex items-center gap-1.5 shrink-0 cursor-pointer ${
                              active
                                ? 'bg-[#c49a45] text-[#101218]'
                                : 'bg-[#171c28] text-[#eae3d2]'
                            }`}
                          >
                            <User size={16} strokeWidth={2} aria-hidden="true" />
                            <span>{ph.shortNameRu}</span>
                          </button>
                        );
                      })}
                    </div>
                  )}

                  <div className="flex items-stretch gap-1">
                    {/* Primary 3x2 Customizable Ability Action Panel */}
                    <div
                      data-testid="portrait-action-panel"
                      className="flex-1 min-w-0 bg-[#10131a]/96 border border-[#c49a45]/45 rounded-md p-1 flex flex-col gap-1 select-none"
                    >
                      <div className="flex items-center justify-between gap-1 px-0.5 text-[10px] leading-none font-mono-num">
                        <div className="min-w-0 truncate">
                          <span className="font-display font-bold text-[#facc15] mr-1">
                            {v14.actionBar.activeHeroShortNameRu} Ур.{v14.actionBar.activeHeroLevel}
                          </span>
                          <span className="text-[#cbd5e1]">
                            {v14.actionBar.activeHeroHp}/{v14.actionBar.activeHeroMaxHp}
                          </span>
                          <span className="text-[#38bdf8] ml-1">
                            {v14.actionBar.activeHeroMana}/{v14.actionBar.activeHeroMaxMana}MP
                          </span>
                        </div>
                        <span className="text-[#9e9788] shrink-0">
                          {!v14.actionBar.activeHeroIsAvatar
                            ? 'Настройка · '
                            : v14.inCombat
                              ? 'Бой · '
                              : ''}
                          С{v14.actionBar.activePage + 1}/{v14.actionBar.pageCount}
                        </span>
                      </div>

                      <div
                        style={{
                          gridTemplateColumns: `repeat(${v14.actionBar.columns}, minmax(0, 1fr))`,
                        }}
                        className="grid gap-1"
                      >
                        {v14.actionBar.slots.map((slot) => {
                          const SlotIcon =
                            slot.status === 'unlearned_or_locked'
                              ? Lock
                              : slot.assignment?.kind === 'skill'
                                ? getCombatSkillIcon(slot.assignment.skillId)
                                : slot.assignment?.kind === 'spell'
                                  ? getSpellIcon(slot.assignment.spellId)
                                  : Plus;
                          return (
                            <button
                              key={slot.slotIndex}
                              type="button"
                              data-action-slot={slot.slotIndex}
                              data-slot-status={slot.status}
                              aria-label={`${slot.nameRu} (${slot.statusNoteRu})`}
                              aria-disabled={Boolean(slot.assignment && !slot.canActivate)}
                              onClick={() =>
                                slot.assignment
                                  ? onActivateActionSlot(slot.slotIndex)
                                  : setSpellbookSheetOpen(true)
                              }
                              style={{ WebkitTouchCallout: 'none' }}
                              className={`relative min-w-[44px] min-h-[45px] h-[45px] px-1 rounded text-[10.5px] font-semibold inline-flex items-center justify-center gap-1 cursor-pointer select-none ${getActionSlotButtonClasses(
                                slot
                              )}`}
                            >
                              <SlotIcon
                                size={20}
                                strokeWidth={2}
                                className="shrink-0"
                                aria-hidden="true"
                              />
                              <span className="truncate leading-tight">
                                {slot.status === 'cooldown'
                                  ? `${slot.cooldownRemainingSec}с`
                                  : slot.shortLabelRu}
                              </span>
                              {slot.assignment?.kind === 'spell' && slot.manaCost > 0 && (
                                <span
                                  className={`absolute bottom-0.5 right-1 text-[8px] font-mono-num leading-none ${
                                    slot.status === 'insufficient_mana'
                                      ? 'text-[#f87171]'
                                      : 'text-[#bae6fd]/90'
                                  }`}
                                >
                                  {slot.manaCost}
                                </span>
                              )}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Compact Page & Spellbook Utility Column (Belt removed — D2-A, width reclaimed for 3x2 slots) */}
                    <div
                      data-testid="portrait-bar-controls"
                      className="shrink-0 bg-[#10131a]/96 border border-[#3b475e]/65 rounded-md p-1 flex flex-col justify-end gap-1 select-none"
                    >
                      <div className="px-0.5 text-[10px] leading-none font-mono-num text-[#9e9788] text-center">
                        Книга
                      </div>
                      <button
                        type="button"
                        data-testid="hud-actionbar-page-btn"
                        aria-label={`Сменить страницу умений (${v14.actionBar.activePage + 1} из ${v14.actionBar.pageCount})`}
                        onClick={() =>
                          onSetBarPage((v14.actionBar.activePage + 1) % v14.actionBar.pageCount)
                        }
                        style={{ WebkitTouchCallout: 'none' }}
                        className="relative w-11 h-[45px] min-w-[44px] min-h-[45px] rounded bg-[#181f2e] hover:bg-[#222c42] border border-[#323c54] text-[#7dd3fc] flex items-center justify-center cursor-pointer"
                      >
                        <Layers size={20} strokeWidth={2} aria-hidden="true" />
                        <span className="absolute bottom-0.5 right-0.5 px-0.5 rounded bg-[#0f172a]/90 text-[9px] font-mono-num font-bold leading-none">
                          {v14.actionBar.activePage + 1}/{v14.actionBar.pageCount}
                        </span>
                      </button>
                      <button
                        type="button"
                        data-testid="hud-open-spellbook-btn"
                        aria-label="Открыть книгу заклинаний и настройку панели"
                        aria-expanded={spellbookSheetOpen}
                        onClick={() => setSpellbookSheetOpen((v) => !v)}
                        style={{ WebkitTouchCallout: 'none' }}
                        className={`w-11 h-[45px] min-w-[44px] min-h-[45px] rounded border flex items-center justify-center cursor-pointer ${
                          spellbookSheetOpen
                            ? 'bg-[#c49a45] text-[#101218] border-[#fef08a]'
                            : 'bg-[#221d12] hover:bg-[#302919] border-[#c49a45]/65 text-[#facc15]'
                        }`}
                      >
                        <BookOpen size={20} strokeWidth={2} aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                </>
              ) : selectedBld && selectedBldBp ? (
                <div className="bg-[#10131a]/96 border border-[#c49a45]/40 rounded-md p-1.5 w-full flex flex-wrap items-center justify-between gap-1.5">
                  <div className="text-xs">
                    <div className="font-semibold text-[#eae3d2]">
                      {BUILDING_LABELS_RU[selectedBld.type]}
                    </div>
                    {!selectedBld.constructed ? (
                      <div className="text-[#facc15] font-mono-num">
                        {Math.round(selectedBld.buildProgress * 100)}%
                      </div>
                    ) : selectedBld.hp < selectedBld.maxHp ? (
                      <div className="text-[#fbbf24] text-[10px]">
                        Повреждено ({Math.ceil(selectedBld.hp)}/{selectedBld.maxHp})
                      </div>
                    ) : null}
                  </div>
                  <div className="flex items-center gap-1">
                    {selectedBld.constructed &&
                      selectedBld.faction === 'human' &&
                      selectedBld.hp < selectedBld.maxHp && (
                        <button
                          type="button"
                          onClick={() => onRepairBuilding(selectedBld.id)}
                          aria-label="Ремонт постройки (15 древесины)"
                          className="min-h-[44px] px-2.5 bg-[#1e2d1f] border border-[#84cc16]/55 rounded text-xs font-semibold text-[#bef264] inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <HUD_OTHER_ACTION_ICONS.repair.icon
                            size={18}
                            strokeWidth={2}
                            className="shrink-0"
                            aria-hidden="true"
                          />
                          <span>Ремонт (15Д)</span>
                        </button>
                      )}
                    {selectedBld.constructed &&
                      selectedBldBp.trains &&
                      selectedBldBp.trains.map((uType) => {
                        const ubp = UNIT_BLUEPRINTS[uType];
                        const UnitIcon =
                          uType === 'swordsman'
                            ? HUD_OTHER_ACTION_ICONS.train_swordsman.icon
                            : uType === 'archer'
                            ? HUD_OTHER_ACTION_ICONS.train_archer.icon
                            : HUD_OTHER_ACTION_ICONS.train_laborer.icon;
                        return (
                          <button
                            key={uType}
                            type="button"
                            onClick={() => onTrainUnit(selectedBld.id, uType)}
                            aria-label={`Нанять: ${UNIT_LABELS_RU[uType]} (${ubp.cost.gold} золота)`}
                            className="min-h-[44px] px-2.5 bg-[#1c2333] border border-[#c49a45]/45 rounded text-xs font-semibold text-[#eae3d2] inline-flex items-center gap-1.5 cursor-pointer"
                          >
                            <UnitIcon size={18} strokeWidth={2} className="shrink-0" aria-hidden="true" />
                            <span>
                              +{UNIT_LABELS_RU[uType]} ({ubp.cost.gold}З)
                            </span>
                          </button>
                        );
                      })}
                  </div>
                </div>
              ) : (
                <div className="bg-[#10131a]/96 border border-[#c49a45]/40 rounded-md p-1.5 w-full flex items-center justify-between gap-1.5">
                  <span className="text-xs font-semibold text-[#eae3d2]">
                    Отряд: {hud.selectedUnits.length}
                  </span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() =>
                        onSetMobileMode(hud.mobileMode === 'attack' ? 'smart' : 'attack')
                      }
                      aria-label={hud.mobileMode === 'attack' ? 'Укажите цель атаки' : 'Атака'}
                      className={`min-h-[44px] px-2.5 rounded text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer ${
                        hud.mobileMode === 'attack'
                          ? 'bg-[#991b1b] text-white'
                          : 'bg-[#1a1f2b] border border-[#323a4d] text-[#fca5a5]'
                      }`}
                    >
                      <HUD_COMBAT_ACTION_ICONS.attack.icon
                        size={18}
                        strokeWidth={2}
                        className="shrink-0"
                        aria-hidden="true"
                      />
                      <span>{hud.mobileMode === 'attack' ? 'Укажите цель' : 'Атака'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onCommand('follow_hero')}
                      aria-label="Следовать за Аватаром"
                      className="min-h-[44px] px-2.5 bg-[#1a1f2b] border border-[#323a4d] rounded text-xs font-semibold text-[#eae3d2] inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <HUD_COMBAT_ACTION_ICONS.follow_hero.icon
                        size={18}
                        strokeWidth={2}
                        className="shrink-0"
                        aria-hidden="true"
                      />
                      <span>За Аватаром</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

        {mobileDrawer === 'build' && (
          <div
            data-portrait-panel="build"
            className="pointer-events-none flex flex-col items-end gap-1"
          >
            {renderPortraitBuildRow(() => setMobileDrawer('none'))}
          </div>
        )}

        {mobileDrawer === 'army' && v14 && (
          <div
            data-portrait-panel="army"
            onPointerDown={(e) => e.stopPropagation()}
            onTouchStart={(e) => e.stopPropagation()}
            onContextMenu={(e) => e.preventDefault()}
            className="pointer-events-auto bg-[#10131a]/88 backdrop-blur-sm border border-[#c49a45]/40 rounded-lg p-1.5 shadow-xl flex flex-col gap-1 select-none"
          >
            {/* Row 1: Control Groups 1–6 + Close */}
            <div className="grid grid-cols-7 gap-1">
              {CONTROL_SLOTS.map((slot) => {
                const count = v14.controlGroupCounts[slot] ?? 0;
                return (
                  <button
                    key={slot}
                    type="button"
                    aria-label={
                      mobileGroupAssignMode
                        ? `Назначить группу ${slot}`
                        : `Выбрать группу ${slot}`
                    }
                    onClick={() => {
                      if (mobileGroupAssignMode) {
                        onAssignControlGroup(slot);
                        setMobileGroupAssignMode(false);
                      } else {
                        onRecallControlGroup(slot);
                      }
                    }}
                    style={{ WebkitTouchCallout: 'none' }}
                    className={`relative min-w-[44px] min-h-[44px] h-11 flex items-center justify-center rounded border text-xs font-mono-num font-bold cursor-pointer ${
                      count > 0
                        ? 'bg-[#1f2636]/95 border-[#c49a45]/70 text-[#facc15]'
                        : 'bg-[#151922]/90 border-[#262d3c] text-[#8f96a8]'
                    }`}
                  >
                    {slot}
                    {count > 0 && (
                      <span className="absolute bottom-0.5 right-0.5 text-[9px] text-[#eae3d2] leading-none">
                        {count}
                      </span>
                    )}
                  </button>
                );
              })}
              <button
                type="button"
                onClick={() => setMobileDrawer('none')}
                aria-label="Закрыть панель"
                style={{ WebkitTouchCallout: 'none' }}
                className="min-w-[44px] min-h-[44px] h-11 flex items-center justify-center bg-[#181c26]/95 hover:bg-[#252c3c] border border-[#c49a45]/40 rounded text-[#d6cfc0] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#facc15]"
              >
                <X size={18} strokeWidth={2} aria-hidden="true" />
              </button>
            </div>
            {/* Row 2: Assign-Group Toggle, 3 Formations, 3 Tactical Orders */}
            <div className="grid grid-cols-7 gap-1 pt-1 border-t border-[#232938]/80">
              <button
                type="button"
                aria-pressed={mobileGroupAssignMode}
                onClick={() => setMobileGroupAssignMode((m) => !m)}
                aria-label="Режим назначения групп"
                style={{ WebkitTouchCallout: 'none' }}
                className={`min-w-[44px] min-h-[44px] h-11 flex items-center justify-center rounded border cursor-pointer ${
                  mobileGroupAssignMode
                    ? 'bg-[#c49a45] text-[#101218] border-[#facc15]/80'
                    : 'bg-[#181c26]/95 hover:bg-[#222836] text-[#d6cfc0] border-[#2e3545]'
                }`}
              >
                <BookmarkPlus size={20} strokeWidth={2} aria-hidden="true" />
              </button>
              {FORMATIONS.map((f) => {
                const FormIcon =
                  f.id === 'compact'
                    ? Shrink
                    : f.id === 'loose'
                    ? Expand
                    : GripHorizontal;
                return (
                  <button
                    key={f.id}
                    type="button"
                    disabled={!v14.canUseFormation}
                    aria-label={`Формация: ${f.label}`}
                    aria-pressed={v14.activeFormation === f.id}
                    onClick={() => onSetFormation(f.id)}
                    style={{ WebkitTouchCallout: 'none' }}
                    className={`min-w-[44px] min-h-[44px] h-11 flex items-center justify-center rounded border disabled:opacity-40 cursor-pointer ${
                      v14.activeFormation === f.id
                        ? 'bg-[#c49a45] text-[#101218] border-[#facc15]/80'
                        : 'bg-[#181c26]/95 hover:bg-[#222836] text-[#d6cfc0] border-[#2e3545]'
                    }`}
                  >
                    <FormIcon size={20} strokeWidth={2} aria-hidden="true" />
                  </button>
                );
              })}
              <button
                type="button"
                onClick={() => {
                  onCommand('follow_hero');
                  setMobileDrawer('none');
                }}
                aria-label="Следовать за Аватаром"
                style={{ WebkitTouchCallout: 'none' }}
                className="min-w-[44px] min-h-[44px] h-11 flex items-center justify-center bg-[#181c26]/95 hover:bg-[#222836] border border-[#2f3647] rounded text-[#eae3d2] cursor-pointer"
              >
                <Footprints size={20} strokeWidth={2} aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => {
                  onCommand('attack_move_forward');
                  setMobileDrawer('none');
                }}
                aria-label="Атака на восток"
                style={{ WebkitTouchCallout: 'none' }}
                className="min-w-[44px] min-h-[44px] h-11 flex items-center justify-center bg-[#2a1719]/95 hover:bg-[#3b1e21] border border-[#7f1d1d] rounded text-[#fca5a5] cursor-pointer"
              >
                <ArrowRight size={20} strokeWidth={2} aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => {
                  onCommand('stop');
                  setMobileDrawer('none');
                }}
                aria-label="Удерживать позицию"
                style={{ WebkitTouchCallout: 'none' }}
                className="min-w-[44px] min-h-[44px] h-11 flex items-center justify-center bg-[#181c26]/95 hover:bg-[#222836] border border-[#2f3647] rounded text-[#eae3d2] cursor-pointer"
              >
                <Shield size={20} strokeWidth={2} aria-hidden="true" />
              </button>
            </div>
          </div>
        )}

        {mobileDrawer === 'map' && (
          <div
            data-portrait-panel="map"
            onPointerDown={(e) => e.stopPropagation()}
            onTouchStart={(e) => e.stopPropagation()}
            onContextMenu={(e) => e.preventDefault()}
            className="pointer-events-auto w-fit mx-auto bg-[#10131a]/88 backdrop-blur-sm border border-[#c49a45]/40 rounded-lg p-1 shadow-xl select-none"
          >
            {renderMicroMapContent(120, () => setMobileDrawer('none'))}
          </div>
        )}

        {/* Compact Mobile Main Bottom Navigation Dock (>= 44x44px touch targets, 20px icons — DEF-11.5-09) */}
        <nav
          aria-label="Мобильная навигация"
          className="pointer-events-auto grid grid-cols-5 gap-1 bg-[#10131a]/96 border border-[#c49a45]/35 rounded-md p-0.5"
        >
          <button
            type="button"
            onClick={onSelectHero}
            aria-label={HUD_NAV_ICONS.avatar.nameRu}
            aria-pressed={Boolean(selectedHero)}
            className={`min-w-[44px] min-h-[45px] h-[45px] py-0.5 px-0.5 rounded flex flex-col items-center justify-center gap-0.5 cursor-pointer transition-colors ${
              selectedHero
                ? 'bg-[#c49a45]/20 border border-[#c49a45]/70 text-[#facc15]'
                : 'bg-[#181c26] border border-transparent text-[#facc15]'
            }`}
          >
            <HUD_NAV_ICONS.avatar.icon size={20} strokeWidth={2} aria-hidden="true" />
            <span className="text-[10px] font-semibold leading-none truncate max-w-full">
              {HUD_NAV_ICONS.avatar.nameRu}
            </span>
          </button>
          <button
            type="button"
            onClick={onSelectArmy}
            aria-label={HUD_NAV_ICONS.army.nameRu}
            className="min-w-[44px] min-h-[45px] h-[45px] py-0.5 px-0.5 rounded bg-[#181c26] border border-transparent text-[#eae3d2] flex flex-col items-center justify-center gap-0.5 cursor-pointer transition-colors"
          >
            <HUD_NAV_ICONS.army.icon size={20} strokeWidth={2} aria-hidden="true" />
            <span className="text-[10px] font-semibold leading-none truncate max-w-full">
              {HUD_NAV_ICONS.army.nameRu}
            </span>
          </button>
          <button
            type="button"
            onClick={() =>
              onSetMobileMode(hud.mobileMode === 'select_box' ? 'smart' : 'select_box')
            }
            aria-label={HUD_NAV_ICONS.select_box.nameRu}
            aria-pressed={hud.mobileMode === 'select_box'}
            className={`min-w-[44px] min-h-[45px] h-[45px] py-0.5 px-0.5 rounded flex flex-col items-center justify-center gap-0.5 cursor-pointer transition-colors ${
              hud.mobileMode === 'select_box'
                ? 'bg-[#c49a45] text-[#101218]'
                : 'bg-[#181c26] text-[#eae3d2]'
            }`}
          >
            <HUD_NAV_ICONS.select_box.icon size={20} strokeWidth={2} aria-hidden="true" />
            <span className="text-[10px] font-semibold leading-none truncate max-w-full">
              {HUD_NAV_ICONS.select_box.nameRu}
            </span>
          </button>
          <button
            type="button"
            onClick={() => setMobileDrawer((d) => (d === 'build' ? 'none' : 'build'))}
            aria-label={HUD_NAV_ICONS.build.nameRu}
            aria-pressed={mobileDrawer === 'build'}
            className={`min-w-[44px] min-h-[45px] h-[45px] py-0.5 px-0.5 rounded flex flex-col items-center justify-center gap-0.5 cursor-pointer transition-colors ${
              mobileDrawer === 'build'
                ? 'bg-[#c49a45] text-[#101218]'
                : 'bg-[#181c26] text-[#eae3d2]'
            }`}
          >
            <HUD_NAV_ICONS.build.icon size={20} strokeWidth={2} aria-hidden="true" />
            <span className="text-[10px] font-semibold leading-none truncate max-w-full">
              {HUD_NAV_ICONS.build.nameRu}
            </span>
          </button>
          <button
            type="button"
            onClick={() => setMobileDrawer((d) => (d === 'map' ? 'none' : 'map'))}
            aria-label={HUD_NAV_ICONS.map.nameRu}
            aria-pressed={mobileDrawer === 'map'}
            className={`min-w-[44px] min-h-[45px] h-[45px] py-0.5 px-0.5 rounded flex flex-col items-center justify-center gap-0.5 cursor-pointer transition-colors ${
              mobileDrawer === 'map'
                ? 'bg-[#c49a45] text-[#101218]'
                : 'bg-[#181c26] text-[#eae3d2]'
            }`}
          >
            <HUD_NAV_ICONS.map.icon size={20} strokeWidth={2} aria-hidden="true" />
            <span className="text-[10px] font-semibold leading-none truncate max-w-full">
              {HUD_NAV_ICONS.map.nameRu}
            </span>
          </button>
        </nav>
      </div>
      )}

      {/* COMPACT SMARTPHONE LANDSCAPE HUD ((max-height: 520px) and (min-width: 560px) — DEF-11.5-02) */}
      {isCompactLandscape && (
        <div
          data-testid="compact-landscape-hud"
          className="min-h-0 flex flex-col items-center gap-1.5 px-2 pb-1.5 mt-auto"
        >
          {/* Single Active Contextual Single-Row Micro HUD Panel (none | selection | army | build | map — DEF-11.5-07) */}
          {landscapePanel !== 'none' && (
            <div
              data-landscape-panel={landscapePanel}
              onPointerDown={(e) => e.stopPropagation()}
              onTouchStart={(e) => e.stopPropagation()}
              onContextMenu={(e) => e.preventDefault()}
              className="pointer-events-auto min-h-0 max-h-full w-fit max-w-[calc(100vw-6rem)] bg-[#10131a]/88 backdrop-blur-sm border border-[#c49a45]/40 rounded-lg p-1 shadow-2xl overflow-x-auto overflow-y-auto overscroll-contain touch-pan-y custom-scroll flex flex-col gap-1 select-none"
            >
              {landscapePanel === 'selection' && (
                <div className="flex items-center gap-1">
                  {selectedHero && v14 ? (
                    <>
                      <div className="flex flex-col justify-center pr-1.5 mr-0.5 border-r border-[#262d3d] text-[10px] font-mono-num leading-tight shrink-0">
                        <span className="text-[#eae3d2] whitespace-nowrap">
                          {v14.actionBar.activeHeroHp}/{v14.actionBar.activeHeroMaxHp}
                        </span>
                        <span className="text-[#38bdf8] whitespace-nowrap">
                          {v14.actionBar.activeHeroMana}/{v14.actionBar.activeHeroMaxMana}
                        </span>
                      </div>
                      {v14.actionBar.partyHeroes.length > 1 && (
                        <button
                          type="button"
                          data-testid="landscape-hero-cycle-btn"
                          aria-label={`Сменить героя панели (${v14.actionBar.activeHeroNameRu})`}
                          onClick={() => {
                            const list = v14.actionBar.partyHeroes;
                            const idx = list.findIndex(
                              (h) => h.heroId === v14.actionBar.activeHeroId
                            );
                            const nextHero = list[(idx + 1) % list.length];
                            if (nextHero) onSelectBarHero(nextHero.heroId);
                          }}
                          style={{ WebkitTouchCallout: 'none' }}
                          className="relative w-11 h-11 min-w-[44px] min-h-[44px] flex items-center justify-center bg-[#1c2333] border border-[#c49a45]/60 rounded text-[#facc15] cursor-pointer shrink-0"
                        >
                          <User size={20} strokeWidth={2} aria-hidden="true" />
                          <span className="absolute bottom-0.5 right-0.5 px-0.5 rounded bg-[#0f172a]/90 text-[8px] font-mono-num font-bold leading-none text-[#eae3d2]">
                            {v14.actionBar.partyHeroes.findIndex(
                              (h) => h.heroId === v14.actionBar.activeHeroId
                            ) + 1}
                            /{v14.actionBar.partyHeroes.length}
                          </span>
                        </button>
                      )}
                      {v14.actionBar.slots.map((slot) => {
                        const SlotIcon =
                          slot.status === 'unlearned_or_locked'
                            ? Lock
                            : slot.assignment?.kind === 'skill'
                              ? getCombatSkillIcon(slot.assignment.skillId)
                              : slot.assignment?.kind === 'spell'
                                ? getSpellIcon(slot.assignment.spellId)
                                : Plus;
                        return (
                          <button
                            key={slot.slotIndex}
                            type="button"
                            data-landscape-action-slot={slot.slotIndex}
                            data-slot-status={slot.status}
                            aria-label={
                              slot.statusNoteRu
                                ? `${slot.nameRu} (${slot.statusNoteRu})`
                                : slot.nameRu
                            }
                            aria-disabled={Boolean(slot.assignment && !slot.canActivate)}
                            onClick={() =>
                              slot.assignment
                                ? onActivateActionSlot(slot.slotIndex)
                                : setSpellbookSheetOpen(true)
                            }
                            style={{ WebkitTouchCallout: 'none' }}
                            className={`relative w-11 h-11 min-w-[44px] min-h-[44px] flex items-center justify-center rounded cursor-pointer shrink-0 ${getActionSlotButtonClasses(
                              slot
                            )}`}
                          >
                            <SlotIcon size={20} strokeWidth={2} aria-hidden="true" />
                            {slot.status === 'cooldown' && (
                              <span className="absolute bottom-0.5 right-1 text-[9px] font-mono-num font-bold leading-none">
                                {slot.cooldownRemainingSec}
                              </span>
                            )}
                          </button>
                        );
                      })}
                      <div className="w-px h-7 bg-[#262d3d] mx-0.5 shrink-0" aria-hidden="true" />
                      <button
                        type="button"
                        aria-label="Сменить страницу панели"
                        onClick={() =>
                          onSetBarPage((v14.actionBar.activePage + 1) % v14.actionBar.pageCount)
                        }
                        style={{ WebkitTouchCallout: 'none' }}
                        className="relative w-11 h-11 min-w-[44px] min-h-[44px] flex items-center justify-center bg-[#181f2e] border border-[#323c54] rounded text-[#7dd3fc] cursor-pointer shrink-0"
                      >
                        <Layers size={20} strokeWidth={2} aria-hidden="true" />
                        <span className="absolute bottom-0.5 right-0.5 px-0.5 rounded bg-[#0f172a]/90 text-[9px] font-mono-num font-bold leading-none">
                          {v14.actionBar.activePage + 1}/{v14.actionBar.pageCount}
                        </span>
                      </button>
                      <button
                        type="button"
                        aria-label="Книга заклинаний и панель"
                        onClick={() => setSpellbookSheetOpen(true)}
                        style={{ WebkitTouchCallout: 'none' }}
                        className="w-11 h-11 min-w-[44px] min-h-[44px] flex items-center justify-center bg-[#221d12] border border-[#c49a45]/65 rounded text-[#facc15] cursor-pointer shrink-0"
                      >
                        <BookOpen size={20} strokeWidth={2} aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          onOpenInventory();
                          setLandscapePanel('none');
                        }}
                        aria-label="Рюкзак"
                        style={{ WebkitTouchCallout: 'none' }}
                        className="relative w-11 h-11 min-w-[44px] min-h-[44px] flex items-center justify-center bg-[#1d2230]/95 hover:bg-[#272f42] border border-[#c49a45]/50 rounded text-[#facc15] cursor-pointer shrink-0"
                      >
                        <Backpack size={20} strokeWidth={2} aria-hidden="true" />
                        {(v14.corePartyInventory.length ?? hud.inventory.length) > 0 && (
                          <span className="absolute top-0.5 right-0.5 px-1 rounded bg-[#c49a45] text-[#101218] text-[9px] font-mono-num font-bold leading-tight">
                            {v14.corePartyInventory.length ?? hud.inventory.length}
                          </span>
                        )}
                      </button>
                    </>
                  ) : selectedBld && selectedBldBp ? (
                    <>
                      <div className="flex items-center pr-1.5 mr-0.5 border-r border-[#262d3d] text-[10px] font-mono-num text-[#cbd5e1] shrink-0 whitespace-nowrap">
                        {!selectedBld.constructed
                          ? `${Math.round(selectedBld.buildProgress * 100)}%`
                          : `${Math.ceil(selectedBld.hp)}/${selectedBld.maxHp}`}
                      </div>
                      {selectedBld.constructed &&
                        selectedBld.faction === 'human' &&
                        selectedBld.hp < selectedBld.maxHp && (
                          <button
                            type="button"
                            onClick={() => onRepairBuilding(selectedBld.id)}
                            aria-label="Ремонт постройки (15 древесины)"
                            style={{ WebkitTouchCallout: 'none' }}
                            className="w-11 h-11 min-w-[44px] min-h-[44px] flex items-center justify-center bg-[#1e2d1f] border border-[#84cc16]/55 rounded text-[#bef264] cursor-pointer"
                          >
                            <Hammer size={20} strokeWidth={2} aria-hidden="true" />
                          </button>
                        )}
                      {selectedBld.constructed &&
                        selectedBldBp.trains &&
                        selectedBldBp.trains.map((uType) => {
                          const ubp = UNIT_BLUEPRINTS[uType];
                          const UnitIcon =
                            uType === 'swordsman'
                              ? Sword
                              : uType === 'archer'
                              ? BowArrow
                              : Pickaxe;
                          return (
                            <button
                              key={uType}
                              type="button"
                              onClick={() => onTrainUnit(selectedBld.id, uType)}
                              aria-label={`Нанять: ${UNIT_LABELS_RU[uType]} (${ubp.cost.gold} золота)`}
                              style={{ WebkitTouchCallout: 'none' }}
                              className="relative w-11 h-11 min-w-[44px] min-h-[44px] flex items-center justify-center bg-[#1c2333] border border-[#c49a45]/45 rounded text-[#eae3d2] cursor-pointer"
                            >
                              <UnitIcon size={20} strokeWidth={2} aria-hidden="true" />
                              <span className="absolute bottom-0.5 right-0.5 text-[9px] font-mono-num text-[#facc15] leading-none">
                                {ubp.cost.gold}
                              </span>
                            </button>
                          );
                        })}
                    </>
                  ) : hud.selectedUnits.length > 0 ? (
                    <>
                      <span className="pr-1.5 mr-0.5 border-r border-[#262d3d] text-[10px] font-mono-num text-[#cbd5e1] shrink-0">
                        ×{hud.selectedUnits.length}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          onSetMobileMode(hud.mobileMode === 'attack' ? 'smart' : 'attack');
                          setLandscapePanel('none');
                        }}
                        aria-label={hud.mobileMode === 'attack' ? 'Укажите цель атаки' : 'Атака'}
                        style={{ WebkitTouchCallout: 'none' }}
                        className={`w-11 h-11 min-w-[44px] min-h-[44px] flex items-center justify-center rounded cursor-pointer ${
                          hud.mobileMode === 'attack'
                            ? 'bg-[#991b1b] text-white'
                            : 'bg-[#1a1f2b] border border-[#323a4d] text-[#fca5a5]'
                        }`}
                      >
                        <Swords size={20} strokeWidth={2} aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          onCommand('follow_hero');
                          setLandscapePanel('none');
                        }}
                        aria-label="Следовать за Аватаром"
                        style={{ WebkitTouchCallout: 'none' }}
                        className="w-11 h-11 min-w-[44px] min-h-[44px] flex items-center justify-center bg-[#1a1f2b] border border-[#323a4d] rounded text-[#eae3d2] cursor-pointer"
                      >
                        <Footprints size={20} strokeWidth={2} aria-hidden="true" />
                      </button>
                    </>
                  ) : (
                    <>
                      <button
                        type="button"
                        onClick={onSelectHero}
                        aria-label="Выбрать Аватара"
                        style={{ WebkitTouchCallout: 'none' }}
                        className="w-11 h-11 min-w-[44px] min-h-[44px] flex items-center justify-center bg-[#1a202c] border border-[#c49a45]/45 rounded text-[#facc15] cursor-pointer"
                      >
                        <User size={20} strokeWidth={2} aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={onSelectArmy}
                        aria-label="Выбрать всю армию"
                        style={{ WebkitTouchCallout: 'none' }}
                        className="w-11 h-11 min-w-[44px] min-h-[44px] flex items-center justify-center bg-[#1a202c] border border-[#323a4d] rounded text-[#eae3d2] cursor-pointer"
                      >
                        <Users size={20} strokeWidth={2} aria-hidden="true" />
                      </button>
                    </>
                  )}
                  <div className="w-px h-7 bg-[#262d3d] mx-0.5 shrink-0" aria-hidden="true" />
                  <button
                    type="button"
                    onClick={() => setLandscapePanel('none')}
                    aria-label="Закрыть панель"
                    style={{ WebkitTouchCallout: 'none' }}
                    className="w-11 h-11 min-w-[44px] min-h-[44px] flex items-center justify-center bg-[#181c26]/95 hover:bg-[#252c3c] border border-[#c49a45]/40 rounded text-[#d6cfc0] cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#facc15]"
                  >
                    <X size={18} strokeWidth={2} aria-hidden="true" />
                  </button>
                </div>
              )}

              {landscapePanel === 'army' &&
                (landscapeArmyGroupsOpen && v14 ? (
                  /* Contextual Control Groups Single Row: [Back] | [1][2][3][4][5][6] | [Assign] | [Close] */
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => setLandscapeArmyGroupsOpen(false)}
                      aria-label="Назад к приказам"
                      style={{ WebkitTouchCallout: 'none' }}
                      className="w-11 h-11 min-w-[44px] min-h-[44px] flex items-center justify-center bg-[#181c26]/95 hover:bg-[#222836] border border-[#2f3647] rounded text-[#eae3d2] cursor-pointer shrink-0"
                    >
                      <ArrowLeft size={18} strokeWidth={2} aria-hidden="true" />
                    </button>
                    <div className="w-px h-7 bg-[#262d3d] mx-0.5 shrink-0" aria-hidden="true" />
                    {CONTROL_SLOTS.map((slot) => {
                      const count = v14.controlGroupCounts[slot] ?? 0;
                      return (
                        <button
                          key={slot}
                          type="button"
                          aria-label={
                            mobileGroupAssignMode
                              ? `Назначить группу ${slot}`
                              : `Выбрать группу ${slot}`
                          }
                          onClick={() => {
                            if (mobileGroupAssignMode) {
                              onAssignControlGroup(slot);
                              setMobileGroupAssignMode(false);
                            } else {
                              onRecallControlGroup(slot);
                            }
                          }}
                          style={{ WebkitTouchCallout: 'none' }}
                          className={`relative w-11 h-11 min-w-[44px] min-h-[44px] flex items-center justify-center rounded border text-xs font-mono-num font-bold cursor-pointer shrink-0 ${
                            count > 0
                              ? 'bg-[#1f2636]/95 border-[#c49a45]/70 text-[#facc15]'
                              : 'bg-[#151922]/90 border-[#262d3c] text-[#8f96a8]'
                          }`}
                        >
                          {slot}
                          {count > 0 && (
                            <span className="absolute bottom-0.5 right-0.5 text-[9px] text-[#eae3d2] leading-none">
                              {count}
                            </span>
                          )}
                        </button>
                      );
                    })}
                    <div className="w-px h-7 bg-[#262d3d] mx-0.5 shrink-0" aria-hidden="true" />
                    <button
                      type="button"
                      aria-pressed={mobileGroupAssignMode}
                      onClick={() => setMobileGroupAssignMode((m) => !m)}
                      aria-label="Режим назначения групп"
                      style={{ WebkitTouchCallout: 'none' }}
                      className={`w-11 h-11 min-w-[44px] min-h-[44px] flex items-center justify-center rounded border cursor-pointer shrink-0 ${
                        mobileGroupAssignMode
                          ? 'bg-[#c49a45] text-[#101218] border-[#facc15]/80'
                          : 'bg-[#181c26]/95 hover:bg-[#222836] text-[#d6cfc0] border-[#2e3545]'
                      }`}
                    >
                      <BookmarkPlus size={20} strokeWidth={2} aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setLandscapePanel('none')}
                      aria-label="Закрыть панель"
                      style={{ WebkitTouchCallout: 'none' }}
                      className="w-11 h-11 min-w-[44px] min-h-[44px] flex items-center justify-center bg-[#181c26]/95 hover:bg-[#252c3c] border border-[#c49a45]/40 rounded text-[#d6cfc0] cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#facc15]"
                    >
                      <X size={18} strokeWidth={2} aria-hidden="true" />
                    </button>
                  </div>
                ) : (
                  /* Primary Army Single Row: [All Army] [Groups] | [Compact][Spread][Line] | [Follow][Attack][Hold] | [Close] */
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={onSelectArmy}
                      aria-label="Выбрать всю армию"
                      style={{ WebkitTouchCallout: 'none' }}
                      className="w-11 h-11 min-w-[44px] min-h-[44px] flex items-center justify-center bg-[#1a202c]/95 hover:bg-[#242c3e] border border-[#c49a45]/45 rounded text-[#facc15] cursor-pointer shrink-0"
                    >
                      <Users size={20} strokeWidth={2} aria-hidden="true" />
                    </button>
                    {v14 && (
                      <button
                        type="button"
                        onClick={() => setLandscapeArmyGroupsOpen(true)}
                        aria-label="Группы отряда"
                        style={{ WebkitTouchCallout: 'none' }}
                        className="w-11 h-11 min-w-[44px] min-h-[44px] flex items-center justify-center bg-[#181c26]/95 hover:bg-[#222836] border border-[#2e3545] rounded text-[#d6cfc0] cursor-pointer shrink-0"
                      >
                        <Layers size={20} strokeWidth={2} aria-hidden="true" />
                      </button>
                    )}
                    <div className="w-px h-7 bg-[#262d3d] mx-0.5 shrink-0" aria-hidden="true" />
                    {v14 &&
                      FORMATIONS.map((f) => {
                        const FormIcon =
                          f.id === 'compact'
                            ? Shrink
                            : f.id === 'loose'
                            ? Expand
                            : GripHorizontal;
                        return (
                          <button
                            key={f.id}
                            type="button"
                            disabled={!v14.canUseFormation}
                            aria-label={`Формация: ${f.label}`}
                            aria-pressed={v14.activeFormation === f.id}
                            onClick={() => onSetFormation(f.id)}
                            style={{ WebkitTouchCallout: 'none' }}
                            className={`w-11 h-11 min-w-[44px] min-h-[44px] flex items-center justify-center rounded border disabled:opacity-40 cursor-pointer shrink-0 ${
                              v14.activeFormation === f.id
                                ? 'bg-[#c49a45] text-[#101218] border-[#facc15]/80'
                                : 'bg-[#181c26]/95 hover:bg-[#222836] text-[#d6cfc0] border-[#2e3545]'
                            }`}
                          >
                            <FormIcon size={20} strokeWidth={2} aria-hidden="true" />
                          </button>
                        );
                      })}
                    <div className="w-px h-7 bg-[#262d3d] mx-0.5 shrink-0" aria-hidden="true" />
                    <button
                      type="button"
                      onClick={() => {
                        onCommand('follow_hero');
                        setLandscapePanel('none');
                      }}
                      aria-label="Следовать за Аватаром"
                      style={{ WebkitTouchCallout: 'none' }}
                      className="w-11 h-11 min-w-[44px] min-h-[44px] flex items-center justify-center bg-[#181c26]/95 hover:bg-[#222836] border border-[#2f3647] rounded text-[#eae3d2] cursor-pointer shrink-0"
                    >
                      <Footprints size={20} strokeWidth={2} aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onCommand('attack_move_forward');
                        setLandscapePanel('none');
                      }}
                      aria-label="Атака на восток"
                      style={{ WebkitTouchCallout: 'none' }}
                      className="w-11 h-11 min-w-[44px] min-h-[44px] flex items-center justify-center bg-[#2a1719]/95 hover:bg-[#3b1e21] border border-[#7f1d1d] rounded text-[#fca5a5] cursor-pointer shrink-0"
                    >
                      <ArrowRight size={20} strokeWidth={2} aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onCommand('stop');
                        setLandscapePanel('none');
                      }}
                      aria-label="Удерживать позицию"
                      style={{ WebkitTouchCallout: 'none' }}
                      className="w-11 h-11 min-w-[44px] min-h-[44px] flex items-center justify-center bg-[#181c26]/95 hover:bg-[#222836] border border-[#2f3647] rounded text-[#eae3d2] cursor-pointer shrink-0"
                    >
                      <Shield size={20} strokeWidth={2} aria-hidden="true" />
                    </button>
                    <div className="w-px h-7 bg-[#262d3d] mx-0.5 shrink-0" aria-hidden="true" />
                    <button
                      type="button"
                      onClick={() => setLandscapePanel('none')}
                      aria-label="Закрыть панель"
                      style={{ WebkitTouchCallout: 'none' }}
                      className="w-11 h-11 min-w-[44px] min-h-[44px] flex items-center justify-center bg-[#181c26]/95 hover:bg-[#252c3c] border border-[#c49a45]/40 rounded text-[#d6cfc0] cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#facc15]"
                    >
                      <X size={18} strokeWidth={2} aria-hidden="true" />
                    </button>
                  </div>
                ))}

              {landscapePanel === 'build' &&
                renderLandscapeBuildRow(() => setLandscapePanel('none'))}

              {landscapePanel === 'map' &&
                renderMicroMapContent(104, () => setLandscapePanel('none'))}
            </div>
          )}

          {/* Compact Landscape 6-Button Icon-Only Bottom Bar — hidden while any drawer is open (DEF-11.5-04) */}
          {landscapePanel === 'none' && (
            <nav
              aria-label="Нижняя панель управления"
              onPointerDown={(e) => e.stopPropagation()}
              onTouchStart={(e) => e.stopPropagation()}
              onContextMenu={(e) => e.preventDefault()}
              className="pointer-events-auto grid grid-cols-6 gap-1 bg-[#10131a]/92 border border-[#c49a45]/35 rounded-md p-1 shadow-xl w-fit select-none"
            >
              <button
                type="button"
                aria-label="Аватар"
                aria-pressed={Boolean(selectedHero)}
                onClick={onSelectHero}
                style={{ WebkitTouchCallout: 'none' }}
                className={`w-12 h-12 min-w-[48px] min-h-[48px] flex items-center justify-center rounded border cursor-pointer select-none transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#facc15] ${
                  selectedHero
                    ? 'bg-[#c49a45] text-[#101218] border-[#facc15]/80'
                    : 'bg-[#181c26] hover:bg-[#222836] text-[#d6cfc0] border-[#2a3142]'
                }`}
              >
                <User size={24} strokeWidth={2} aria-hidden="true" />
              </button>
              <button
                type="button"
                aria-label="Умения"
                aria-pressed={false}
                onClick={() => setLandscapePanel('selection')}
                style={{ WebkitTouchCallout: 'none' }}
                className="w-12 h-12 min-w-[48px] min-h-[48px] flex items-center justify-center rounded border cursor-pointer select-none transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#facc15] bg-[#181c26] hover:bg-[#222836] text-[#d6cfc0] border-[#2a3142]"
              >
                <WandSparkles size={24} strokeWidth={2} aria-hidden="true" />
              </button>
              <button
                type="button"
                aria-label="Армия"
                aria-pressed={false}
                onClick={() => setLandscapePanel('army')}
                style={{ WebkitTouchCallout: 'none' }}
                className="w-12 h-12 min-w-[48px] min-h-[48px] flex items-center justify-center rounded border cursor-pointer select-none transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#facc15] bg-[#181c26] hover:bg-[#222836] text-[#d6cfc0] border-[#2a3142]"
              >
                <Swords size={24} strokeWidth={2} aria-hidden="true" />
              </button>
              <button
                type="button"
                aria-label="Стройка"
                aria-pressed={false}
                onClick={() => setLandscapePanel('build')}
                style={{ WebkitTouchCallout: 'none' }}
                className="w-12 h-12 min-w-[48px] min-h-[48px] flex items-center justify-center rounded border cursor-pointer select-none transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#facc15] bg-[#181c26] hover:bg-[#222836] text-[#d6cfc0] border-[#2a3142]"
              >
                <Castle size={24} strokeWidth={2} aria-hidden="true" />
              </button>
              <button
                type="button"
                aria-label="Карта"
                aria-pressed={false}
                onClick={() => setLandscapePanel('map')}
                style={{ WebkitTouchCallout: 'none' }}
                className="w-12 h-12 min-w-[48px] min-h-[48px] flex items-center justify-center rounded border cursor-pointer select-none transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#facc15] bg-[#181c26] hover:bg-[#222836] text-[#d6cfc0] border-[#2a3142]"
              >
                <Map size={24} strokeWidth={2} aria-hidden="true" />
              </button>
              <button
                type="button"
                aria-label="Рамка выделения"
                aria-pressed={hud.mobileMode === 'select_box'}
                onClick={() =>
                  onSetMobileMode(hud.mobileMode === 'select_box' ? 'smart' : 'select_box')
                }
                style={{ WebkitTouchCallout: 'none' }}
                className={`w-12 h-12 min-w-[48px] min-h-[48px] flex items-center justify-center rounded border cursor-pointer select-none transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#facc15] ${
                  hud.mobileMode === 'select_box'
                    ? 'bg-[#c49a45] text-[#101218] border-[#facc15]/80'
                    : 'bg-[#181c26] hover:bg-[#222836] text-[#d6cfc0] border-[#2a3142]'
                }`}
              >
                <Crosshair size={24} strokeWidth={2} aria-hidden="true" />
              </button>
            </nav>
          )}
        </div>
      )}

      {v14 && (
        <SpellbookActionBarSheet
          open={spellbookSheetOpen}
          isCompactLandscape={isCompactLandscape}
          actionBar={v14.actionBar}
          onClose={() => setSpellbookSheetOpen(false)}
          onSelectHero={onSelectBarHero}
          onSetPage={onSetBarPage}
          onAssignSlot={onAssignActionSlot}
          onMoveOrSwapSlots={onMoveOrSwapActionSlots}
          onClearSlot={onClearActionSlot}
          onOpenV14HeroSheet={onOpenV14Slice}
        />
      )}
    </div>
  );
};
