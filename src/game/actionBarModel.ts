import { PROTOTYPE_SPELLS } from '../core/catalog';
import { computeSpellCastTime, computeSpellManaCost } from '../core/combatAndMagic';
import type {
  CampaignState,
  HeroSpellState,
  HeroState,
  MagicSchoolId,
} from '../core/types';

type MagicSchool = MagicSchoolId;
type SpellAcquisitionState = HeroSpellState['acquisitionState'];

export const ACTION_BAR_SCHEMA_VERSION = 1 as const;

export const TACTICAL_UNAVAILABLE_MESSAGE_RU =
  'Эффект заклинания ещё не активен на тактической карте';

export const COMPANION_FIELD_UNAVAILABLE_MESSAGE_RU =
  'Участие спутника на тактической карте ещё не реализовано';

export const TACTICALLY_UNAVAILABLE_SPELLS = new Set<string>([
  'spell_mind_fear',
  'spell_light_ward',
]);

export type CombatSkillId = 'cleave' | 'rally';

export interface ActionBarLayoutConfig {
  slotsPerPage: number;
  columns: number;
  pageCount: number;
}

export const DEFAULT_ACTION_BAR_LAYOUT: ActionBarLayoutConfig = {
  slotsPerPage: 6,
  columns: 3,
  pageCount: 2,
};

export type ActionSlotAssignment =
  | { kind: 'skill'; skillId: CombatSkillId }
  | { kind: 'spell'; spellId: string }
  | null;

export interface HeroActionBarProfile {
  heroId: string;
  activePage: number;
  pages: ActionSlotAssignment[][];
}

export interface CampaignActionBarState {
  schemaVersion: typeof ACTION_BAR_SCHEMA_VERSION;
  layout: ActionBarLayoutConfig;
  activeHeroId: string;
  byHeroId: Record<string, HeroActionBarProfile>;
}

export type AbilitySlotVisualStatus =
  | 'empty'
  | 'available'
  | 'cooldown'
  | 'insufficient_mana'
  | 'insufficient_hp'
  | 'unlearned_or_locked'
  | 'tactical_effect_unavailable'
  | 'companion_not_on_field'
  | 'hero_dead';

export type AbilityTargetContext = 'enemy' | 'ally_or_self' | 'summon' | 'area';

export interface ResolvedActionSlotView {
  slotIndex: number;
  pageIndex: number;
  hotkey: string;
  assignment: ActionSlotAssignment;
  status: AbilitySlotVisualStatus;
  canActivate: boolean;
  nameRu: string;
  shortLabelRu: string;
  schoolOrKind: MagicSchool | 'combat' | 'empty';
  manaCost: number;
  bloodHpCost: number;
  cooldownRemainingSec: number;
  rank: number;
  statusNoteRu: string;
  targetContext: AbilityTargetContext;
}

export interface SpellbookAbilityEntryView {
  entryKey: string;
  kind: 'skill' | 'spell';
  skillId?: CombatSkillId;
  spellId?: string;
  nameRu: string;
  shortLabelRu: string;
  descriptionRu: string;
  school: MagicSchool | 'combat';
  schoolLabelRu: string;
  acquisitionState: SpellAcquisitionState | 'Innate';
  assignable: boolean;
  rank: number;
  maxRank: number;
  manaCost: number;
  bloodHpCost: number;
  castTimeSec: number;
  magicStrain: number;
  cooldownSec: number;
  targetContext: AbilityTargetContext;
  statusBadgeRu: string;
  lockReasonRu?: string;
  assignedSlot: { pageIndex: number; slotIndex: number } | null;
}

export interface PartyHeroSwitcherView {
  heroId: string;
  nameRu: string;
  shortNameRu: string;
  isAvatar: boolean;
  level: number;
  hp: number;
  maxHp: number;
  mana: number;
  maxMana: number;
  learnedSpellCount: number;
}

export const MAGIC_SCHOOL_LABELS_RU: Record<MagicSchool | 'combat' | 'all', string> = {
  all: 'Все',
  elemental: 'Стихии',
  dark: 'Тьма',
  life: 'Жизнь',
  mind: 'Разум',
  light: 'Свет',
  spatial: 'Пространство',
  combat: 'Навыки',
};

