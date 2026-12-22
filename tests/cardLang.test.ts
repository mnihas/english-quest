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
import { SUPPORTED_LANGS } from '../src/systems/i18n';
import { resetSettings, setCardLang, setUiLang } from '../src/systems/settings';
import { text } from '../src/systems/texts';
import type { DeckCard, DeckData, EnemiesData, TextsData } from '../src/systems/types';

const deckData = rawDeck as unknown as DeckData;
const enemiesData = rawEnemies as unknown as EnemiesData;
const textsData = rawTexts as unknown as TextsData;
const enemies = parseEnemies(enemiesData);
const CARDS = deckData.cards;
const FACTIONS = ['kowale', 'kupcy', 'straznicy'] as const;
const EFFECT_TYPES = ['damage', 'heart', 'shield', 'draw'] as const;

describe('angielskie teksty kart i wrogów (W-83, W-92)', () => {
  beforeEach(() => {
    resetSettings(null);
  });

  it('każda karta ma nazwę i podpowiedź w każdym języku', () => {
    const problems: string[] = [];
    for (const card of CARDS) {
      for (const lang of SUPPORTED_LANGS) {
        if (typeof card.name[lang] !== 'string' || card.name[lang]!.trim() === '') {
          problems.push(`${card.id}: brak name.${lang}`);
        }
        const hintKey = `card.hint.${card.id}`;
        const hint = textsData.texts[hintKey]?.[lang];
        if (typeof hint !== 'string' || hint.trim() === '') {
          problems.push(`${card.id}: brak ${hintKey}.${lang}`);
        }
      }
    }
    expect(problems).toEqual([]);
  });

  it('każdy wróg ma nazwę w każdym języku', () => {
    const problems: string[] = [];
    for (const enemy of enemies) {
      for (const lang of SUPPORTED_LANGS) {
        if (typeof enemy.name[lang] !== 'string' || enemy.name[lang]!.trim() === '') {
          problems.push(`${enemy.id}: brak name.${lang}`);
        }
      }
    }
    expect(problems).toEqual([]);
  });

  it('każda frakcja, efekt i opis sojuszu mają wersję w każdym języku', () => {
    const keys: string[] = [
      'battle.allyCard',
      'battle.allyNote',
      'battle.popupAlly',
      'battle.popupDamage',
      'battle.popupShield',
      'battle.popupHeart',
      'battle.popupDraw',
      'battle.popupShieldFew',
      'battle.popupHeartFew',
      'battle.popupDrawFew',
      'battle.popupShieldMany',
      'battle.popupHeartMany',
      'battle.popupDrawMany',
    ];
    for (const faction of FACTIONS) {
      keys.push(`faction.${faction}`, `faction.${faction}.full`, `faction.${faction}.inst`);
    }
    for (const type of EFFECT_TYPES) {
      keys.push(
        `effect.${type}`,
        `effect.short.${type}`,
        `effect.short.${type}Few`,
        `effect.short.${type}Many`,
      );
    }

    const problems: string[] = [];
    for (const key of keys) {
      for (const lang of SUPPORTED_LANGS) {
        const value = textsData.texts[key]?.[lang];
        if (typeof value !== 'string' || value.trim() === '') {
          problems.push(`brak ${key}.${lang}`);
        }
      }
    }
    expect(problems).toEqual([]);
  });

  it('najdłuższe angielskie teksty mieszczą się w miejscach polskich tekstów', () => {
    const maxPlName = Math.max(...CARDS.map((card) => card.name.pl!.length));
    const maxPlHint = Math.max(
      ...CARDS.map((card) => textsData.texts[`card.hint.${card.id}`]!.pl!.length),
    );
    const maxPlFaction = Math.max(
      ...FACTIONS.map((faction) => textsData.texts[`faction.${faction}`]!.pl!.length),
    );

    for (const card of CARDS) {
      expect(card.name.en!.length, `${card.id} name.en`).toBeLessThanOrEqual(maxPlName);
      expect(
        textsData.texts[`card.hint.${card.id}`]!.en!.length,
        `${card.id} hint.en`,
      ).toBeLessThanOrEqual(maxPlHint);
    }
    for (const faction of FACTIONS) {
      expect(
        textsData.texts[`faction.${faction}`]!.en!.length,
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

describe('wybór języka kart (W-83, W-93)', () => {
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
      name: { pl: 'Polska nazwa' },
      faction: 'kowale',
      art: null,
      damage: 0,
      effect: null,
      ally: null,
    };
    expect(cardName(noName)).toBe('Polska nazwa');

    const enemy = { ...enemies[0]!, name: { pl: 'Śluz' } };
    expect(enemyName(enemy)).toBe('Śluz');

    // Nieznany klucz nie wywala gry — zwraca sam klucz jak text().
    expect(cardText('nie.ma.takiego.klucza')).toBe('nie.ma.takiego.klucza');
  });

  it('język interfejsu i język kart działają niezależnie (W-93)', () => {
    setUiLang('en');
    setCardLang('pl');
    expect(text('battle.won')).toBe('You win!');
    expect(cardText('faction.kowale')).toBe('Kowale');
    expect(cardName(byId('cios'))).toBe('Uderzenie');
  });
});
