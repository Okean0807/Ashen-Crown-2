import assert from 'node:assert/strict';
import test from 'node:test';
import {
  computeSnapshotChecksum,
  createSaveSnapshot,
  executePortalMapTransition,
  validateAndLoadSnapshot,
} from '../src/core/inventoryAndSave';
import {
  allocateMagicSchoolPoint,
  dismissPartyHero,
  summonCompanionHeroToParty,
} from '../src/core/progression';
import { createInitialVerticalSliceSandbox } from '../src/core/sandboxFactory';
import {
  assignAbilityToHeroSlot,
  clearHeroActionSlot,
  createInitialCampaignActionBarState,
  ensureCampaignActionBarSynced,
  moveOrSwapHeroActionSlots,
  resolveHeroActionBarSlots,
  sanitizePersistedActionBarState,
  setHeroActionBarPage,
  TACTICAL_UNAVAILABLE_MESSAGE_RU,
} from '../src/game/actionBarModel';
import { CoreGameBridge } from '../src/game/coreBridge';
import { GameEngine } from '../src/game/engine';
import { createUnit } from '../src/game/mapGen';
import { validateStoredSavePayload } from '../src/game/saveValidation';

function withMockLocalStorage<T>(fn: (store: Map<string, string>) => T): T {
  const store = new Map<string, string>();
  const prev = (globalThis as unknown as { localStorage?: Storage }).localStorage;
  (globalThis as unknown as { localStorage: Partial<Storage> }).localStorage = {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => {
      store.set(k, String(v));
    },
    removeItem: (k: string) => {
      store.delete(k);
    },
    clear: () => {
      store.clear();
    },
  };
  try {
    return fn(store);
  } finally {
    if (prev === undefined) {
      delete (globalThis as unknown as { localStorage?: Storage }).localStorage;
    } else {
      (globalThis as unknown as { localStorage: Storage }).localStorage = prev;
    }
  }
}

test('DEF-11.5-09C: Spellbook reference assignment, locked rejection, non-destructive slot removal, and custom layouts', () => {
  const sb = createInitialVerticalSliceSandbox();
  const avatarId = sb.campaign.avatarId;
  const bar = createInitialCampaignActionBarState(sb.campaign);

  assert.equal(bar.byHeroId[avatarId].pages[0].length, 6);
  assert.deepEqual(bar.byHeroId[avatarId].pages[0][2], {
    kind: 'spell',
    spellId: 'spell_elem_fire_bolt',
  });

  // Unlearned / locked spell cannot be assigned
  const lockedAssign = assignAbilityToHeroSlot(bar, sb.campaign, avatarId, 0, 5, {
    kind: 'spell',
    spellId: 'spell_mind_fear',
  });
  assert.equal(lockedAssign.ok, false);

  // Removing Fire Bolt from the action bar NEVER removes it from HeroState.spells
  assert.equal(clearHeroActionSlot(bar, sb.campaign, avatarId, 0, 2).ok, true);
  assert.equal(bar.byHeroId[avatarId].pages[0][2], null);
  assert.equal(sb.campaign.heroes[avatarId].spells.spell_elem_fire_bolt?.acquisitionState, 'Learned');
  assert.equal(sb.campaign.heroes[avatarId].spells.spell_elem_fire_bolt?.rank, 1);

  // Reassigning to Page 1 Slot 4 and deduplicating when moved to Page 0 Slot 1
  assert.equal(
    assignAbilityToHeroSlot(bar, sb.campaign, avatarId, 1, 4, {
      kind: 'spell',
      spellId: 'spell_elem_fire_bolt',
    }).ok,
    true
  );
  assert.equal(
    assignAbilityToHeroSlot(bar, sb.campaign, avatarId, 0, 1, {
      kind: 'spell',
      spellId: 'spell_elem_fire_bolt',
    }).ok,
    true
  );
  assert.equal(bar.byHeroId[avatarId].pages[1][4], null);
  assert.deepEqual(bar.byHeroId[avatarId].pages[0][1], {
    kind: 'spell',
    spellId: 'spell_elem_fire_bolt',
  });

  // Custom layout dimensions + slot swap
  const customBar = createInitialCampaignActionBarState(sb.campaign, {
    slotsPerPage: 8,
    columns: 4,
    pageCount: 3,
  });
  assert.equal(customBar.byHeroId[avatarId].pages.length, 3);
  assert.equal(customBar.byHeroId[avatarId].pages[0].length, 8);
  assert.equal(moveOrSwapHeroActionSlots(customBar, sb.campaign, avatarId, 0, 0, 0, 3).ok, true);
  assert.deepEqual(customBar.byHeroId[avatarId].pages[0][0], {
    kind: 'spell',
    spellId: 'spell_life_mend',
  });
  assert.deepEqual(customBar.byHeroId[avatarId].pages[0][3], {
    kind: 'skill',
    skillId: 'cleave',
  });
});

