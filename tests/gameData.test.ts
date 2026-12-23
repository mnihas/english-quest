import { describe, expect, it } from 'vitest';
import rawDeck from '../src/data/deck.json';
import rawEnemies from '../src/data/enemies.json';
import rawGames from '../src/data/games.json';
import rawMine from '../src/data/mine.json';
import rawSentences from '../src/data/sentences.json';
import rawWords from '../src/data/words.json';
import {
  CARD_WORDS,
  CARDS,
  DECK_DATA,
  EFFECTS,
  ENEMIES,
  GAMES,
  MINE_DATA,
  MINE_SENTENCES,
  MINE_WORDS,
  STARTING_DECK,
} from '../src/systems/gameData';
import type {
  DeckData,
  EnemiesData,
  MineData,
  SentencesData,
  WordsData,
} from '../src/systems/types';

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

  it('wczytuje dane kopalni i jej słówka oraz zdania z rozdziału 3', () => {
    const mineData = rawMine as unknown as MineData;
    const sentencesData = rawSentences as unknown as SentencesData;
    expect(MINE_DATA).toEqual(mineData);
    expect(MINE_DATA.unit).toBe(3);
    expect(MINE_WORDS).toHaveLength(wordsData.words.filter((word) => word.unit === MINE_DATA.unit).length);
    expect(MINE_WORDS.every((word) => word.unit === MINE_DATA.unit)).toBe(true);
    expect(MINE_SENTENCES).toHaveLength(
      sentencesData.sentences.filter((sentence) => sentence.unit === MINE_DATA.unit).length,
    );
    expect(MINE_SENTENCES.every((sentence) => sentence.unit === MINE_DATA.unit)).toBe(true);
  });

  it('wczytuje listę gier z games.json (W-97)', () => {
    const gamesData = rawGames as unknown as { version: number; games: unknown[] };
    expect(GAMES).toHaveLength(gamesData.games.length);
    expect(GAMES.map((game) => game.id)).toEqual(['arena', 'mine']);
    for (const game of GAMES) {
      expect(game.titleKey.length).toBeGreaterThan(0);
      expect(game.detailKey.length).toBeGreaterThan(0);
    }
  });
});
