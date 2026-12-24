/**
 * Pytania do walki.
 *
 * Trzy typy pytań: PL→EN, EN→PL i „uzupełnij zdanie”. Każde pytanie ma cztery
 * odpowiedzi w losowej kolejności i dokładnie jedną poprawną. Losowość idzie
 * przez rng.ts, więc to samo ziarno daje to samo pytanie (łatwiej szukać błędów).
 * Czysty TypeScript bez Phaser — da się testować w Vitest.
 */

import type { Rng } from './rng';
import type { Sentence, Word } from './types';

export type QuestionKind = 'pl-en' | 'en-pl' | 'gap';

/** Cztery odpowiedzi na przyciskach, w kolejności, w jakiej zobaczy je gracz. */
export type QuestionChoices = [string, string, string, string];

/** Indeks poprawnej odpowiedzi na liście `choices`. */
export type CorrectIndex = 0 | 1 | 2 | 3;

export interface Question {
  /** id słówka z words.json albo zdania z sentences.json. */
  id: string;
  kind: QuestionKind;
  /** Rozdział (unit), z którego pochodzi pytanie. */
  unit: number;
  /** Co widzi dziecko: „kurtka”, „jacket” albo „This is ___ bag.”. */
  prompt: string;
  /** Cztery odpowiedzi w losowej kolejności. */
  choices: QuestionChoices;
  /** Indeks poprawnej odpowiedzi w `choices`. */
  correctIndex: CorrectIndex;
  /** Angielskie słowo do przycisku wymowy (przy zdaniu: brakujące słowo). */
  en: string;
  /** Polskie tłumaczenie — podpowiedź pokazywana po błędzie. */
  pl: string;
}

export interface QuestionOptions {
  /** Wszystkie słówka (zwykle z words.json). */
  words: readonly Word[];
  /** Wszystkie zdania (zwykle z sentences.json). */
  sentences: readonly Sentence[];
  /** Rozdziały, z których można losować, np. [0, 1, 2, 3]. */
  units: readonly number[];
  /** Bieżący rozdział runy — wypada częściej niż pozostałe. */
  currentUnit: number;
  /** Ile razy częściej ma wypadać bieżący rozdział (domyślnie 3). */
  currentUnitWeight?: number;
}

/** Domyślna przewaga bieżącego rozdziału: 3 razy częściej niż pozostałe. */
export const DEFAULT_CURRENT_UNIT_WEIGHT = 3;

/** Jak często wypada „uzupełnij zdanie”, gdy wybrany rozdział ma zdania. */
export const GAP_CHANCE = 1 / 3;

/** Porównujemy odpowiedzi bez wielkości liter — inaczej „This” i „this” to dwie różne odpowiedzi. */
function normalize(value: string): string {
  return value.trim().toLowerCase();
}

interface BuiltChoices {
  choices: QuestionChoices;
  correctIndex: CorrectIndex;
}

/**
 * Buduje cztery odpowiedzi: poprawna + pierwsze trzy różne od niej z podanych pul.
 * Pule idą po kolei (np. najpierw ten sam temat, potem ratunkowo inne słówka).
 * Zwraca `null`, gdy w danych nie ma trzech różnych błędnych odpowiedzi.
 */
function buildChoices(
  rng: Rng,
  correct: string,
  pools: readonly (readonly string[])[],
): BuiltChoices | null {
  const seen = new Set<string>([normalize(correct)]);
  const wrong: string[] = [];

  for (const pool of pools) {
    for (const candidate of rng.shuffle(pool)) {
      const key = normalize(candidate);
      if (seen.has(key)) continue;
      seen.add(key);
      wrong.push(candidate);
      if (wrong.length === 3) break;
    }
    if (wrong.length === 3) break;
  }

  if (wrong.length < 3) return null;

  const shuffled = rng.shuffle([
    { text: correct, correct: true },
    { text: wrong[0]!, correct: false },
    { text: wrong[1]!, correct: false },
    { text: wrong[2]!, correct: false },
  ]);

  return {
    choices: [shuffled[0]!.text, shuffled[1]!.text, shuffled[2]!.text, shuffled[3]!.text],
    correctIndex: shuffled.findIndex((item) => item.correct) as CorrectIndex,
  };
}

function wordQuestion(
  rng: Rng,
  word: Word,
  allWords: readonly Word[],
  forcedKind?: QuestionKind,
): Question {
  const kind: QuestionKind = forcedKind ?? (rng.chance(0.5) ? 'pl-en' : 'en-pl');
  const pickText = (item: Word): string => (kind === 'pl-en' ? item.en : item.pl);
  const correct = pickText(word);
  const sameTopic = allWords.filter((item) => item.topic === word.topic);

  const sameUnit = allWords.filter((item) => item.unit === word.unit);

  const built = buildChoices(rng, correct, [
    sameTopic.map(pickText),
    sameUnit.map(pickText),
    allWords.map(pickText),
  ]);

  if (built === null) {
    throw new RangeError(`questions: za mało słówek, żeby zbudować 4 odpowiedzi (${word.id})`);
  }

  return {
    id: word.id,
    kind,
    unit: word.unit,
    prompt: kind === 'pl-en' ? word.pl : word.en,
    choices: built.choices,
    correctIndex: built.correctIndex,
    en: word.en,
    pl: word.pl,
  };
}