test('DEF-11.5-09C (D1-A / FA-09R-01): Companion profiles isolated, battlefield casting & tick blocked, exploit prevented', () => {
  withMockLocalStorage(() => {
    const engine = new GameEngine();
    engine.initNewWorld(true);
    const avatarId = engine.core.sandbox.campaign.avatarId;

    assert.equal(
      summonCompanionHeroToParty({
        campaign: engine.core.sandbox.campaign,
        heroId: 'hero_companion_1',
        nameRu: 'Спутник #1',
      }).ok,
      true
    );
    engine.core.syncActionBar();

    // Reproduce exact FA-09R-01 exploit conditions:
    // Avatar mana = 0, Avatar MagicStrain = 90, Avatar injured (50 HP)
    // Companion mana available, Companion MagicStrain = 0
    const avatar = engine.core.getAvatar();
    const comp = engine.core.sandbox.campaign.heroes.hero_companion_1;
    const heroUnit = engine.getHero()!;
    avatar.mana = 0;
    avatar.magicStrain.index = 90;
    avatar.magicStrain.status = 'critical';
    avatar.hp = 50;
    heroUnit.hp = 50;

    const compManaBefore = comp.mana;
    const compStrainBefore = comp.magicStrain.index;

    // Select companion profile -> slots are inspectable/editable but disabled for field execution
    assert.equal(engine.selectActionBarHero('hero_companion_1'), true);
    const compHud = engine.core.buildHudSummary(['u_hero'], 'u_hero');
    assert.equal(compHud.actionBar.activeHeroId, 'hero_companion_1');
    assert.equal(compHud.actionBar.slots[0].status, 'companion_not_on_field');
    assert.equal(compHud.actionBar.slots[0].canActivate, false);
    assert.equal(compHud.actionBar.slots[1].status, 'companion_not_on_field');
    assert.equal(compHud.actionBar.slots[1].canActivate, false);

    // Attempt spell_life_mend, activateActionBarSlot, triggerHeroCleave, triggerHeroRally
    engine.particles = [];
    engine.projectiles = [];
    assert.equal(engine.castHeroSpell('spell_life_mend'), false);
    assert.equal(engine.activateActionBarSlot(1), false);
    engine.triggerHeroCleave();
    engine.triggerHeroRally();

    // Verify ZERO cast, ZERO healing, ZERO particles/projectiles, ZERO resource changes
    assert.equal(heroUnit.hp, 50);
    assert.equal(avatar.hp, 50);
    assert.equal(avatar.mana, 0);
    assert.equal(avatar.magicStrain.index, 90);
    assert.equal(comp.mana, compManaBefore);
    assert.equal(comp.magicStrain.index, compStrainBefore);
    assert.equal(engine.particles.length, 0);
    assert.equal(engine.projectiles.length, 0);

    // Verify companion does NOT regenerate mana or decay MagicStrain through active battlefield tick
    comp.mana = 5;
    comp.magicStrain.index = 25;
    engine.core.tickCoreSimulation(4.0, heroUnit);
    assert.equal(comp.mana, 5);
    assert.equal(comp.magicStrain.index, 25);
    assert.ok(avatar.mana > 0, 'Avatar mana still regenerates normally');
    assert.ok(avatar.magicStrain.index < 90, 'Avatar MagicStrain still decays normally');

    // Companion selection during Avatar death/respawn state stays disabled
    const deadCompHud = engine.core.buildHudSummary(['u_hero'], 'u_hero', { heroDead: true });
    assert.equal(deadCompHud.actionBar.slots[0].status, 'companion_not_on_field');
    assert.equal(deadCompHud.actionBar.slots[0].canActivate, false);

    // Dismissing active companion falls back to Avatar cleanly
    assert.equal(dismissPartyHero(engine.core.sandbox.campaign, 'hero_companion_1').ok, true);
    ensureCampaignActionBarSynced(engine.core.actionBar, engine.core.sandbox.campaign);
    assert.equal(engine.core.actionBar.activeHeroId, avatarId);
  });
});

