/**
 * Dane gry z `src/data/` wczytane i sprawdzone w jednym miejscu.
 *
 * Sceny i klocki biorą stąd wrogów, karty, efekty i słówka zamiast sięgać
 * po JSON-y każdy u siebie. Czysty TypeScript bez Phasera — da się testować.
 */

import rawDeck from '../data/deck.json';
import rawEffects from '../data/effects.json';
import rawEnemies from '../data/enemies.json';
import rawMine from '../data/mine.json';
import rawSentences from '../data/sentences.json';
import rawWords from '../data/words.json';
import { parseEnemies } from './enemies';
import { parseEffects } from './effects';
import type {
  DeckData,
  EffectsData,
  EnemiesData,
  MineData,
  SentencesData,
  WordsData,
} from './types';

const WORDS_DATA = rawWords as unknown as WordsData;

/** Wrogowie w kolejności walk, sprawdzeni przy starcie. */
export const ENEMIES = parseEnemies(rawEnemies as unknown as EnemiesData);

/** Efekty trafienia i komiksowe wykrzykniki. */
export const EFFECTS = parseEffects(rawEffects as unknown as EffectsData);

/** Karty i talia startowa z `deck.json`. */
export const DECK_DATA = rawDeck as unknown as DeckData;
export const CARDS = DECK_DATA.cards;
export const STARTING_DECK = DECK_DATA.startingDeck;

/** Słowa do kart: rozdział 3 podręcznika; powtórki pilnuje difficulty.ts. */
export const CARD_WORDS = WORDS_DATA.words.filter((word) => word.unit === 3);

/** Liczby i progi kopalni z `mine.json` (W-94, W-95). */
export const MINE_DATA = rawMine as unknown as MineData;

const SENTENCES_DATA = rawSentences as unknown as SentencesData;

/** Słowa i zdania bieżącego rozdziału do kopalni. */
export const MINE_WORDS = WORDS_DATA.words.filter((word) => word.unit === MINE_DATA.unit);
export const MINE_SENTENCES = SENTENCES_DATA.sentences.filter(
  (sentence) => sentence.unit === MINE_DATA.unit,
);