export const SPELL_SHORT_LABELS_RU: Record<string, string> = {
  spell_elem_fire_bolt: 'Огонь',
  spell_elem_spark: 'Искра',
  spell_elem_frost_nova: 'Мороз',
  spell_life_mend: 'Исцел.',
  spell_dark_raise_skeleton: 'Скелет',
  spell_dark_blood_pact: 'Кровь',
  spell_mind_fear: 'Страх',
  spell_light_ward: 'Щит',
  spell_spatial_blink: 'Сдвиг',
};

export const COMBAT_SKILL_META: Record<
  CombatSkillId,
  {
    skillId: CombatSkillId;
    nameRu: string;
    shortLabelRu: string;
    descriptionRu: string;
    cooldownSec: number;
    hotkey: string;
    targetContext: AbilityTargetContext;
  }
> = {
  cleave: {
    skillId: 'cleave',
    nameRu: 'Круговой удар',
    shortLabelRu: 'Удар',
    descriptionRu: 'Мощная круговая физическая атака по ближайшим врагам.',
    cooldownSec: 8,
    hotkey: 'Q',
    targetContext: 'area',
  },
  rally: {
    skillId: 'rally',
    nameRu: 'Боевой клич',
    shortLabelRu: 'Клич',
    descriptionRu: 'Воодушевляет союзные отряды рядом с героем и восстанавливает боевой дух.',
    cooldownSec: 14,
    hotkey: 'E',
    targetContext: 'ally_or_self',
  },
};

const ACTIVE_SLOT_HOTKEYS = ['Q', 'E', 'F', 'G', 'X', 'V'];

function cleanCatalogSpellName(rawName: string): string {
  return rawName.replace(/\s*\(прототип\)/gi, '').trim();
}

export function getShortSpellLabelRu(spellId: string, fallbackNameRu: string): string {
  if (SPELL_SHORT_LABELS_RU[spellId]) {
    return SPELL_SHORT_LABELS_RU[spellId];
  }
  const firstWord = cleanCatalogSpellName(fallbackNameRu).split(/\s+/)[0] ?? spellId;
  return firstWord.length > 7 ? `${firstWord.slice(0, 6)}.` : firstWord;
}

export function getSpellTargetContext(spellId: string): AbilityTargetContext {
  const def = PROTOTYPE_SPELLS[spellId];
  if (!def) return 'enemy';
  if (def.effectType === 'summon') return 'summon';
  if (def.effectType === 'heal' || def.school === 'light' || def.school === 'spatial') {
    return 'ally_or_self';
  }
  if ((def.radius ?? 0) > 0) return 'area';
  return 'enemy';
}

export function isHeroSkillAvailable(hero: HeroState, skillId: CombatSkillId): boolean {
  if (hero.isAvatar) return true;
  if (skillId === 'cleave') {
    return (
      hero.combatMasteries.one_handed > 0 ||
      hero.combatMasteries.two_handed > 0 ||
      hero.combatMasteries.polearms > 0
    );
  }
  return false;
}

export function isHeroSpellAssignable(hero: HeroState, spellId: string): boolean {
  if (!PROTOTYPE_SPELLS[spellId]) return false;
  const st = hero.spells[spellId];
  if (!st) return false;
  return st.acquisitionState === 'Learned' || st.acquisitionState === 'ReadyToLearn';
}

function createEmptyPages(layout: ActionBarLayoutConfig): ActionSlotAssignment[][] {
  return Array.from({ length: layout.pageCount }, () =>
    Array.from({ length: layout.slotsPerPage }, () => null)
  );
}

export function createDefaultHeroActionBarProfile(
  hero: HeroState,
  layout: ActionBarLayoutConfig = DEFAULT_ACTION_BAR_LAYOUT
): HeroActionBarProfile {
  const pages = createEmptyPages(layout);

  if (hero.isAvatar) {
    const avatarDefaults: ActionSlotAssignment[] = [
      { kind: 'skill', skillId: 'cleave' },
      { kind: 'skill', skillId: 'rally' },
      { kind: 'spell', spellId: 'spell_elem_fire_bolt' },
      { kind: 'spell', spellId: 'spell_life_mend' },
      { kind: 'spell', spellId: 'spell_dark_raise_skeleton' },
      { kind: 'spell', spellId: 'spell_elem_spark' },
    ];
    for (let i = 0; i < Math.min(layout.slotsPerPage, avatarDefaults.length); i++) {
      const candidate = avatarDefaults[i];
      if (
        candidate &&
        candidate.kind === 'spell' &&
        !isHeroSpellAssignable(hero, candidate.spellId)
      ) {
        pages[0][i] = null;
      } else {
        pages[0][i] = candidate;
      }
    }
  } else {
    // Non-Avatar heroes receive strictly their own assignable spells (never copying Avatar's bar)
    let cursor = 0;
    if (isHeroSkillAvailable(hero, 'cleave') && cursor < layout.slotsPerPage) {
      pages[0][cursor] = { kind: 'skill', skillId: 'cleave' };
      cursor += 1;
    }
    for (const spellId of Object.keys(PROTOTYPE_SPELLS)) {
      if (cursor >= layout.slotsPerPage) break;
      if (isHeroSpellAssignable(hero, spellId)) {
        pages[0][cursor] = { kind: 'spell', spellId };
        cursor += 1;
      }
    }
  }

  return {
    heroId: hero.heroId,
    activePage: 0,
    pages,
  };
}