test('DEF-11.5-09C (FA-09R-05): InventoryModal equipment & scroll transcription always target Avatar even when Companion bar is selected', () => {
  withMockLocalStorage(() => {
    const engine = new GameEngine();
    engine.initNewWorld(true);
    const avatar = engine.core.getAvatar();

    assert.equal(
      summonCompanionHeroToParty({
        campaign: engine.core.sandbox.campaign,
        heroId: 'hero_companion_1',
        nameRu: 'Спутник #1',
      }).ok,
      true
    );
    const comp = engine.core.sandbox.campaign.heroes.hero_companion_1;
    engine.core.syncActionBar();
    engine.selectActionBarHero('hero_companion_1');

    // Equip Amulet of Influence (+15 CHA) -> must equip on AVATAR, NOT Companion!
    const amuletInst = Object.values(engine.core.sandbox.campaign.itemsByInstanceId).find(
      (i) => i.location.kind === 'party_inventory' && i.definitionId === 'item_amulet_cha'
    );
    assert.ok(amuletInst);
    assert.equal(engine.equipCoreItem(amuletInst!.instanceId), true);
    assert.equal(avatar.equipment.amulet, amuletInst!.instanceId);
    assert.equal(comp.equipment.amulet, null);

    // HUD coreEquipment view displays Avatar equipment
    const hud = engine.core.buildHudSummary(['u_hero'], 'u_hero');
    const amuletView = hud.coreEquipment.find((s) => s.slot === 'amulet');
    assert.equal(amuletView?.instanceId, amuletInst!.instanceId);

    // Unequip targets Avatar
    assert.equal(engine.unequipCoreSlot('amulet'), true);
    assert.equal(avatar.equipment.amulet, null);

    // Transcribe Frost Nova scroll -> must add formula to AVATAR's Grimoire, NOT Companion's!
    const scrollInst = Object.values(engine.core.sandbox.campaign.itemsByInstanceId).find(
      (i) => i.location.kind === 'party_inventory' && i.definitionId === 'item_scroll_frost_nova'
    );
    assert.ok(scrollInst);
    assert.equal(engine.transcribeCoreScroll(scrollInst!.instanceId), true);
    assert.ok(avatar.spells.spell_elem_frost_nova);
    assert.equal(comp.spells.spell_elem_frost_nova, undefined);
  });
});

