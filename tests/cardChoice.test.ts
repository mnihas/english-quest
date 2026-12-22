import { describe, expect, it } from 'vitest';
import {
  cardEffectTotals,
  createBattle,
} from '../src/systems/battle';
import type { BattleState } from '../src/systems/battle';
import {
  cardChoicePreview,
  cardDealsDamage,
} from '../src/systems/cardChoice';
import type { DeckCard, Enemy } from '../src/systems/types';

function enemy(hp: number): Enemy {
  return {
    id: 'dummy',
    name: { pl: 'Manekin', en: 'Dummy' },
    sprite: 'kenney-tiny-dungeon/Tiles/tile_0100.png',
    hp,
    voiceId: 'multi_male_test_v3_uranus_bigtts',
    voicePitch: 1,
    voiceRate: 1,
    cries: { pl: ['Ugh!'], en: ['[happy] Ugh!'] },
    voice: 'male',
    hitLines: { pl: ['[sad] Auć!'], en: ['[sad] Ouch!'] },
    tauntLines: {
      pl: Array.from({ length: 8 }, (_, i) => `[confident] Ha! ${String(i + 1)}`),
      en: Array.from({ length: 8 }, (_, i) => `[confident] Ha! ${String(i + 1)}`),
    },
    actions: [{ type: 'attack', value: 1 }],
  };
}

function card(overrides: Partial<DeckCard> = {}): DeckCard {
  return {
    id: 'test',
    name: { pl: 'Test', en: 'Test' },
    faction: 'kowale',
    art: null,
    damage: 2,
    effect: null,
    ally: null,
    ...overrides,
  };
}

function battle(hp = 10, enemyShield = 0): BattleState {
  return { ...createBattle({ enemies: [enemy(hp)] }), enemyShield };
}

describe('podgląd działania karty (W-85)', () => {
  it('pokazuje działanie po mnożniku siły', () => {
    const preview = cardChoicePreview(battle(), card({ damage: 2 }), 2, false);
    expect(preview.effect).toBe('4 obrażenia');
    expect(preview.damage).toBe(4);
  });

  it('odmienia efekty po polsku: 1, 2 i 5', () => {
    expect(cardChoicePreview(battle(), card({ damage: 1 }), 1, false).effect).toBe('1 obrażenie');
    expect(
      cardChoicePreview(
        battle(),
        card({ damage: 0, effect: { type: 'shield', value: 1 } }),
        2,
        false,
      ).effect,
    ).toBe('2 tarcze');
    expect(
      cardChoicePreview(
        battle(),
        card({ damage: 0, effect: { type: 'heart', value: 2 } }),
        3,
        false,
      ).effect,
    ).toBe('6 serc');
  });

  it('łączy kilka efektów i dolicza sojusz oraz KRYTYKA', () => {
    const withAlly = { ...battle(), playedFactions: ['kowale' as const] };
    const preview = cardChoicePreview(
      withAlly,
      card({ damage: 1, effect: { type: 'shield', value: 1 }, ally: { type: 'damage', value: 1 } }),
      2,
      true,
    );
    // (1 + 1) × 2 + 1 = 5 obrażeń, 1 × 2 = 2 tarcze
    expect(preview.effect).toBe('5 obrażeń, 2 tarcze');
  });

  it('pokazuje „pokona wroga!” tylko gdy cios pokona życie razem z tarczą', () => {
    expect(cardChoicePreview(battle(4, 2), card({ damage: 3 }), 2, false).lethal).toBe(true);
    expect(cardChoicePreview(battle(4, 2), card({ damage: 3 }), 1, false).lethal).toBe(false);
    expect(cardChoicePreview(battle(5, 2), card({ damage: 3 }), 2, false).lethal).toBe(false);
  });

  it('rozpoznaje kartę bez obrażeń (przycisk „Zagraj”)', () => {
    expect(cardDealsDamage(card({ damage: 0, effect: { type: 'shield', value: 2 } }))).toBe(false);
    expect(cardDealsDamage(card({ damage: 1 }))).toBe(true);
    expect(cardDealsDamage(card({ damage: 0, effect: { type: 'damage', value: 1 } }))).toBe(true);
  });

  it('zgadza się z liczonymi efektami gry', () => {
    const state = battle();
    const played = card({ damage: 2, effect: { type: 'draw', value: 1 } });
    const totals = cardEffectTotals(state, played, 3, false);
    expect(totals.damage).toBe(6);
    expect(totals.draw).toBe(3);
    expect(cardChoicePreview(state, played, 3, false).effect).toBe('6 obrażeń, 3 karty');
  });
});