export function createInitialCampaignActionBarState(
  campaign: CampaignState,
  layout: ActionBarLayoutConfig = DEFAULT_ACTION_BAR_LAYOUT
): CampaignActionBarState {
  const byHeroId: Record<string, HeroActionBarProfile> = {};
  for (const hero of Object.values(campaign.heroes)) {
    byHeroId[hero.heroId] = createDefaultHeroActionBarProfile(hero, layout);
  }
  return {
    schemaVersion: ACTION_BAR_SCHEMA_VERSION,
    layout: { ...layout },
    activeHeroId: campaign.avatarId,
    byHeroId,
  };
}

function assignmentKey(a: ActionSlotAssignment): string | null {
  if (!a) return null;
  return a.kind === 'skill' ? `skill:${a.skillId}` : `spell:${a.spellId}`;
}

function assignmentsEqual(a: ActionSlotAssignment, b: ActionSlotAssignment): boolean {
  if (a === null || b === null) return a === b;
  if (a.kind !== b.kind) return false;
  if (a.kind === 'skill' && b.kind === 'skill') return a.skillId === b.skillId;
  if (a.kind === 'spell' && b.kind === 'spell') return a.spellId === b.spellId;
  return false;
}

/**
 * Ensures all campaign heroes have valid profiles, prunes unknown hero IDs,
 * strips unknown/unassignable abilities, deduplicates slot references across all pages,
 * clamps indices, and falls back activeHeroId to avatarId if a companion was dismissed.
 */
export function ensureCampaignActionBarSynced(
  state: CampaignActionBarState,
  campaign: CampaignState
): CampaignActionBarState {
  const layout = state.layout ?? DEFAULT_ACTION_BAR_LAYOUT;

  // Prune profiles for heroes that no longer exist in campaign.heroes (FA-09R-07)
  for (const existingHeroId of Object.keys(state.byHeroId)) {
    if (!campaign.heroes[existingHeroId]) {
      delete state.byHeroId[existingHeroId];
    }
  }

  for (const hero of Object.values(campaign.heroes)) {
    const existing = state.byHeroId[hero.heroId];
    if (!existing) {
      state.byHeroId[hero.heroId] = createDefaultHeroActionBarProfile(hero, layout);
      continue;
    }

    while (existing.pages.length < layout.pageCount) {
      existing.pages.push(Array.from({ length: layout.slotsPerPage }, () => null));
    }
    if (existing.pages.length > layout.pageCount) {
      existing.pages.length = layout.pageCount;
    }

    const seenKeys = new Set<string>();
    for (let p = 0; p < existing.pages.length; p++) {
      const row = existing.pages[p];
      if (!Array.isArray(row)) {
        existing.pages[p] = Array.from({ length: layout.slotsPerPage }, () => null);
        continue;
      }
      while (row.length < layout.slotsPerPage) row.push(null);
      if (row.length > layout.slotsPerPage) row.length = layout.slotsPerPage;

      for (let s = 0; s < row.length; s++) {
        const cell = row[s];
        if (!cell) continue;
        let valid = false;
        if (cell.kind === 'skill') {
          valid = Boolean(COMBAT_SKILL_META[cell.skillId] && isHeroSkillAvailable(hero, cell.skillId));
        } else if (cell.kind === 'spell') {
          valid = isHeroSpellAssignable(hero, cell.spellId);
        }
        const key = valid ? assignmentKey(cell) : null;
        if (!valid || !key || seenKeys.has(key)) {
          row[s] = null;
        } else {
          seenKeys.add(key);
        }
      }
    }

    existing.activePage = Math.max(
      0,
      Math.min(existing.pages.length - 1, Math.floor(existing.activePage || 0))
    );
  }

  if (
    !state.activeHeroId ||
    !campaign.activePartyHeroIds.includes(state.activeHeroId) ||
    !campaign.heroes[state.activeHeroId]
  ) {
    state.activeHeroId = campaign.avatarId;
  }

  return state;
}

