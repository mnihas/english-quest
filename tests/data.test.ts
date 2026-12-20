import { describe, expect, it } from 'vitest';
import rawSentences from '../src/data/sentences.json';
import rawWords from '../src/data/words.json';
import type { SentencesData, WordsData } from '../src/systems/types';

// Wczytujemy pliki JSON tak, jak zrobi to gra, i rzutujemy je na typy z types.ts.
// Dzięki temu test pilnuje, że dane naprawdę pasują do typów.
const wordsData = rawWords as unknown as WordsData;
const sentencesData = rawSentences as unknown as SentencesData;

describe('words.json', () => {
  it('ma poprawną wersję i niepustą listę słówek', () => {
    expect(wordsData.version).toBeGreaterThan(0);
    expect(Array.isArray(wordsData.words)).toBe(true);
    expect(wordsData.words.length).toBeGreaterThan(0);
  });

  it('każde słówko ma wypełnione wszystkie pola', () => {
    const problems: string[] = [];
    for (const word of wordsData.words) {
      if (typeof word.id !== 'string' || word.id.trim() === '') problems.push('puste id');
      if (typeof word.en !== 'string' || word.en.trim() === '') problems.push(`${word.id}: puste en`);
      if (typeof word.pl !== 'string' || word.pl.trim() === '') problems.push(`${word.id}: puste pl`);
      if (typeof word.topic !== 'string' || word.topic.trim() === '') {
        problems.push(`${word.id}: pusty topic`);
      }
      if (!Number.isInteger(word.unit) || word.unit < 0) {
        problems.push(`${word.id}: zły unit (${String(word.unit)})`);
      }
      if (!Number.isInteger(word.level) || word.level < 1) {
        problems.push(`${word.id}: zły level (${String(word.level)})`);
      }
      if (word.icon !== null && (typeof word.icon !== 'string' || word.icon.trim() === '')) {
        problems.push(`${word.id}: icon musi być nazwą pliku albo null`);
      }
    }
    expect(problems).toEqual([]);
  });

  it('każde słówko ma unikalne id', () => {
    const seen = new Map<string, number>();
    const duplicates: string[] = [];
    for (const word of wordsData.words) {
      const count = (seen.get(word.id) ?? 0) + 1;
      seen.set(word.id, count);
      if (count === 2) duplicates.push(word.id);
    }
    expect(duplicates).toEqual([]);
  });
});

describe('sentences.json', () => {
  it('ma poprawną wersję i niepustą listę zdań', () => {
    expect(sentencesData.version).toBeGreaterThan(0);
    expect(Array.isArray(sentencesData.sentences)).toBe(true);
    expect(sentencesData.sentences.length).toBeGreaterThan(0);
  });

  it('każde zdanie ma wypełnione wszystkie pola', () => {
    const problems: string[] = [];
    for (const sentence of sentencesData.sentences) {
      if (typeof sentence.id !== 'string' || sentence.id.trim() === '') problems.push('puste id');
      if (typeof sentence.text !== 'string' || sentence.text.trim() === '') {
        problems.push(`${sentence.id}: pusty text`);
      }
      if (typeof sentence.answer !== 'string' || sentence.answer.trim() === '') {
        problems.push(`${sentence.id}: pusty answer`);
      }
      if (typeof sentence.pl !== 'string' || sentence.pl.trim() === '') {
        problems.push(`${sentence.id}: puste pl`);
      }
      if (typeof sentence.grammar !== 'string' || sentence.grammar.trim() === '') {
        problems.push(`${sentence.id}: pusty grammar`);
      }
      if (!Number.isInteger(sentence.unit) || sentence.unit < 0) {
        problems.push(`${sentence.id}: zły unit (${String(sentence.unit)})`);
      }
      if (!Array.isArray(sentence.wrong)) problems.push(`${sentence.id}: wrong to nie tablica`);
    }
    expect(problems).toEqual([]);
  });

  it('każde zdanie ma dokładnie jedną lukę ___', () => {
    const problems: string[] = [];
    for (const sentence of sentencesData.sentences) {
      const gaps = sentence.text.match(/_+/g) ?? [];
      if (gaps.length !== 1) {
        problems.push(`${sentence.id}: ${String(gaps.length)} luk zamiast jednej`);
        continue;
      }
      const gap = gaps[0] ?? '';
      if (gap !== '___') {
        problems.push(`${sentence.id}: luka ma ${String(gap.length)} podkreślenia zamiast 3`);
      }
    }
    expect(problems).toEqual([]);
  });

  it('każde zdanie ma 3 błędne odpowiedzi różne od poprawnej', () => {
    const problems: string[] = [];
    for (const sentence of sentencesData.sentences) {
      if (sentence.wrong.length !== 3) {
        problems.push(`${sentence.id}: ${String(sentence.wrong.length)} błędnych odpowiedzi zamiast 3`);
      }
      const lowerAnswer = sentence.answer.toLowerCase();
      const seen = new Set<string>();
      for (const wrong of sentence.wrong) {
        if (typeof wrong !== 'string' || wrong.trim() === '') {
          problems.push(`${sentence.id}: pusta błędna odpowiedź`);
          continue;
        }
        // Porównujemy też bez wielkości liter: "This" i "this" na przyciskach mylą dziecko.
        const lowerWrong = wrong.toLowerCase();
        if (lowerWrong === lowerAnswer) {
          problems.push(`${sentence.id}: błędna odpowiedź "${wrong}" jest taka sama jak poprawna`);
        }
        if (seen.has(lowerWrong)) {
          problems.push(`${sentence.id}: błędna odpowiedź "${wrong}" powtarza się`);
        }
        seen.add(lowerWrong);
      }
    }
    expect(problems).toEqual([]);
  });
});
