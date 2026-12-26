/** Sprawdzanie danych kuźni przy starcie (W-101, W-123). Czysty TypeScript bez Phasera. */

import { LESSONS } from './school';
import type {
  DeckCard,
  ForgeData,
  ForgeSentence,
  ForgeSentencesData,
  SentenceForm,
  Word,
} from './types';

const FORMS: readonly SentenceForm[] = ['statement', 'negative', 'question'];

/** Słowo bez wielkości liter i znaków na końcu: „bag.” i „Bag” to to samo. */
export function normalizeWord(word: string): string {
  return word.toLowerCase().replace(/[.,?!]+$/u, '');
}

export function sentenceWords(sentence: string): string[] {
  return sentence.trim().split(/\s+/u);
}

function sortedWords(sentence: string): string {
  return sentenceWords(sentence).map(normalizeWord).sort().join(' ');
}

/** Sprawdza zdania do kucia; każde musi dać się ułożyć, a żużel nie może pasować. */
export function parseForgeSentences(
  data: ForgeSentencesData,
  words: readonly Word[],
): ForgeSentence[] {
  if (typeof data !== 'object' || data === null || !Array.isArray(data.sentences)) {
    throw new RangeError('forgeSentences: brak listy zdań');
  }
  const wordUnits = new Map(words.map((word) => [word.id, word.unit]));
  const lessonIds = new Set(LESSONS.map((lesson) => lesson.id));
  const seen = new Set<string>();
  for (const item of data.sentences) {
    const label = `forgeSentences: zdanie ${String(item.id)}`;
    if (typeof item.id !== 'string' || seen.has(item.id)) throw new RangeError(`${label}: złe id`);
    seen.add(item.id);
    if (!FORMS.includes(item.form)) throw new RangeError(`${label}: nieznana forma`);
    if (!Number.isInteger(item.unit) || item.unit < 0) throw new RangeError(`${label}: zły rozdział`);
    if (typeof item.en !== 'string' || sentenceWords(item.en).length < 3) {
      throw new RangeError(`${label}: za krótkie zdanie`);
    }
    if (typeof item.pl !== 'string' || item.pl.trim() === '') {
      throw new RangeError(`${label}: brak polskiego zdania`);
    }
    if (typeof item.extra !== 'string' || item.extra.trim() === '' || /\s/u.test(item.extra)) {
      throw new RangeError(`${label}: zły żużel`);
    }
    if (sentenceWords(item.en).map(normalizeWord).includes(normalizeWord(item.extra))) {
      throw new RangeError(`${label}: żużel jest w zdaniu`);
    }
    for (const alt of item.alt ?? []) {
      if (sortedWords(alt) !== sortedWords(item.en)) {
        throw new RangeError(`${label}: inna kolejność ma inne słowa`);
      }
    }
    for (const id of item.words) {
      const unit = wordUnits.get(id);
      if (unit === undefined || unit > item.unit) {
        throw new RangeError(`${label}: słówko ${id} spoza zestawu`);
      }
    }
    if (!Array.isArray(item.lessons) || !item.lessons.every((id) => lessonIds.has(id))) {
      throw new RangeError(`${label}: nieznana lekcja`);
    }
  }
  return data.sentences;
}

/** Sprawdza liczby kuźni i to, że album zawiera każdą kartę dokładnie raz. */
export function parseForge(data: ForgeData, cards: readonly DeckCard[]): ForgeData {
  const album = Object.entries(data.albumOrder).flatMap(([faction, ids]) =>
    ids.map((id) => {
      const card = cards.find((item) => item.id === id);
      if (card === undefined || card.faction !== faction) {
        throw new RangeError(`forge: karta ${id} nie należy do ${faction}`);
      }
      return id;
    }),
  );
  if (album.length !== cards.length || new Set(album).size !== cards.length) {
    throw new RangeError('forge: album musi mieć każdą kartę dokładnie raz');
  }
  if (data.qualities.map((item) => item.id).join() !== 'bronze,silver,gold') {
    throw new RangeError('forge: złe jakości');
  }
  for (const id of data.startingBronze) {
    if (!album.includes(id)) throw new RangeError(`forge: nieznana karta startowa ${id}`);
  }
  if (!album.includes(data.replacedCard) || !Number.isInteger(data.deckSlots) || data.deckSlots < 0) {
    throw new RangeError('forge: złe karty talii areny');
  }
  const { hearth, bellows } = data.upgrades;
  for (const [prices, values] of [
    [hearth.prices, hearth.timePercent],
    [bellows.prices, bellows.uses],
  ] as const) {
    if (values.length !== prices.length + 1) throw new RangeError('forge: złe poziomy rozbudowy');
  }
  return data;
}