function sentenceQuestion(rng: Rng, sentence: Sentence): Question {
  const built = buildChoices(rng, sentence.answer, [sentence.wrong]);

  if (built === null) {
    throw new RangeError(`questions: zdanie ${sentence.id} nie ma 3 błędnych odpowiedzi`);
  }

  return {
    id: sentence.id,
    kind: 'gap',
    unit: sentence.unit,
    prompt: sentence.text,
    choices: built.choices,
    correctIndex: built.correctIndex,
    en: sentence.answer,
    pl: sentence.pl,
  };
}

/**
 * Losuje rozdział z listy. Bieżący rozdział ma wagę `currentUnitWeight`,
 * pozostałe po 1. Gdy bieżącego rozdziału nie ma na liście, waga po prostu
 * nie ma zastosowania.
 */
function pickUnit(
  rng: Rng,
  units: readonly number[],
  currentUnit: number,
  currentUnitWeight: number,
): number {
  const weights = units.map((unit) => (unit === currentUnit ? currentUnitWeight : 1));
  const total = weights.reduce((sum, weight) => sum + weight, 0);

  let roll = rng.next() * total;
  for (let i = 0; i < units.length; i += 1) {
    roll -= weights[i]!;
    if (roll < 0) return units[i]!;
  }
  return units[units.length - 1]!;
}

/**
 * Losuje jedno pytanie z podanych rozdziałów.
 *
 * Kolejność losowania: rozdział (z wagą bieżącego) → typ pytania → konkretne
 * słówko/zdanie → kolejność czterech odpowiedzi. Wszystko przez ten sam `rng`,
 * więc to samo ziarno zawsze daje to samo pytanie.
 */
export function pickQuestion(rng: Rng, options: QuestionOptions): Question {
  const { words, sentences, units, currentUnit } = options;
  const currentUnitWeight = options.currentUnitWeight ?? DEFAULT_CURRENT_UNIT_WEIGHT;

  if (units.length === 0) {
    throw new RangeError('questions: pusta lista rozdziałów');
  }
  if (!Number.isFinite(currentUnitWeight) || currentUnitWeight <= 0) {
    throw new RangeError(`questions: zła waga rozdziału ${String(currentUnitWeight)}`);
  }

  const unitSet = new Set(units);
  const wordsByUnit = new Map<number, Word[]>();
  const sentencesByUnit = new Map<number, Sentence[]>();

  for (const word of words) {
    if (!unitSet.has(word.unit)) continue;
    const bucket = wordsByUnit.get(word.unit);
    if (bucket === undefined) wordsByUnit.set(word.unit, [word]);
    else bucket.push(word);
  }
  for (const sentence of sentences) {
    if (!unitSet.has(sentence.unit)) continue;
    const bucket = sentencesByUnit.get(sentence.unit);
    if (bucket === undefined) sentencesByUnit.set(sentence.unit, [sentence]);
    else bucket.push(sentence);
  }

  const usableUnits = units.filter(
    (unit) => (wordsByUnit.get(unit)?.length ?? 0) > 0 || (sentencesByUnit.get(unit)?.length ?? 0) > 0,
  );
  if (usableUnits.length === 0) {
    throw new RangeError('questions: brak słówek i zdań w podanych rozdziałach');
  }

  const unit = pickUnit(rng, usableUnits, currentUnit, currentUnitWeight);
  const unitWords = wordsByUnit.get(unit) ?? [];
  const unitSentences = sentencesByUnit.get(unit) ?? [];

  const wantsGap = unitSentences.length > 0 && (unitWords.length === 0 || rng.chance(GAP_CHANCE));
  if (wantsGap) {
    return sentenceQuestion(rng, rng.pick(unitSentences));
  }

  const allWordsInUnits = words.filter((word) => unitSet.has(word.unit));
  return wordQuestion(rng, rng.pick(unitWords), allWordsInUnits);
}

/** Dane potrzebne do zbudowania pytania o konkretne słówko albo zdanie. */
export interface QuestionData {
  words: readonly Word[];
  sentences: readonly Sentence[];
}

/**
 * Buduje pytanie o konkretny wpis z danych: słówko (`jacket`) albo zdanie (`s-01`).
 * `kind` wymusza typ pytania („gap”, „pl-en”, „en-pl”) — przydaje się, gdy powtórka
 * ma wyglądać tak samo jak pytanie, na które dziecko odpowiedziało źle.
 * Zwraca `null`, gdy takiego wpisu nie ma w danych.
 */
export function questionById(
  rng: Rng,
  data: QuestionData,
  id: string,
  kind?: QuestionKind,
): Question | null {
  if (kind === 'gap') {
    const sentence = data.sentences.find((item) => item.id === id);
    return sentence === undefined ? null : sentenceQuestion(rng, sentence);
  }

  const word = data.words.find((item) => item.id === id);
  if (word !== undefined) {
    return wordQuestion(rng, word, data.words, kind);
  }

  if (kind === undefined) {
    const sentence = data.sentences.find((item) => item.id === id);
    if (sentence !== undefined) return sentenceQuestion(rng, sentence);
  }

  return null;
}