export function setActiveBarHero(
  state: CampaignActionBarState,
  campaign: CampaignState,
  heroId: string
): { ok: boolean; reasonRu?: string } {
  if (!campaign.activePartyHeroIds.includes(heroId) || !campaign.heroes[heroId]) {
    return { ok: false, reasonRu: 'Герой не состоит в активной группе.' };
  }
  ensureCampaignActionBarSynced(state, campaign);
  state.activeHeroId = heroId;
  return { ok: true };
}

export function setHeroActionBarPage(
  state: CampaignActionBarState,
  campaign: CampaignState,
  heroId: string,
  pageIndex: number
): { ok: boolean; activePage: number } {
  ensureCampaignActionBarSynced(state, campaign);
  const profile = state.byHeroId[heroId];
  if (!profile) return { ok: false, activePage: 0 };
  const clamped =
    ((Math.floor(pageIndex) % profile.pages.length) + profile.pages.length) % profile.pages.length;
  profile.activePage = clamped;
  return { ok: true, activePage: clamped };
}

/**
 * Assigns a learned spell or available combat skill to a slot by reference.
 * Never mutates HeroState.spells; clears any duplicate assignment of the same ability on that hero's bar.
 */
export function assignAbilityToHeroSlot(
  state: CampaignActionBarState,
  campaign: CampaignState,
  heroId: string,
  pageIndex: number,
  slotIndex: number,
  assignment: Exclude<ActionSlotAssignment, null>
): { ok: boolean; reasonRu?: string } {
  ensureCampaignActionBarSynced(state, campaign);
  const hero = campaign.heroes[heroId];
  const profile = state.byHeroId[heroId];
  if (!hero || !profile) {
    return { ok: false, reasonRu: 'Профиль героя не найден.' };
  }
  if (
    pageIndex < 0 ||
    pageIndex >= profile.pages.length ||
    slotIndex < 0 ||
    slotIndex >= state.layout.slotsPerPage
  ) {
    return { ok: false, reasonRu: 'Некорректный индекс слота панели.' };
  }

  if (assignment.kind === 'skill') {
    if (!COMBAT_SKILL_META[assignment.skillId] || !isHeroSkillAvailable(hero, assignment.skillId)) {
      return { ok: false, reasonRu: 'Боевой навык недоступен выбранному персонажу.' };
    }
  } else {
    if (!PROTOTYPE_SPELLS[assignment.spellId]) {
      return { ok: false, reasonRu: 'Неизвестное заклинание.' };
    }
    if (!isHeroSpellAssignable(hero, assignment.spellId)) {
      return {
        ok: false,
        reasonRu: 'Заклинание ещё не изучено или недоступно в книге этого героя.',
      };
    }
  }

  // Deduplicate existing reference across the hero's pages so one ability occupies at most one slot
  for (let p = 0; p < profile.pages.length; p++) {
    for (let s = 0; s < profile.pages[p].length; s++) {
      if (p === pageIndex && s === slotIndex) continue;
      if (assignmentsEqual(profile.pages[p][s], assignment)) {
        profile.pages[p][s] = null;
      }
    }
  }

  profile.pages[pageIndex][slotIndex] =
    assignment.kind === 'skill'
      ? { kind: 'skill', skillId: assignment.skillId }
      : { kind: 'spell', spellId: assignment.spellId };

  return { ok: true };
}

/**
 * Moves or swaps two slots on a hero's action bar (supports reordering within a page or across pages).
 */