test('DEF-11.5-09C (D3-A / FA-09R-06): Spatial Blink pre-validates destination & clears paths; Mind Fear / Light Ward refused without resource cost', () => {
  withMockLocalStorage(() => {
    const engine = new GameEngine();
    engine.initNewWorld(true);
    const avatar = engine.core.getAvatar();
    const hero = engine.getHero()!;

    // Teach Mind Fear, Light Ward, and Spatial Blink to Avatar for testing
    avatar.spells.spell_mind_fear = { spellId: 'spell_mind_fear', acquisitionState: 'Learned', rank: 1 };
    avatar.spells.spell_light_ward = { spellId: 'spell_light_ward', acquisitionState: 'Learned', rank: 1 };
    avatar.spells.spell_spatial_blink = {
      spellId: 'spell_spatial_blink',
      acquisitionState: 'Learned',
      rank: 1,
    };
    avatar.mana = 50;
    avatar.magicStrain.index = 0;

    // 1. Mind Fear & Light Ward refused BEFORE any mana/MagicStrain cost or particle spawn
    engine.particles = [];
    assert.equal(engine.castHeroSpell('spell_mind_fear'), false);
    assert.equal(engine.bannerMessage, TACTICAL_UNAVAILABLE_MESSAGE_RU);
    assert.equal(avatar.mana, 50);
    assert.equal(avatar.magicStrain.index, 0);
    assert.equal(engine.particles.length, 0);

    assert.equal(engine.castHeroSpell('spell_light_ward'), false);
    assert.equal(engine.bannerMessage, TACTICAL_UNAVAILABLE_MESSAGE_RU);
    assert.equal(avatar.mana, 50);
    assert.equal(avatar.magicStrain.index, 0);
    assert.equal(engine.particles.length, 0);

    // 2. Spatial Blink onto unwalkable tile -> refused with zero mana/strain spent
    hero.x = 12;
    hero.y = 30;
    hero.facing = 1;
    const destTileX = Math.floor(hero.x + 2.5);
    const destTileY = Math.floor(hero.y);
    const prevWalkable = engine.tiles[destTileY][destTileX].walkable;
    engine.tiles[destTileY][destTileX].walkable = false;
    assert.equal(engine.castHeroSpell('spell_spatial_blink'), false);
    assert.equal(hero.x, 12);
    assert.equal(avatar.mana, 50);
    assert.equal(avatar.magicStrain.index, 0);
    engine.tiles[destTileY][destTileX].walkable = prevWalkable;

    // 3. Spatial Blink out-of-bounds -> refused with zero mana/strain spent
    hero.x = 1.6;
    hero.facing = -1;
    assert.equal(engine.castHeroSpell('spell_spatial_blink'), false);
    assert.equal(hero.x, 1.6);
    assert.equal(avatar.mana, 50);
    assert.equal(avatar.magicStrain.index, 0);

    // 4. Spatial Blink onto occupied tile -> refused with zero mana/strain spent
    hero.x = 12;
    hero.y = 30;
    hero.facing = 1;
    const blocker = createUnit('u_test_blocker', 'human', 'swordsman', 14.5, 30);
    engine.units.push(blocker);
    assert.equal(engine.castHeroSpell('spell_spatial_blink'), false);
    assert.equal(hero.x, 12);
    assert.equal(avatar.mana, 50);
    assert.equal(avatar.magicStrain.index, 0);
    engine.units = engine.units.filter((u) => u.id !== 'u_test_blocker');

    // 5. Spatial Blink onto valid walkable tile while stale movement path exists -> teleports & clears path
    const enginePaths = (
      engine as unknown as { unitPaths: Map<string, Array<{ x: number; y: number }>> }
    ).unitPaths;
    engine.tiles[30][14].walkable = true;
    enginePaths.set(hero.id, [
      { x: 20, y: 20 },
      { x: 22, y: 22 },
    ]);
    hero.order = 'move';
    hero.targetX = 22;
    hero.targetY = 22;

    assert.equal(engine.castHeroSpell('spell_spatial_blink'), true);
    assert.equal(hero.x, 14.5);
    assert.equal(hero.y, 30);
    assert.equal(enginePaths.has(hero.id), false);
    assert.equal(hero.order, 'idle');
    assert.equal(hero.targetX, undefined);
    assert.ok(avatar.mana < 50);
    assert.ok(avatar.magicStrain.index > 0);
  });
});

