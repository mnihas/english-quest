/**
 * Mini gra Kuźnia: samo kucie, bez Phasera (W-122–W-126).
 *
 * Gracz dotyka angielskich słów w dobrej kolejności, zanim żelazo ostygnie.
 * Pięć zdań i hartowanie (zdanie z luką) dają od 0 do 6 gorących; gdy jest ich
 * dość, karta dostaje wyższą jakość. Czas i losowanie podaje się z zewnątrz.
 */

import { pickChapterGroup } from './chapters';
import { normalizeWord, sentenceWords } from './forgeData';
import type { Rng } from './rng';
import type { ForgeData, ForgeQualityData, ForgeSentence, Sentence, SentenceForm } from './types';

/** Płytka ze słowem: napis dla gracza i słowo do porównania. */
export interface ForgeTile {
  readonly label: string;
  readonly word: string;
  /** Żużel nie pasuje do zdania (W-125). */
  readonly slag: boolean;
}

export interface ForgeRound {
  readonly sentence: ForgeSentence;
  readonly tiles: readonly ForgeTile[];
  /** Numery ułożonych płytek, w kolejności dotknięcia. */
  readonly placed: readonly number[];
  /** Czy gracz dotknął już żużlu (płytka jest odsłonięta). */
  readonly slagFound: boolean;
  /** Pomyłki w obecnym miejscu zdania; dobre słowo zeruje. */
  readonly missesHere: number;
  readonly misses: number;
  readonly bellowsUsed: boolean;
  /** Ciepło żelaza 0–1. */
  readonly heat: number;
  readonly totalMs: number;
}

export type TapResult = 'hit' | 'miss' | 'slag' | 'ignored';

/** Czas na zdanie w ms: zależy od liczby słów, jakości i paleniska (W-123). */
export function sentenceTimeMs(
  sentence: ForgeSentence,
  quality: ForgeQualityData,
  timePercent: number,
): number {
  const seconds = quality.baseSeconds + quality.wordSeconds * sentenceWords(sentence.en).length;
  return Math.round(seconds * 1000 * (1 + timePercent / 100));
}

function tileLabels(sentence: ForgeSentence, plain: boolean): string[] {
  const words = sentenceWords(sentence.en);
  if (!plain) return words;
  return words.map((word, index) => {
    const bare = word.replace(/[.,?!]+$/u, '');
    if (index > 0 || sentence.properStart === true) return bare;
    return bare.charAt(0).toLowerCase() + bare.slice(1);
  });
}

function variants(sentence: ForgeSentence): string[] {
  return [sentence.en, ...(sentence.alt ?? [])];
}

/** Warianty zdania, które zaczynają się tak, jak ułożył gracz. */
function matching(sentence: ForgeSentence, words: readonly string[]): string[] {
  return variants(sentence).filter((variant) => {
    const target = sentenceWords(variant).map(normalizeWord);
    return words.every((word, index) => target[index] === word);
  });
}

export function placedWords(round: ForgeRound): string[] {
  return round.placed.map((index) => round.tiles[index]!.word);
}

/** Tworzy zdanie do ułożenia: pomieszane płytki, od srebra z żużlem. */
export function createForgeRound(
  sentence: ForgeSentence,
  quality: ForgeQualityData,
  timePercent: number,
  rng: Rng,
): ForgeRound {
  const labels = tileLabels(sentence, quality.plainTiles);
  const tiles: ForgeTile[] = labels.map((label) => ({
    label,
    word: normalizeWord(label),
    slag: false,
  }));
  if (quality.slag) {
    tiles.push({ label: sentence.extra, word: normalizeWord(sentence.extra), slag: true });
  }

  // Kolejność na płytkach nie może od razu być dobra.
  const solved = (list: readonly ForgeTile[]): boolean =>
    matching(sentence, list.filter((tile) => !tile.slag).map((tile) => tile.word)).length > 0;
  let shuffled = rng.shuffle(tiles);
  for (let attempt = 0; attempt < 20 && solved(shuffled); attempt += 1) {
    shuffled = rng.shuffle(tiles);
  }
  if (solved(shuffled)) shuffled = [...shuffled].reverse();

  return {
    sentence,
    tiles: shuffled,
    placed: [],
    slagFound: false,
    missesHere: 0,
    misses: 0,
    bellowsUsed: false,
    heat: 1,
    totalMs: sentenceTimeMs(sentence, quality, timePercent),
  };
}

export function isRoundDone(round: ForgeRound): boolean {
  return round.placed.length === round.tiles.filter((tile) => !tile.slag).length;
}