export function moveOrSwapHeroActionSlots(
  state: CampaignActionBarState,
  campaign: CampaignState,
  heroId: string,
  fromPage: number,
  fromSlot: number,
  toPage: number,
  toSlot: number
): { ok: boolean; reasonRu?: string } {
  ensureCampaignActionBarSynced(state, campaign);
  const profile = state.byHeroId[heroId];
  if (!profile) return { ok: false, reasonRu: 'Профиль героя не найден.' };
  if (
    fromPage < 0 ||
    fromPage >= profile.pages.length ||
    toPage < 0 ||
    toPage >= profile.pages.length ||
    fromSlot < 0 ||
    fromSlot >= state.layout.slotsPerPage ||
    toSlot < 0 ||
    toSlot >= state.layout.slotsPerPage
  ) {
    return { ok: false, reasonRu: 'Некорректные индексы слотов.' };
  }
  if (fromPage === toPage && fromSlot === toSlot) {
    return { ok: true };
  }

  const src = profile.pages[fromPage][fromSlot];
  const dst = profile.pages[toPage][toSlot];
  profile.pages[toPage][toSlot] = src;
  profile.pages[fromPage][fromSlot] = dst;
  return { ok: true };
}

/**
 * Clears an action-bar slot reference without removing the spell from HeroState.spells.
 */
export function clearHeroActionSlot(
  state: CampaignActionBarState,
  campaign: CampaignState,
  heroId: string,
  pageIndex: number,
  slotIndex: number
): { ok: boolean } {
  ensureCampaignActionBarSynced(state, campaign);
  const profile = state.byHeroId[heroId];
  if (
    !profile ||
    pageIndex < 0 ||
    pageIndex >= profile.pages.length ||
    slotIndex < 0 ||
    slotIndex >= state.layout.slotsPerPage
  ) {
    return { ok: false };
  }
  profile.pages[pageIndex][slotIndex] = null;
  return { ok: true };
}

export function findAssignedLocationInProfile(
  profile: HeroActionBarProfile,
  target: Exclude<ActionSlotAssignment, null>
): { pageIndex: number; slotIndex: number } | null {
  for (let p = 0; p < profile.pages.length; p++) {
    for (let s = 0; s < profile.pages[p].length; s++) {
      if (assignmentsEqual(profile.pages[p][s], target)) {
        return { pageIndex: p, slotIndex: s };
      }
    }
  }
  return null;
}

