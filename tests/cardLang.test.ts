import { beforeEach, describe, expect, it } from 'vitest';
import rawDeck from '../src/data/deck.json';
import rawEnemies from '../src/data/enemies.json';
import rawTexts from '../src/data/texts.json';
import {
  cardHint,
  cardName,
  cardText,
  effectLabel,
  enemyName,
  factionInstanceName,
  factionName,
  popupLabel,
} from '../src/systems/cardText';
import { parseEnemies } from '../src/systems/enemies';
import { resetSettings, setCardLang } from '../src/systems/settings';
import { hasText } from '../src/systems/texts';
import type { DeckCard, DeckData, EnemiesData, TextsData } from '../src/systems/types';

const deckData = rawDeck as unknown as DeckData;
const enemiesData = rawEnemies as unknown as EnemiesData;
const textsData = rawTexts as unknown as TextsData;
const enemies = parseEnemies(enemiesData);
const CARDS = deckData.cards;
const FACTIONS = ['kowale', 'kupcy', 'straznicy'] as const;
const EFFECT_TYPES = ['damage', 'heart', 'shield', 'draw'] as const;

describe('angielskie teksty kart i wrogów (W-83)', () => {
  beforeEach(() => {
    resetSettings(null);
  });

  it('każda karta ma angielską nazwę i podpowiedź', () => {
    const problems: string[] = [];
    for (const card of CARDS) {
      if (typeof card.nameEn !== 'string' || card.nameEn.trim() === '') {
        problems.push(`${card.id}: brak nameEn`);
      }
      const hintKey = `card.hint.${card.id}.en`;
      if (!hasText(hintKey) || textsData.texts[hintKey]!.trim() === '') {
        problems.push(`${card.id}: brak ${hintKey}`);
      }
    }
    expect(problems).toEqual([]);
  });

  it('każdy wróg ma angielską nazwę', () => {
    const problems: string[] = [];
    for (const enemy of enemies) {
      if (typeof enemy.nameEn !== 'string' || enemy.nameEn.trim() === '') {
        problems.push(`${enemy.id}: brak nameEn`);
      }
    }
    expect(problems).toEqual([]);
  });

  it('każda frakcja, efekt i opis sojuszu mają angielską wersję', () => {
    const keys: string[] = [
      'battle.allyCard.en',
      'battle.allyNote.en',
      'battle.popupAlly.en',
      'battle.popupDamage.en',
      'battle.popupShield.en',
      'battle.popupHeart.en',
      'battle.popupDraw.en',
      'battle.popupShieldMany.en',
      'battle.popupHeartMany.en',
      'battle.popupDrawMany.en',
    ];
    for (const faction of FACTIONS) {
      keys.push(`faction.${faction}.en`, `faction.${faction}.full.en`);
    }
    for (const type of EFFECT_TYPES) {
      keys.push(
        `effect.${type}.en`,
        `effect.short.${type}.en`,
        `effect.short.${type}Many.en`,
      );
    }

    const problems: string[] = [];
    for (const key of keys) {
      const value = textsData.texts[key];
      if (typeof value !== 'string' || value.trim() === '') {
        problems.push(`brak ${key}`);
      }
    }
    expect(problems).toEqual([]);
  });

  it('najdłuższe angielskie teksty mieszczą się w miejscach polskich tekstów', () => {
    const maxPlName = Math.max(...CARDS.map((card) => card.name.length));
    const maxPlHint = Math.max(
      ...CARDS.map((card) => textsData.texts[`card.hint.${card.id}`]!.length),
    );
    const maxPlFaction = Math.max(
      ...FACTIONS.map((faction) => textsData.texts[`faction.${faction}`]!.length),
    );

    for (const card of CARDS) {
      expect(card.nameEn!.length, `${card.id} nameEn`).toBeLessThanOrEqual(maxPlName);
      expect(
        textsData.texts[`card.hint.${card.id}.en`]!.length,
        `${card.id} hint.en`,
      ).toBeLessThanOrEqual(maxPlHint);
    }
    for (const faction of FACTIONS) {
      expect(
        textsData.texts[`faction.${faction}.en`]!.length,
        `${faction}.en`,
      ).toBeLessThanOrEqual(maxPlFaction);
    }

    // Krótka etykieta sojuszu na karcie (170 px szerokości) ma najwyżej ~22 znaki.
    setCardLang('en');
    for (const card of CARDS) {
      if (card.ally === null) continue;
      const label = `${factionName(card.faction)}: ${effectLabel(card.ally.type, card.ally.value)}`;
      expect(label.length, `${card.id}: ${label}`).toBeLessThanOrEqual(22);
    }
  });
});

describe('wybór języka kart (W-83)', () => {
  beforeEach(() => {
    resetSettings(null);
  });

  const byId = (id: string): DeckCard => CARDS.find((card) => card.id === id)!;

  it('domyślnie zostają polskie teksty', () => {
    expect(cardName(byId('cios'))).toBe('Uderzenie');
    expect(enemyName(enemies[0]!)).toBe('Śluz');
    expect(cardHint('cios')).toBe('Zagraj po innym Kowalu, a uderzysz mocniej!');
    expect(factionName('kowale')).toBe('Kowale');
    expect(factionInstanceName('kowale')).toBe('Kowalem');
    expect(effectLabel('shield', 1)).toBe('+1 tarcza');
    expect(effectLabel('shield', 3)).toBe('+3 tarcze');
    expect(popupLabel('heart', 2)).toBe('+2 serca');
  });

  it('przy cardLang = en teksty kart, efektów i wrogów są po angielsku', () => {
    setCardLang('en');
    expect(cardName(byId('cios'))).toBe('Strike');
    expect(cardName(byId('podwojny-cios'))).toBe('Double Strike');
    expect(enemyName(enemies[0]!)).toBe('Slime');
    expect(cardHint('cios')).toBe('Play after another Smith to hit harder!');
    expect(factionName('kowale')).toBe('Smiths');
    expect(factionInstanceName('kowale')).toBe('Smiths');
    expect(effectLabel('shield', 1)).toBe('+1 shield');
    expect(effectLabel('shield', 3)).toBe('+3 shields');
    expect(effectLabel('draw', 1)).toBe('+1 card');
    expect(effectLabel('draw', 2)).toBe('+2 cards');
    expect(popupLabel('damage', 2)).toBe('-2');
    expect(popupLabel('heart', 2)).toBe('+2 hearts');
    expect(
      cardText('battle.allyCard', {
        faction: factionInstanceName('kupcy'),
        effect: effectLabel('draw', 2),
      }),
    ).toBe('with Merchants: +2 cards');
    expect(cardText('battle.allyNote', { n: 1 })).toBe('Ally! +1');
    expect(cardText('battle.popupAlly', { n: 2 })).toBe('Ally! +2');
  });

  it('brak tłumaczenia zwraca polski tekst zamiast błędu', () => {
    setCardLang('en');
    const noName: DeckCard = {
      id: 'test',
      name: 'Polska nazwa',
      faction: 'kowale',
      art: null,
      damage: 0,
      effect: null,
      ally: null,
    };
    expect(cardName(noName)).toBe('Polska nazwa');

    const enemy = { ...enemies[0]!, nameEn: undefined };
    expect(enemyName(enemy)).toBe('Śluz');

    // Klucz spoza grupy kart (albo bez wersji .en) zostaje po polsku.
    expect(cardText('battle.won')).toBe('Wygrana!');
    // Nieznany klucz nie wywala gry — zwraca sam klucz jak text().
    expect(cardText('nie.ma.takiego.klucza')).toBe('nie.ma.takiego.klucza');
  });
});