test('DEF-11.5-09C (FA-09R-03/04/08): Manual Save vs New Game isolation, FNV-1a checksum integrity, and portal transition persistence', () => {
  withMockLocalStorage((store) => {
    const engine = new GameEngine();
    engine.initNewWorld(true);
    const avatarId = engine.core.sandbox.campaign.avatarId;

    // 1. Customize Slot 0 -> Spark in Manual Save
    assert.equal(
      engine.assignActionBarSlot(0, 0, { kind: 'spell', spellId: 'spell_elem_spark' }),
      true
    );
    assert.equal(engine.saveGame('manual'), true);

    // 2. Start New Game and change Slot 0 to Fire Bolt
    engine.initNewWorld(true);
    assert.equal(
      engine.assignActionBarSlot(0, 0, { kind: 'spell', spellId: 'spell_elem_fire_bolt' }),
      true
    );

    // 3. Load original Manual Save -> MUST restore Spark (New Game cannot overwrite Manual Save!)
    assert.equal(engine.loadGame('manual'), true);
    assert.deepEqual(engine.core.actionBar.byHeroId[avatarId].pages[0][0], {
      kind: 'spell',
      spellId: 'spell_elem_spark',
    });

    // 4. Tamper outer wrapper actionBarState -> MUST NOT bypass FNV-1a inner snapshot!
    const rawWrapper = JSON.parse(store.get('ashen_crown_save_v1')!);
    rawWrapper.actionBarState = {
      schemaVersion: 1,
      activeHeroId: avatarId,
      byHeroId: {
        [avatarId]: {
          heroId: avatarId,
          activePage: 0,
          pages: [[{ kind: 'skill', skillId: 'rally' }, null, null, null, null, null]],
        },
      },
    };
    store.set('ashen_crown_save_v1', JSON.stringify(rawWrapper));
    const engineOuterTamper = new GameEngine();
    assert.equal(engineOuterTamper.loadGame('manual'), true);
    assert.deepEqual(engineOuterTamper.core.actionBar.byHeroId[avatarId].pages[0][0], {
      kind: 'spell',
      spellId: 'spell_elem_spark',
    });

    // 5. Tamper inner SaveSnapshot.extraMetadata.actionBarState without checksum update -> REJECTED!
    const rawTamperInner = JSON.parse(store.get('ashen_crown_save_v1')!);
    const innerSnap = JSON.parse(rawTamperInner.coreSnapshotJson);
    innerSnap.extraMetadata.actionBarState.byHeroId[avatarId].pages[0][0] = {
      kind: 'skill',
      skillId: 'rally',
    };
    rawTamperInner.coreSnapshotJson = JSON.stringify(innerSnap);
    store.set('ashen_crown_save_v1', JSON.stringify(rawTamperInner));
    const engineInnerTamper = new GameEngine();
    assert.equal(engineInnerTamper.loadGame('manual'), false);
    assert.equal(engineInnerTamper.lastLoadFailure, 'invalid_snapshot');

    // 6. Legacy save without actionBarState -> loads cleanly with canonical defaults
    const legacyWrapper = JSON.parse(store.get('ashen_crown_save_v1')!);
    delete legacyWrapper.actionBarState;
    const baseLegacySnap = createSaveSnapshot(
      engine.core.sandbox.campaign,
      engine.core.sandbox.mission,
      engine.core.sandbox.activeMap,
      engine.core.sandbox.eventJournal
    );
    legacyWrapper.coreSnapshotJson = JSON.stringify(baseLegacySnap);
    store.set('ashen_crown_save_v1', JSON.stringify(legacyWrapper));
    const engineLegacy = new GameEngine();
    assert.equal(engineLegacy.loadGame('manual'), true);
    assert.deepEqual(engineLegacy.core.actionBar.byHeroId[avatarId].pages[0][0], {
      kind: 'skill',
      skillId: 'cleave',
    });

    // 7. V14VerticalSliceModal-style FNV-1a snapshot round-trip with extraMetadata.actionBarState
    const snap = createSaveSnapshot(
      engine.core.sandbox.campaign,
      engine.core.sandbox.mission,
      engine.core.sandbox.activeMap,
      engine.core.sandbox.eventJournal
    );
    snap.extraMetadata = {
      actionBarState: JSON.parse(JSON.stringify(engine.core.actionBar)),
    };
    const { checksum: _old, ...rest } = snap;
    snap.checksum = computeSnapshotChecksum(rest);
    const validated = validateAndLoadSnapshot(JSON.stringify(snap));
    assert.equal(validated.ok, true);
    if (validated.ok) {
      const restoredBar = sanitizePersistedActionBarState(
        validated.snapshot.extraMetadata?.actionBarState,
        validated.snapshot.campaign
      );
      assert.deepEqual(restoredBar.byHeroId[avatarId].pages[0][0], {
        kind: 'spell',
        spellId: 'spell_elem_spark',
      });
    }

    // 8. Portal transition preserves actionBar & resets MagicStrain to 0
    engine.core.getAvatar().magicStrain.index = 75;
    const portalRes = executePortalMapTransition(
      engine.core.sandbox.campaign,
      engine.core.sandbox.mission,
      engine.core.sandbox.activeMap,
      'sector_b',
      'evt_portal_actionbar_09c'
    );
    assert.equal(portalRes.ok, true);
    assert.equal(engine.core.getAvatar().magicStrain.index, 0);
    engine.core.syncActionBar();
    assert.deepEqual(engine.core.actionBar.byHeroId[avatarId].pages[0][0], {
      kind: 'spell',
      spellId: 'spell_elem_spark',
    });
  });
});

