import {
  ArrowRight,
  Backpack,
  BookOpen,
  BookmarkPlus,
  BowArrow,
  Brain,
  BrickWallShield,
  Castle,
  Crosshair,
  Droplet,
  Expand,
  Flag,
  Flame,
  Footprints,
  Gem,
  GripHorizontal,
  Hammer,
  HeartPulse,
  Layers,
  Map,
  Mountain,
  Pickaxe,
  Shield,
  Shrink,
  Skull,
  Snowflake,
  Sparkles,
  Sun,
  Sword,
  Swords,
  Tent,
  Trees,
  User,
  Users,
  Wheat,
  Zap,
  type LucideIcon,
} from 'lucide-react';

export type HudLegendCategoryId = 'navigation' | 'spells' | 'combat' | 'other';

export interface HudIconEntry {
  id: string;
  icon: LucideIcon;
  nameRu: string;
  descriptionRu: string;
  accentClass?: string;
}

export interface HudLegendSection {
  id: HudLegendCategoryId;
  titleRu: string;
  entries: HudIconEntry[];
}

export const HUD_NAV_ICONS = {
  avatar: {
    id: 'nav_avatar',
    icon: User,
    nameRu: 'Аватар',
    descriptionRu: 'Выбрать Аватара и сфокусировать на нём камеру.',
    accentClass: 'text-[#facc15]',
  },
  army: {
    id: 'nav_army',
    icon: Swords,
    nameRu: 'Армия',
    descriptionRu: 'Выбрать все боевые отряды игрока.',
    accentClass: 'text-[#eae3d2]',
  },
  select_box: {
    id: 'nav_select_box',
    icon: Crosshair,
    nameRu: 'Рамка',
    descriptionRu: 'Включить режим выделения нескольких отрядов рамкой.',
    accentClass: 'text-[#eae3d2]',
  },
  build: {
    id: 'nav_build',
    icon: Castle,
    nameRu: 'Стройка',
    descriptionRu: 'Открыть панель строительства и назначения рабочих.',
    accentClass: 'text-[#facc15]',
  },
  map: {
    id: 'nav_map',
    icon: Map,
    nameRu: 'Карта',
    descriptionRu: 'Открыть мини-карту сектора и управление масштабом.',
    accentClass: 'text-[#eae3d2]',
  },
} as const satisfies Record<string, HudIconEntry>;

export const HUD_SPELL_ICONS: Record<string, HudIconEntry> = {
  spell_elem_fire_bolt: {
    id: 'spell_elem_fire_bolt',
    icon: Flame,
    nameRu: 'Огненный разряд',
    descriptionRu: 'Стихийный огненный снаряд по выбранной цели.',
    accentClass: 'text-[#fb923c]',
  },
  spell_elem_spark: {
    id: 'spell_elem_spark',
    icon: Zap,
    nameRu: 'Искра молнии',
    descriptionRu: 'Быстрый электрический разряд стихийной магии.',
    accentClass: 'text-[#fbbf24]',
  },
  spell_elem_frost_nova: {
    id: 'spell_elem_frost_nova',
    icon: Snowflake,
    nameRu: 'Морозный импульс',
    descriptionRu: 'Ледяная волна, поражающая и замедляющая противников.',
    accentClass: 'text-[#38bdf8]',
  },
  spell_life_mend: {
    id: 'spell_life_mend',
    icon: HeartPulse,
    nameRu: 'Восстановление',
    descriptionRu: 'Исцеление Аватара и союзников магией жизни.',
    accentClass: 'text-[#4ade80]',
  },
  spell_dark_raise_skeleton: {
    id: 'spell_dark_raise_skeleton',
    icon: Skull,
    nameRu: 'Поднятие скелета',
    descriptionRu: 'Призыв скелета-воина (Некромантия).',
    accentClass: 'text-[#c084fc]',
  },
  spell_dark_blood_pact: {
    id: 'spell_dark_blood_pact',
    icon: Droplet,
    nameRu: 'Импульс крови',
    descriptionRu: 'Усиленное тёмное заклинание ценой жизненной силы.',
    accentClass: 'text-[#f87171]',
  },
  spell_mind_fear: {
    id: 'spell_mind_fear',
    icon: Brain,
    nameRu: 'Волна страха',
    descriptionRu: 'Психическое воздействие магией разума.',
    accentClass: 'text-[#a78bfa]',
  },
  spell_light_ward: {
    id: 'spell_light_ward',
    icon: Sun,
    nameRu: 'Световой щит',
    descriptionRu: 'Защитный барьер магии света.',
    accentClass: 'text-[#fde047]',
  },
  spell_spatial_blink: {
    id: 'spell_spatial_blink',
    icon: Sparkles,
    nameRu: 'Пространственный сдвиг',
    descriptionRu: 'Мгновенное перемещение пространственной магией.',
    accentClass: 'text-[#67e8f9]',
  },
};

