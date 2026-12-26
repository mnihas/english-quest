import { describe, expect, it } from 'vitest';
import rawDeck from '../src/data/deck.json';
import rawEnemies from '../src/data/enemies.json';
import rawGames from '../src/data/games.json';
import rawMine from '../src/data/mine.json';
import rawSentences from '../src/data/sentences.json';
import rawWords from '../src/data/words.json';
import { CHAPTERS } from '../src/systems/chapters';
import {
  ALL_WORDS,
  chapterWords,
  CARDS,
  DECK_DATA,
  EFFECTS,
  ENEMIES,
  GAMES,
  MINE_DATA,
  sentencesUpToChapter,
  wordsUpToChapter,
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

  it('słówka i zdania rozdziału oraz wcześniejszych (W-117)', () => {
    const sentencesData = rawSentences as unknown as SentencesData;
    expect(ALL_WORDS).toHaveLength(wordsData.words.length);
    for (const chapter of CHAPTERS) {
      expect(chapterWords(chapter)).toEqual(wordsData.words.filter((word) => word.unit === chapter));
      expect(wordsUpToChapter(chapter)).toEqual(
        wordsData.words.filter((word) => word.unit <= chapter),
      );
      expect(sentencesUpToChapter(chapter)).toEqual(
        sentencesData.sentences.filter((sentence) => sentence.unit <= chapter),
      );
    }
  });

  it('wczytuje dane kopalni', () => {
    expect(MINE_DATA).toEqual(rawMine as unknown as MineData);
  });

  it('wczytuje listę gier z games.json (W-97)', () => {
    const gamesData = rawGames as unknown as { version: number; games: unknown[] };
    expect(GAMES).toHaveLength(gamesData.games.length);
    expect(GAMES.map((game) => game.id)).toEqual(['arena', 'school', 'forge', 'bazaar', 'mine', 'harbour']);
    for (const game of GAMES) {
      expect(game.titleKey.length).toBeGreaterThan(0);
      expect(game.detailKey.length).toBeGreaterThan(0);
    }
  });
});