test('DEF-11.5-09C (FA-09R-07): Sanitizer prunes invalid hero IDs, deduplicates across pages, strips locked/cross-hero/unknown spells, and rejects unsupported schemaVersion', () => {
  const bridge = new CoreGameBridge();
  const campaign = bridge.sandbox.campaign;
  const avatarId = campaign.avatarId;

  summonCompanionHeroToParty({
    campaign,
    heroId: 'hero_companion_1',
    nameRu: 'Спутник #1',
  });

  // 1. Unsupported schemaVersion (0 and 99) -> safely reset to valid defaults
  const v0 = sanitizePersistedActionBarState({ schemaVersion: 0, byHeroId: {} }, campaign);
  assert.equal(v0.schemaVersion, 1);
  assert.deepEqual(v0.byHeroId[avatarId].pages[0][0], { kind: 'skill', skillId: 'cleave' });

  const v99 = sanitizePersistedActionBarState({ schemaVersion: 99, byHeroId: {} }, campaign);
  assert.equal(v99.schemaVersion, 1);

  // 2. Valid schemaVersion=1 with invalid heroId, duplicate spells within page & across pages,
  //    unknown spell, locked spell, and Avatar-owned spell injected into Companion bar
  const sanitized = sanitizePersistedActionBarState(
    {
      schemaVersion: 1,
      activeHeroId: 'ghost_hero_99',
      byHeroId: {
        ghost_hero_99: {
          heroId: 'ghost_hero_99',
          activePage: 0,
          pages: [[{ kind: 'skill', skillId: 'cleave' }]],
        },
        [avatarId]: {
          heroId: avatarId,
          activePage: 5,
          pages: [
            [
              { kind: 'spell', spellId: 'spell_nonexistent_removed' },
              { kind: 'spell', spellId: 'spell_mind_fear' }, // Locked/Unknown
              { kind: 'spell', spellId: 'spell_elem_fire_bolt' },
              { kind: 'spell', spellId: 'spell_elem_fire_bolt' }, // Duplicate same page
              null,
              null,
            ],
            [
              { kind: 'spell', spellId: 'spell_elem_fire_bolt' }, // Duplicate across pages
              { kind: 'spell', spellId: 'spell_life_mend' },
              null,
              null,
              null,
              null,
            ],
          ],
        },
        hero_companion_1: {
          heroId: 'hero_companion_1',
          activePage: 0,
          pages: [
            [
              { kind: 'spell', spellId: 'spell_dark_raise_skeleton' }, // Owned by Avatar, NOT Companion
              { kind: 'skill', skillId: 'rally' }, // Not available to Companion
              { kind: 'spell', spellId: 'spell_life_mend' }, // Valid Companion spell
              null,
              null,
              null,
            ],
          ],
        },
      },
    },
    campaign
  );

  // Invalid hero pruned & activeHeroId reset to Avatar
  assert.equal(sanitized.byHeroId.ghost_hero_99, undefined);
  assert.equal(sanitized.activeHeroId, avatarId);

  // Avatar: unknown & locked stripped; Fire Bolt kept once (slot 2), duplicates on slot 3 and page 1 slot 0 stripped; Mend kept
  assert.equal(sanitized.byHeroId[avatarId].pages[0][0], null);
  assert.equal(sanitized.byHeroId[avatarId].pages[0][1], null);
  assert.deepEqual(sanitized.byHeroId[avatarId].pages[0][2], {
    kind: 'spell',
    spellId: 'spell_elem_fire_bolt',
  });
  assert.equal(sanitized.byHeroId[avatarId].pages[0][3], null);
  assert.equal(sanitized.byHeroId[avatarId].pages[1][0], null);
  assert.deepEqual(sanitized.byHeroId[avatarId].pages[1][1], {
    kind: 'spell',
    spellId: 'spell_life_mend',
  });

  // Companion: cross-hero spell & unavailable skill stripped; valid Companion spell preserved
  assert.equal(sanitized.byHeroId.hero_companion_1.pages[0][0], null);
  assert.equal(sanitized.byHeroId.hero_companion_1.pages[0][1], null);
  assert.deepEqual(sanitized.byHeroId.hero_companion_1.pages[0][2], {
    kind: 'spell',
    spellId: 'spell_life_mend',
  });

  // Non-object outer actionBarState rejected by saveValidation
  const badWrapper = validateStoredSavePayload(
    JSON.stringify({
      saveFormatVersion: 3,
      resources: { gold: 100, wood: 100, stone: 50 },
      stats: {
        elapsedSec: 1,
        exploredCount: 1,
        gatheredWood: 0,
        gatheredGold: 0,
        gatheredStone: 0,
        barracksBuilt: false,
        swordsmenRecruited: 0,
        orcCampDiscovered: false,
        commanderDefeated: false,
        orcsSlain: 0,
        buildingsConstructed: 0,
      },
      equipment: { weapon: null, armor: null, relic: null },
      inventory: [],
      units: [
        {
          id: 'u_hero',
          faction: 'human',
          type: 'hero',
          name: 'Аватар',
          x: 10,
          y: 10,
          vx: 0,
          vy: 0,
          facing: 1,
          hp: 100,
          maxHp: 100,
          baseAtk: 20,
          baseArmor: 3,
          range: 1.5,
          speed: 3.5,
          atkCooldown: 1,
          atkTimer: 0,
          isRanged: false,
          order: 'idle',
          animTime: 0,
          attackAnimTimer: 0,
          hitFlashTimer: 0,
        },
      ],
      buildings: [],
      actionBarState: 'corrupted_string',
      tileUpdates: [],
    }),
    () => ({ ok: true, code: 'ok' })
  );
  assert.equal(badWrapper.ok, false);
});

