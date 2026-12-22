import { describe, expect, it } from 'vitest';
import rawDeck from '../src/data/deck.json';
import rawEnemies from '../src/data/enemies.json';
import rawWords from '../src/data/words.json';
import {
  CARD_WORDS,
  CARDS,
  DECK_DATA,
  EFFECTS,
  ENEMIES,
  STARTING_DECK,
} from '../src/systems/gameData';
import type { DeckData, EnemiesData, WordsData } from '../src/systems/types';

const deckData = rawDeck as unknown as DeckData;
const enemiesData = rawEnemies as unknown as EnemiesData;
const wordsData = rawWords as unknown as WordsData;

describe('gameData (wspólne dane gry)', () => {
  it('wczytuje karty i talię startową z deck.json', () => {
    expect(CARDS).toBe(deckData.cards);
    expect(STARTING_DECK).toBe(deckData.startingDeck);
    expect(DECK_DATA.cards).toBe(deckData.cards);
  });

  it('sprawdza wrogów i efekty przy starcie', () => {
    expect(ENEMIES).toHaveLength(enemiesData.enemies.length);
    expect(EFFECTS.effects.length).toBeGreaterThan(0);
  });

  it('CARD_WORDS to same słowa z bieżącego rozdziału 3', () => {
    expect(CARD_WORDS.length).toBeGreaterThan(0);
    expect(CARD_WORDS.every((word) => word.unit === 3)).toBe(true);
    expect(CARD_WORDS).toHaveLength(wordsData.words.filter((word) => word.unit === 3).length);
  });
});