/** Dotknięcie płytki: dobre słowo zostaje na żelazie, złe zabiera ciepło. */
export function tapTile(
  round: ForgeRound,
  index: number,
  config: Pick<ForgeData, 'mistakeHeatLoss'>,
): { round: ForgeRound; result: TapResult } {
  const tile = round.tiles[index];
  if (
    tile === undefined ||
    round.placed.includes(index) ||
    isRoundDone(round) ||
    (tile.slag && round.slagFound)
  ) {
    return { round, result: 'ignored' };
  }
  const fits =
    !tile.slag && matching(round.sentence, [...placedWords(round), tile.word]).length > 0;
  if (fits) {
    return { round: { ...round, placed: [...round.placed, index], missesHere: 0 }, result: 'hit' };
  }
  return {
    round: {
      ...round,
      heat: Math.max(0, round.heat - config.mistakeHeatLoss),
      misses: round.misses + 1,
      missesHere: round.missesHere + 1,
      slagFound: round.slagFound || tile.slag,
    },
    result: tile.slag ? 'slag' : 'miss',
  };
}

/** Numer płytki, która teraz pasuje (podpowiedź); null po skończeniu zdania. */
export function nextTile(round: ForgeRound): number | null {
  const target = matching(round.sentence, placedWords(round))[0];
  if (target === undefined || isRoundDone(round)) return null;
  const word = sentenceWords(target).map(normalizeWord)[round.placed.length];
  const index = round.tiles.findIndex(
    (tile, i) => !tile.slag && tile.word === word && !round.placed.includes(i),
  );
  return index === -1 ? null : index;
}

/** Zdanie poprawnie zapisane, w kolejności wybranej przez gracza. */
export function finishedSentence(round: ForgeRound): string {
  return matching(round.sentence, placedWords(round))[0] ?? round.sentence.en;
}

export function coolRound(round: ForgeRound, elapsedMs: number): ForgeRound {
  if (round.heat <= 0 || elapsedMs <= 0) return round;
  return { ...round, heat: Math.max(0, round.heat - elapsedMs / round.totalMs) };
}

export function reheatRound(round: ForgeRound): ForgeRound {
  return { ...round, heat: 1, bellowsUsed: true };
}

export function isHot(round: ForgeRound): boolean {
  return round.heat > 0;
}

/** Zdanie bez pomyłki i bez miecha uczy słówek (W-130). */
export function isClean(round: ForgeRound): boolean {
  return round.misses === 0 && !round.bellowsUsed;
}

/** Stopień ciepła 0 (zimne) – 4 (białe): kolor żelaza i napis pod paskiem. */
export function heatStep(heat: number): 0 | 1 | 2 | 3 | 4 {
  if (heat <= 0) return 0;
  if (heat < 0.25) return 1;
  if (heat < 0.5) return 2;
  if (heat < 0.75) return 3;
  return 4;
}

export interface PickSentencesInput {
  readonly sentences: readonly ForgeSentence[];
  readonly form: SentenceForm;
  readonly chapter: number;
  readonly retry: readonly string[];
  readonly recent: readonly string[];
  readonly config: Pick<ForgeData, 'sentencesPerForging' | 'maxFromRetry'>;
  readonly rng: Rng;
}

/**
 * Zdania na jedno kucie: najpierw powtórki, reszta 3:1 z wybranego i wcześniejszych
 * rozdziałów, bez ostatnio kutych, jeśli wystarczy innych (W-122).
 */
export function pickForgeSentences(input: PickSentencesInput): ForgeSentence[] {
  const { form, chapter, config, rng } = input;
  const pool = input.sentences.filter((item) => item.form === form && item.unit <= chapter);
  const picked: ForgeSentence[] = [];
  for (const id of input.retry) {
    if (picked.length >= config.maxFromRetry) break;
    const found = pool.find((item) => item.id === id);
    if (found !== undefined) picked.push(found);
  }
  while (picked.length < config.sentencesPerForging) {
    const free = pool.filter((item) => !picked.includes(item));
    if (free.length === 0) break;
    const fresh = free.filter((item) => !input.recent.includes(item.id));
    picked.push(rng.pick(pickChapterGroup(rng, fresh.length > 0 ? fresh : free, chapter)));
  }
  return rng.shuffle(picked);
}

/** Hartowanie: zdanie z luką i cztery pomieszane odpowiedzi (W-126). */
export interface QuenchRound {
  readonly sentence: Sentence;
  readonly answers: readonly string[];
}

export function createQuench(
  sentences: readonly Sentence[],
  chapter: number,
  rng: Rng,
): QuenchRound {
  const own = sentences.filter((item) => item.unit === chapter);
  const sentence = rng.pick(own.length > 0 ? own : sentences);
  return { sentence, answers: rng.shuffle([sentence.answer, ...sentence.wrong]) };
}

export function quenchSentence(round: QuenchRound): string {
  return round.sentence.text.replace(/_{2,}/u, round.sentence.answer);
}