test('DEF-11.5-09C: Avatar visual states (cooldown, insufficient mana, tactical unavailable, hero dead)', () => {
  const bridge = new CoreGameBridge();
  const campaign = bridge.sandbox.campaign;
  const avatar = bridge.getAvatar();

  // Check insufficient mana on Page 1 Slot 2 (Spark)
  setHeroActionBarPage(bridge.actionBar, campaign, avatar.heroId, 1);
  assert.equal(
    bridge.assignActionBarSlot(1, 2, { kind: 'spell', spellId: 'spell_elem_spark' }).ok,
    true
  );
  avatar.mana = 2;
  let slots = resolveHeroActionBarSlots(bridge.actionBar, campaign, avatar.heroId, {
    cleaveCooldown: 0,
    rallyCooldown: 0,
    heroDead: false,
  });
  assert.equal(slots[2].status, 'insufficient_mana');
  assert.equal(slots[2].canActivate, false);

  // Check tactical_effect_unavailable on Mind Fear
  avatar.spells.spell_mind_fear = { spellId: 'spell_mind_fear', acquisitionState: 'Learned', rank: 1 };
  avatar.mana = 50;
  assert.equal(
    bridge.assignActionBarSlot(1, 3, { kind: 'spell', spellId: 'spell_mind_fear' }).ok,
    true
  );
  slots = resolveHeroActionBarSlots(bridge.actionBar, campaign, avatar.heroId, {
    cleaveCooldown: 0,
    rallyCooldown: 0,
    heroDead: false,
  });
  assert.equal(slots[3].status, 'tactical_effect_unavailable');
  assert.equal(slots[3].canActivate, false);

  // Check Page 0 cooldown & hero_dead
  setHeroActionBarPage(bridge.actionBar, campaign, avatar.heroId, 0);
  slots = resolveHeroActionBarSlots(bridge.actionBar, campaign, avatar.heroId, {
    cleaveCooldown: 5.2,
    rallyCooldown: 0,
    heroDead: false,
  });
  assert.equal(slots[0].status, 'cooldown');
  assert.equal(slots[0].cooldownRemainingSec, 6);

  slots = resolveHeroActionBarSlots(bridge.actionBar, campaign, avatar.heroId, {
    cleaveCooldown: 0,
    rallyCooldown: 0,
    heroDead: true,
  });
  assert.equal(slots[0].status, 'hero_dead');
  assert.equal(slots[0].canActivate, false);
});