export function getSpellIcon(spellId: string): LucideIcon {
  return HUD_SPELL_ICONS[spellId]?.icon ?? Sparkles;
}

export const HUD_COMBAT_ACTION_ICONS = {
  cleave: {
    id: 'combat_cleave',
    icon: Sword,
    nameRu: 'Удар',
    descriptionRu: 'Мощная ближняя атака Аватара по ближайшим врагам.',
    accentClass: 'text-[#fca5a5]',
  },
  rally: {
    id: 'combat_rally',
    icon: Flag,
    nameRu: 'Клич',
    descriptionRu: 'Боевой клич Аватара, усиливающий союзные отряды.',
    accentClass: 'text-[#93c5fd]',
  },
  attack: {
    id: 'combat_attack',
    icon: Swords,
    nameRu: 'Атака',
    descriptionRu: 'Указать вражескую цель для выбранных отрядов.',
    accentClass: 'text-[#fca5a5]',
  },
  follow_hero: {
    id: 'combat_follow_hero',
    icon: Footprints,
    nameRu: 'За Аватаром',
    descriptionRu: 'Приказ выбранным отрядам следовать за Аватаром.',
    accentClass: 'text-[#eae3d2]',
  },
  attack_east: {
    id: 'combat_attack_east',
    icon: ArrowRight,
    nameRu: 'Атака на восток',
    descriptionRu: 'Направить выбранные отряды в наступление.',
    accentClass: 'text-[#fca5a5]',
  },
  hold: {
    id: 'combat_hold',
    icon: Shield,
    nameRu: 'Удерживать позицию',
    descriptionRu: 'Остановить отряды и удерживать занятую точку.',
    accentClass: 'text-[#eae3d2]',
  },
  formation_compact: {
    id: 'combat_formation_compact',
    icon: Shrink,
    nameRu: 'Компактный строй',
    descriptionRu: 'Плотное построение отряда.',
    accentClass: 'text-[#facc15]',
  },
  formation_loose: {
    id: 'combat_formation_loose',
    icon: Expand,
    nameRu: 'Рассредоточенный строй',
    descriptionRu: 'Широкое построение для снижения урона по площади.',
    accentClass: 'text-[#facc15]',
  },
  formation_line: {
    id: 'combat_formation_line',
    icon: GripHorizontal,
    nameRu: 'Строй линией',
    descriptionRu: 'Выстраивание отряда в боевую линию.',
    accentClass: 'text-[#facc15]',
  },
} as const satisfies Record<string, HudIconEntry>;

