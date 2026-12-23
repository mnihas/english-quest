/**
 * Dane gry z `src/data/` wczytane i sprawdzone w jednym miejscu.
 *
 * Sceny i klocki biorą stąd wrogów, karty, efekty i słówka zamiast sięgać
 * po JSON-y każdy u siebie. Czysty TypeScript bez Phasera — da się testować.
 */

import rawArenaArt from '../data/arenaArt.json';
import rawDeck from '../data/deck.json';
import rawEffects from '../data/effects.json';
import rawEnemies from '../data/enemies.json';
import rawGames from '../data/games.json';
import rawMine from '../data/mine.json';
import rawMineRooms from '../data/mineRooms.json';
import rawSentences from '../data/sentences.json';
import rawWords from '../data/words.json';
import rawWorkshopArt from '../data/workshopArt.json';
import rawWorldTrees from '../data/worldTrees.json';
import { parseArenaArt } from './arenaArt';
import { parseEnemies } from './enemies';
import { parseEffects } from './effects';
import { parseMineRooms } from './mineArt';
import type {
  ArenaArtData,
  DeckData,
  EffectsData,
  EnemiesData,
  GameEntry,
  GamesData,
  MineData,
  MineRoomsData,
  SentencesData,
  WordsData,
  WorldTree,
  WorldTreeKind,
  WorldTreesData,
  WorkshopArtData,
} from './types';

const WORDS_DATA = rawWords as unknown as WordsData;

/** Rysunek areny z `arenaArt.json`, sprawdzony przy starcie (W-114). */
export const ARENA_ART = parseArenaArt(rawArenaArt as unknown as ArenaArtData);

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

/** Komory kopalni z `mineRooms.json`, sprawdzone przy starcie (W-108). */
export const MINE_ROOMS = parseMineRooms(rawMineRooms as unknown as MineRoomsData);

/** Rysunki ulepszeń warsztatu z `workshopArt.json` (W-111). */
export const WORKSHOP_ART = rawWorkshopArt as unknown as WorkshopArtData;

const WORLD_TREE_KINDS: ReadonlySet<string> = new Set([
  'tallGreen',
  'tallGold',
  'smallGreen',
  'smallGold',
  'round',
]);

/** Drzewa na mapie wyspy z `worldTrees.json`, sprawdzone przy starcie (W-113). */
export function parseWorldTrees(data: WorldTreesData): WorldTree[] {
  const raw = data as unknown;
  if (typeof raw !== 'object' || raw === null) {
    throw new RangeError('worldTrees: brak danych');
  }
  const trees = (raw as { trees?: unknown }).trees;
  if (!Array.isArray(trees)) throw new RangeError('worldTrees: brak listy drzew');
  const out: WorldTree[] = [];
  for (const entry of trees) {
    if (!Array.isArray(entry) || entry.length !== 3) {
      throw new RangeError('worldTrees: zły wpis drzewa');
    }
    const [kind, x, y] = entry as unknown[];
    if (typeof kind !== 'string' || !WORLD_TREE_KINDS.has(kind)) {
      throw new RangeError(`worldTrees: nieznany rodzaj drzewa "${String(kind)}"`);
    }
    if (
      typeof x !== 'number' ||
      !Number.isFinite(x) ||
      typeof y !== 'number' ||
      !Number.isFinite(y)
    ) {
      throw new RangeError(`worldTrees: złe współrzędne drzewa ${kind}`);
    }
    out.push({ kind: kind as WorldTreeKind, x, y });
  }
  return out;
}

/** Drzewa na mapie głównej (W-113). */
export const WORLD_TREES = parseWorldTrees(rawWorldTrees as unknown as WorldTreesData);

/** Lista mini gier na ekranie wyboru (W-97). Uszkodzone wpisy są pomijane. */
function parseGames(data: GamesData): GameEntry[] {
  if (typeof data !== 'object' || data === null || !Array.isArray(data.games)) return [];
  const seen = new Set<string>();
  const games: GameEntry[] = [];
  for (const entry of data.games) {
    if (
      typeof entry !== 'object' ||
      entry === null ||
      typeof entry.id !== 'string' ||
      entry.id.trim() === '' ||
      typeof entry.titleKey !== 'string' ||
      typeof entry.detailKey !== 'string' ||
      typeof entry.icon !== 'string' ||
      entry.icon.trim() === '' ||
      seen.has(entry.id)
    ) {
      continue;
    }
    seen.add(entry.id);
    games.push({
      id: entry.id,
      titleKey: entry.titleKey,
      detailKey: entry.detailKey,
      icon: entry.icon,
    });
  }
  return games;
}

/** Gry pokazywane na ekranie wyboru (Arena, Kopalnia). */
export const GAMES = parseGames(rawGames as unknown as GamesData);

const SENTENCES_DATA = rawSentences as unknown as SentencesData;

/** Słowa i zdania bieżącego rozdziału do kopalni. */
export const MINE_WORDS = WORDS_DATA.words.filter((word) => word.unit === MINE_DATA.unit);
export const MINE_SENTENCES = SENTENCES_DATA.sentences.filter(
  (sentence) => sentence.unit === MINE_DATA.unit,
);