export function resolveHeroActionBarSlots(
  state: CampaignActionBarState,
  campaign: CampaignState,
  heroId: string,
  sceneHeroCooldowns: { cleaveCooldown: number; rallyCooldown: number; heroDead: boolean }
): ResolvedActionSlotView[] {
  ensureCampaignActionBarSynced(state, campaign);
  const avatar = campaign.heroes[campaign.avatarId];
  const hero = campaign.heroes[heroId] ?? avatar;
  const profile = state.byHeroId[hero.heroId];
  const pageIndex = profile.activePage;
  const pageSlots = profile.pages[pageIndex] ?? [];
  const isCompanionOffField = !hero.isAvatar;
  const heroDead =
    hero.deathState.lifecycle !== 'Alive' ||
    avatar?.deathState.lifecycle !== 'Alive' ||
    sceneHeroCooldowns.heroDead;

  return pageSlots.map((assignment, slotIndex) => {
    const hotkey = ACTIVE_SLOT_HOTKEYS[slotIndex] ?? String(slotIndex + 1);
    if (!assignment) {
      return {
        slotIndex,
        pageIndex,
        hotkey,
        assignment: null,
        status: 'empty',
        canActivate: false,
        nameRu: 'Пустой слот',
        shortLabelRu: 'Слот',
        schoolOrKind: 'empty',
        manaCost: 0,
        bloodHpCost: 0,
        cooldownRemainingSec: 0,
        rank: 0,
        statusNoteRu: 'Назначьте умение из Книги заклинаний',
        targetContext: 'enemy',
      };
    }

    if (assignment.kind === 'skill') {
      const meta = COMBAT_SKILL_META[assignment.skillId];
      const availableToHero = isHeroSkillAvailable(hero, assignment.skillId);
      const cd = hero.isAvatar
        ? assignment.skillId === 'cleave'
          ? Math.max(0, sceneHeroCooldowns.cleaveCooldown)
          : Math.max(0, sceneHeroCooldowns.rallyCooldown)
        : 0;

      let status: AbilitySlotVisualStatus = 'available';
      let statusNoteRu = 'Готово';
      if (isCompanionOffField) {
        status = 'companion_not_on_field';
        statusNoteRu = COMPANION_FIELD_UNAVAILABLE_MESSAGE_RU;
      } else if (heroDead) {
        status = 'hero_dead';
        statusNoteRu = 'Возрождение у Камня Душ';
      } else if (!availableToHero) {
        status = 'unlearned_or_locked';
        statusNoteRu = 'Недоступно герою';
      } else if (cd > 0) {
        status = 'cooldown';
        statusNoteRu = `Перезарядка ${Math.ceil(cd)}с`;
      }

      return {
        slotIndex,
        pageIndex,
        hotkey,
        assignment,
        status,
        canActivate: status === 'available',
        nameRu: meta.nameRu,
        shortLabelRu: meta.shortLabelRu,
        schoolOrKind: 'combat',
        manaCost: 0,
        bloodHpCost: 0,
        cooldownRemainingSec: Math.ceil(cd),
        rank: 1,
        statusNoteRu,
        targetContext: meta.targetContext,
      };
    }

    const def = PROTOTYPE_SPELLS[assignment.spellId];
    if (!def) {
      return {
        slotIndex,
        pageIndex,
        hotkey,
        assignment,
        status: 'unlearned_or_locked',
        canActivate: false,
        nameRu: 'Неизвестно',
        shortLabelRu: 'Закр.',
        schoolOrKind: 'elemental',
        manaCost: 0,
        bloodHpCost: 0,
        cooldownRemainingSec: 0,
        rank: 0,
        statusNoteRu: 'Заклинание отсутствует',
        targetContext: 'enemy',
      };
    }

    const cleanName = cleanCatalogSpellName(def.nameRu);
    const shortLabelRu = getShortSpellLabelRu(def.spellId, cleanName);
    const st = hero.spells[def.spellId];
    const learned = st?.acquisitionState === 'Learned';
    const canAutoLearn =
      st?.acquisitionState === 'ReadyToLearn' && hero.unspent.magicPoints > 0;
    const manaCost = computeSpellManaCost(hero, def.spellId);
    const bloodHpCost = def.bloodHpCost ?? 0;

    let status: AbilitySlotVisualStatus = 'available';
    let statusNoteRu = `${manaCost} МП`;
    if (isCompanionOffField) {
      status = 'companion_not_on_field';
      statusNoteRu = COMPANION_FIELD_UNAVAILABLE_MESSAGE_RU;
    } else if (heroDead) {
      status = 'hero_dead';
      statusNoteRu = 'Возрождение у Камня Душ';
    } else if (TACTICALLY_UNAVAILABLE_SPELLS.has(def.spellId)) {
      status = 'tactical_effect_unavailable';
      statusNoteRu = TACTICAL_UNAVAILABLE_MESSAGE_RU;
    } else if (!learned && !canAutoLearn) {
      status = 'unlearned_or_locked';
      statusNoteRu =
        st?.acquisitionState === 'ReadyToLearn' ? 'Нужно очко магии' : 'Не изучено';
    } else if (hero.mana < manaCost) {
      status = 'insufficient_mana';
      statusNoteRu = `Нужно ${manaCost} МП`;
    } else if (bloodHpCost > 0 && hero.hp <= bloodHpCost) {
      status = 'insufficient_hp';
      statusNoteRu = `Нужно >${bloodHpCost} ОЗ`;
    }

    return {
      slotIndex,
      pageIndex,
      hotkey,
      assignment,
      status,
      canActivate: status === 'available',
      nameRu: cleanName,
      shortLabelRu,
      schoolOrKind: def.school,
      manaCost,
      bloodHpCost,
      cooldownRemainingSec: 0,
      rank: st?.rank ?? 0,
      statusNoteRu,
      targetContext: getSpellTargetContext(def.spellId),
    };
  });
}