test('09C-R1 (R6): Spatial Blink clears interact target, waypoints, and patrolLoop and does not auto-open chest after teleport', () => {
  withMockLocalStorage(() => {
    const engine = new GameEngine();
    engine.initNewWorld(true);
    const avatar = engine.core.getAvatar();
    const hero = engine.getHero()!;

    avatar.spells.spell_spatial_blink = {
      spellId: 'spell_spatial_blink',
      acquisitionState: 'Learned',
      rank: 1,
    };
    avatar.mana = 50;
    avatar.magicStrain.index = 0;

    // Position hero walking toward an unlooted chest with queued waypoints & patrolLoop
    hero.x = 12;
    hero.y = 30;
    hero.facing = 1;
    engine.tiles[30][14].walkable = true;
    const chestTile = engine.tiles.flat().find((t) => t.prop === 'chest' && !t.chestLooted);
    assert.ok(chestTile, 'Expected an unlooted chest tile on the map');

    const enginePaths = (
      engine as unknown as { unitPaths: Map<string, Array<{ x: number; y: number }>> }
    ).unitPaths;
    enginePaths.set(hero.id, [{ x: chestTile!.gx, y: chestTile!.gy }]);
    hero.order = 'interact';
    hero.interactGx = chestTile!.gx;
    hero.interactGy = chestTile!.gy;
    hero.interactKind = 'chest';
    hero.waypoints = [
      { x: 18, y: 28 },
      { x: 20, y: 26 },
    ];
    hero.patrolLoop = true;

    assert.equal(engine.castHeroSpell('spell_spatial_blink'), true);
    assert.equal(hero.x, 14.5);
    assert.equal(hero.y, 30);
    assert.equal(hero.order, 'idle');
    assert.equal(hero.waypoints, undefined);
    assert.equal(hero.patrolLoop, false);
    assert.equal(hero.interactGx, undefined);
    assert.equal(hero.interactGy, undefined);
    assert.equal(hero.interactKind, undefined);
    assert.equal(enginePaths.has(hero.id), false);

    // Subsequent simulation tick must keep hero idle and NOT open the chest
    engine.update(0.2, 800, 600);
    assert.equal(hero.order, 'idle');
    assert.equal(engine.core.activeLootWindow, null);
  });
});

test('09C-R1 (R4): Restoring snapshot without extraMetadata.actionBarState (undefined) resets to clean default action bar', () => {
  const bridge = new CoreGameBridge();
  const campaign = bridge.sandbox.campaign;
  const avatarId = campaign.avatarId;

  // Customize Avatar slot 0 away from default cleave
  assert.equal(
    bridge.assignActionBarSlot(0, 0, { kind: 'spell', spellId: 'spell_elem_spark' }).ok,
    true
  );
  assert.deepEqual(bridge.actionBar.byHeroId[avatarId].pages[0][0], {
    kind: 'spell',
    spellId: 'spell_elem_spark',
  });

  // Simulate V14VerticalSliceModal.handleLoadSnapshot calling onRestoreActionBarState(undefined)
  bridge.actionBar = sanitizePersistedActionBarState(undefined, campaign);
  assert.equal(bridge.actionBar.schemaVersion, 1);
  assert.equal(bridge.actionBar.activeHeroId, avatarId);
  assert.deepEqual(bridge.actionBar.byHeroId[avatarId].pages[0][0], {
    kind: 'skill',
    skillId: 'cleave',
  });
});