export const HUD_OTHER_ACTION_ICONS = {
  inventory: {
    id: 'other_inventory',
    icon: Backpack,
    nameRu: 'Рюкзак',
    descriptionRu: 'Открыть снаряжение, свитки и инвентарь отряда.',
    accentClass: 'text-[#facc15]',
  },
  repair: {
    id: 'other_repair',
    icon: Hammer,
    nameRu: 'Ремонт',
    descriptionRu: 'Починить повреждённую постройку за древесину.',
    accentClass: 'text-[#bef264]',
  },
  train_swordsman: {
    id: 'other_train_swordsman',
    icon: Sword,
    nameRu: 'Нанять мечника',
    descriptionRu: 'Обучить мечника ближнего боя в казармах.',
    accentClass: 'text-[#eae3d2]',
  },
  train_archer: {
    id: 'other_train_archer',
    icon: BowArrow,
    nameRu: 'Нанять лучника',
    descriptionRu: 'Обучить стрелка дальнего боя на стрельбище.',
    accentClass: 'text-[#eae3d2]',
  },
  train_laborer: {
    id: 'other_train_laborer',
    icon: Pickaxe,
    nameRu: 'Нанять рабочего',
    descriptionRu: 'Обучить рабочего для добычи ресурсов и стройки.',
    accentClass: 'text-[#eae3d2]',
  },
  workers: {
    id: 'other_workers',
    icon: Pickaxe,
    nameRu: 'Назначить рабочих',
    descriptionRu: 'Открыть контекстный выбор ресурса для рабочих.',
    accentClass: 'text-[#a3e635]',
  },
  resource_wood: {
    id: 'other_resource_wood',
    icon: Trees,
    nameRu: 'Добыча: Лес',
    descriptionRu: 'Отправить рабочего на заготовку древесины.',
    accentClass: 'text-[#a3e635]',
  },
  resource_gold: {
    id: 'other_resource_gold',
    icon: Gem,
    nameRu: 'Добыча: Руда',
    descriptionRu: 'Отправить рабочего на добычу золота и руды.',
    accentClass: 'text-[#facc15]',
  },
  resource_stone: {
    id: 'other_resource_stone',
    icon: Mountain,
    nameRu: 'Добыча: Камень',
    descriptionRu: 'Отправить рабочего на добычу камня.',
    accentClass: 'text-[#cbd5e1]',
  },
  building_barracks: {
    id: 'other_building_barracks',
    icon: Tent,
    nameRu: 'Казармы',
    descriptionRu: 'Постройка для подготовки мечников.',
    accentClass: 'text-[#eae3d2]',
  },
  building_archer_range: {
    id: 'other_building_archer_range',
    icon: BowArrow,
    nameRu: 'Стрельбище',
    descriptionRu: 'Постройка для подготовки лучников.',
    accentClass: 'text-[#eae3d2]',
  },
  building_farm: {
    id: 'other_building_farm',
    icon: Wheat,
    nameRu: 'Ферма',
    descriptionRu: 'Постройка, увеличивающая лимит численности отряда.',
    accentClass: 'text-[#eae3d2]',
  },
  building_tower: {
    id: 'other_building_tower',
    icon: BrickWallShield,
    nameRu: 'Дозорная башня',
    descriptionRu: 'Оборонительная башня, обстреливающая врагов.',
    accentClass: 'text-[#eae3d2]',
  },
  assign_group: {
    id: 'other_assign_group',
    icon: BookmarkPlus,
    nameRu: 'Назначение групп',
    descriptionRu: 'Переключить режим привязки отрядов к слотам 1–6.',
    accentClass: 'text-[#facc15]',
  },
  select_all_army: {
    id: 'other_select_all_army',
    icon: Users,
    nameRu: 'Выбрать всю армию',
    descriptionRu: 'Быстро выделить все боевые отряды.',
    accentClass: 'text-[#facc15]',
  },
  spellbook_config: {
    id: 'other_spellbook_config',
    icon: BookOpen,
    nameRu: 'Книга заклинаний',
    descriptionRu: 'Открыть Гримуар и настройку пользовательской панели умений.',
    accentClass: 'text-[#facc15]',
  },
  action_bar_pages: {
    id: 'other_action_bar_pages',
    icon: Layers,
    nameRu: 'Страница панели',
    descriptionRu: 'Переключить активную страницу слотов умений (1/2).',
    accentClass: 'text-[#38bdf8]',
  },
} as const satisfies Record<string, HudIconEntry>;

export function getCombatSkillIcon(skillId: 'cleave' | 'rally'): LucideIcon {
  return skillId === 'cleave' ? HUD_COMBAT_ACTION_ICONS.cleave.icon : HUD_COMBAT_ACTION_ICONS.rally.icon;
}

export const HUD_ICON_LEGEND_SECTIONS: HudLegendSection[] = [
  {
    id: 'navigation',
    titleRu: 'Навигация',
    entries: Object.values(HUD_NAV_ICONS),
  },
  {
    id: 'spells',
    titleRu: 'Заклинания',
    entries: Object.values(HUD_SPELL_ICONS),
  },
  {
    id: 'combat',
    titleRu: 'Боевые действия',
    entries: Object.values(HUD_COMBAT_ACTION_ICONS),
  },
  {
    id: 'other',
    titleRu: 'Прочие действия',
    entries: Object.values(HUD_OTHER_ACTION_ICONS),
  },
];