export function buildSpellbookCatalogForHero(
  state: CampaignActionBarState,
  campaign: CampaignState,
  heroId: string
): SpellbookAbilityEntryView[] {
  ensureCampaignActionBarSynced(state, campaign);
  const hero = campaign.heroes[heroId] ?? campaign.heroes[campaign.avatarId];
  const profile = state.byHeroId[hero.heroId];
  const entries: SpellbookAbilityEntryView[] = [];

  for (const skillId of ['cleave', 'rally'] as CombatSkillId[]) {
    const meta = COMBAT_SKILL_META[skillId];
    const assignable = isHeroSkillAvailable(hero, skillId);
    const assignedSlot = findAssignedLocationInProfile(profile, { kind: 'skill', skillId });
    entries.push({
      entryKey: `skill:${skillId}`,
      kind: 'skill',
      skillId,
      nameRu: meta.nameRu,
      shortLabelRu: meta.shortLabelRu,
      descriptionRu: meta.descriptionRu,
      school: 'combat',
      schoolLabelRu: MAGIC_SCHOOL_LABELS_RU.combat,
      acquisitionState: assignable ? 'Innate' : 'KnownUnavailable',
      assignable,
      rank: assignable ? 1 : 0,
      maxRank: 1,
      manaCost: 0,
      bloodHpCost: 0,
      castTimeSec: 0,
      magicStrain: 0,
      cooldownSec: meta.cooldownSec,
      targetContext: meta.targetContext,
      statusBadgeRu: assignable ? 'Боевой навык' : 'Только Аватар / Воин',
      lockReasonRu: assignable ? undefined : 'Этот навык недоступен выбранному персонажу.',
      assignedSlot,
    });
  }

  for (const def of Object.values(PROTOTYPE_SPELLS)) {
    const cleanName = cleanCatalogSpellName(def.nameRu);
    const st = hero.spells[def.spellId] ?? {
      spellId: def.spellId,
      acquisitionState: 'Unknown' as SpellAcquisitionState,
      rank: 0,
    };
    const assignable = isHeroSpellAssignable(hero, def.spellId);
    const manaCost = computeSpellManaCost(hero, def.spellId);
    const castTimeSec = computeSpellCastTime(hero, def.spellId);
    const assignedSlot = findAssignedLocationInProfile(profile, {
      kind: 'spell',
      spellId: def.spellId,
    });

    let statusBadgeRu = 'Не в книге';
    let lockReasonRu: string | undefined;
    if (st.acquisitionState === 'Learned') {
      statusBadgeRu = `Изучено · Ранг ${st.rank}/${def.maxRank}`;
    } else if (st.acquisitionState === 'ReadyToLearn') {
      statusBadgeRu = 'Готово к изучению';
    } else if (st.acquisitionState === 'KnownUnavailable') {
      statusBadgeRu = `Требуется школа ${MAGIC_SCHOOL_LABELS_RU[def.school]} ${def.requiredSchoolMastery}`;
      lockReasonRu = `Формула известна, но требуется мастерство школы «${MAGIC_SCHOOL_LABELS_RU[def.school]}» ур. ${def.requiredSchoolMastery}.`;
    } else {
      statusBadgeRu = 'Не открыто (нужен свиток/школа)';
      lockReasonRu = 'Заклинание ещё не внесено в Гримуар этого персонажа.';
    }

    entries.push({
      entryKey: `spell:${def.spellId}`,
      kind: 'spell',
      spellId: def.spellId,
      nameRu: cleanName,
      shortLabelRu: getShortSpellLabelRu(def.spellId, cleanName),
      descriptionRu: def.counterplayNote,
      school: def.school,
      schoolLabelRu: MAGIC_SCHOOL_LABELS_RU[def.school],
      acquisitionState: st.acquisitionState,
      assignable,
      rank: st.rank,
      maxRank: def.maxRank,
      manaCost,
      bloodHpCost: def.bloodHpCost ?? 0,
      castTimeSec,
      magicStrain: def.magicStrainContribution,
      cooldownSec: 0,
      targetContext: getSpellTargetContext(def.spellId),
      statusBadgeRu,
      lockReasonRu,
      assignedSlot,
    });
  }

  return entries;
}

export function buildPartyHeroSwitcherViews(campaign: CampaignState): PartyHeroSwitcherView[] {
  return campaign.activePartyHeroIds
    .map((id) => campaign.heroes[id])
    .filter((h): h is HeroState => Boolean(h))
    .map((h) => {
      const learnedSpellCount = Object.values(h.spells).filter(
        (sp) => sp.acquisitionState === 'Learned' || sp.acquisitionState === 'ReadyToLearn'
      ).length;
      const shortNameRu = h.isAvatar
        ? 'Аватар'
        : h.nameRu.length > 11
          ? `${h.nameRu.slice(0, 10)}…`
          : h.nameRu;
      return {
        heroId: h.heroId,
        nameRu: h.isAvatar ? 'Аватар' : h.nameRu,
        shortNameRu,
        isAvatar: h.isAvatar,
        level: h.level,
        hp: Math.ceil(h.hp),
        maxHp: Math.round(h.maxHp),
        mana: Math.floor(h.mana),
        maxMana: Math.round(h.maxMana),
        learnedSpellCount,
      };
    });
}

/**
 * Safely parses & sanitizes an untrusted persisted action-bar payload without throwing.
 * Enforces schemaVersion === 1, prunes unknown hero IDs, strips unknown/unassignable abilities,
 * and deduplicates all slot references across pages.
 */
export function sanitizePersistedActionBarState(
  raw: unknown,
  campaign: CampaignState,
  fallbackLayout: ActionBarLayoutConfig = DEFAULT_ACTION_BAR_LAYOUT
): CampaignActionBarState {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return createInitialCampaignActionBarState(campaign, fallbackLayout);
  }
  const obj = raw as Record<string, unknown>;

  // Reject unsupported or missing schemaVersion safely (FA-09R-07)
  if (obj.schemaVersion !== ACTION_BAR_SCHEMA_VERSION) {
    return createInitialCampaignActionBarState(campaign, fallbackLayout);
  }

  const rawLayout =
    obj.layout && typeof obj.layout === 'object' && !Array.isArray(obj.layout)
      ? (obj.layout as Record<string, unknown>)
      : {};

  const clampInt = (v: unknown, def: number, min: number, max: number): number =>
    typeof v === 'number' && Number.isFinite(v)
      ? Math.max(min, Math.min(max, Math.floor(v)))
      : def;

  const layout: ActionBarLayoutConfig = {
    slotsPerPage: clampInt(rawLayout.slotsPerPage, fallbackLayout.slotsPerPage, 3, 12),
    columns: clampInt(rawLayout.columns, fallbackLayout.columns, 2, 6),
    pageCount: clampInt(rawLayout.pageCount, fallbackLayout.pageCount, 1, 4),
  };

  const byHeroId: Record<string, HeroActionBarProfile> = {};
  const rawByHero =
    obj.byHeroId && typeof obj.byHeroId === 'object' && !Array.isArray(obj.byHeroId)
      ? (obj.byHeroId as Record<string, unknown>)
      : {};

  for (const [heroId, rawProfile] of Object.entries(rawByHero)) {
    const hero = campaign.heroes[heroId];
    if (!hero) continue; // Prune unknown hero IDs (FA-09R-07)
    if (!rawProfile || typeof rawProfile !== 'object' || Array.isArray(rawProfile)) continue;
    const pObj = rawProfile as Record<string, unknown>;
    const rawPages = Array.isArray(pObj.pages) ? pObj.pages : [];
    const seenKeys = new Set<string>();

    const pages: ActionSlotAssignment[][] = Array.from({ length: layout.pageCount }, (_, pIdx) => {
      const srcRow = Array.isArray(rawPages[pIdx]) ? (rawPages[pIdx] as unknown[]) : [];
      return Array.from({ length: layout.slotsPerPage }, (__, sIdx) => {
        const cell = srcRow[sIdx];
        if (!cell || typeof cell !== 'object' || Array.isArray(cell)) return null;
        const cObj = cell as Record<string, unknown>;
        if (
          cObj.kind === 'skill' &&
          (cObj.skillId === 'cleave' || cObj.skillId === 'rally') &&
          isHeroSkillAvailable(hero, cObj.skillId)
        ) {
          const key = `skill:${cObj.skillId}`;
          if (seenKeys.has(key)) return null;
          seenKeys.add(key);
          return { kind: 'skill', skillId: cObj.skillId };
        }
        if (
          cObj.kind === 'spell' &&
          typeof cObj.spellId === 'string' &&
          isHeroSpellAssignable(hero, cObj.spellId)
        ) {
          const key = `spell:${cObj.spellId}`;
          if (seenKeys.has(key)) return null;
          seenKeys.add(key);
          return { kind: 'spell', spellId: cObj.spellId };
        }
        return null;
      });
    });

    byHeroId[heroId] = {
      heroId,
      activePage: clampInt(pObj.activePage, 0, 0, layout.pageCount - 1),
      pages,
    };
  }

  const state: CampaignActionBarState = {
    schemaVersion: ACTION_BAR_SCHEMA_VERSION,
    layout,
    activeHeroId:
      typeof obj.activeHeroId === 'string' && obj.activeHeroId.trim().length > 0
        ? obj.activeHeroId
        : campaign.avatarId,
    byHeroId,
  };

  return ensureCampaignActionBarSynced(state, campaign);
}
