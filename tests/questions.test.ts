import { describe, expect, it } from 'vitest';
import rawSentences from '../src/data/sentences.json';
import rawWords from '../src/data/words.json';
import { pickQuestion } from '../src/systems/questions';
import type { Question } from '../src/systems/questions';
import { createRng } from '../src/systems/rng';
import type { SentencesData, WordsData } from '../src/systems/types';

const wordsData = rawWords as unknown as WordsData;
const sentencesData = rawSentences as unknown as SentencesData;

const allUnits = [0, 1, 2, 3];

const wordById = new Map(wordsData.words.map((word) => [word.id, word]));
const sentenceById = new Map(sentencesData.sentences.map((sentence) => [sentence.id, sentence]));

/** Pytanie z prawdziwych danych, losowane ziarnem — tak samo jak w grze. */
function questionFor(seed: number, units: readonly number[] = allUnits): Question {
  return pickQuestion(createRng(seed), {
    words: wordsData.words,
    sentences: sentencesData.sentences,
    units,
    currentUnit: 3,
  });
}

/** Poprawna odpowiedź zapisana w danych dla tego pytania. */
function expectedAnswer(question: Question): string {
  if (question.kind === 'gap') {
    const sentence = sentenceById.get(question.id);
    if (sentence === undefined) throw new Error(`brak zdania ${question.id}`);
    return sentence.answer;
  }
  const word = wordById.get(question.id);
  if (word === undefined) throw new Error(`brak słówka ${question.id}`);
  return question.kind === 'pl-en' ? word.en : word.pl;
}

describe('pickQuestion: poprawność odpowiedzi', () => {
  it('zawsze ma 4 odpowiedzi bez duplikatów i poprawną wśród nich', () => {
    const problems: string[] = [];

    for (let seed = 1; seed <= 300; seed += 1) {
      const question = questionFor(seed);
      const where = `${question.kind} ${question.id} (ziarno ${String(seed)})`;

      if (question.choices.length !== 4) {
        problems.push(`${where}: ${String(question.choices.length)} odpowiedzi zamiast 4`);
        continue;
      }

      const unique = new Set(question.choices.map((choice) => choice.trim().toLowerCase()));
      if (unique.size !== 4) {
        problems.push(`${where}: duplikat odpowiedzi ${JSON.stringify(question.choices)}`);
      }

      if (!Number.isInteger(question.correctIndex) || question.correctIndex < 0 || question.correctIndex > 3) {
        problems.push(`${where}: zły correctIndex ${String(question.correctIndex)}`);
        continue;
      }

      const answer = expectedAnswer(question);
      if (question.choices[question.correctIndex] !== answer) {
        problems.push(`${where}: pod indeksem jest „${question.choices[question.correctIndex]}”, a nie „${answer}”`);
      }
      if (!question.choices.includes(answer)) {
        problems.push(`${where}: poprawnej „${answer}” nie ma wśród odpowiedzi`);
      }

      if (!allUnits.includes(question.unit)) {
        problems.push(`${where}: rozdział ${String(question.unit)} spoza listy`);
      }
      if (question.choices.some((choice) => choice.trim() === '')) {
        problems.push(`${where}: pusta odpowiedź`);
      }
    }

    expect(problems).toEqual([]);
  });

  it('ma tekst pytania i tłumaczenia zgodne z danymi', () => {
    const problems: string[] = [];

    for (let seed = 1; seed <= 120; seed += 1) {
      const question = questionFor(seed);
      const where = `${question.kind} ${question.id} (ziarno ${String(seed)})`;

      if (question.kind === 'gap') {
        const sentence = sentenceById.get(question.id);
        if (sentence === undefined) {
          problems.push(`${where}: brak zdania w danych`);
          continue;
        }
        if (question.prompt !== sentence.text) problems.push(`${where}: zły tekst zdania`);
        if (question.pl !== sentence.pl) problems.push(`${where}: złe tłumaczenie zdania`);
        if (question.en !== sentence.answer) problems.push(`${where}: złe słowo do wymowy`);
        continue;
      }

      const word = wordById.get(question.id);
      if (word === undefined) {
        problems.push(`${where}: brak słówka w danych`);
        continue;
      }
      const expectedPrompt = question.kind === 'pl-en' ? word.pl : word.en;
      if (question.prompt !== expectedPrompt) problems.push(`${where}: zły tekst pytania`);
      if (question.en !== word.en) problems.push(`${where}: złe słowo do wymowy`);
      if (question.pl !== word.pl) problems.push(`${where}: złe tłumaczenie`);
    }

    expect(problems).toEqual([]);
  });

  it('błędne odpowiedzi słówek pochodzą z tego samego tematu', () => {
    const problems: string[] = [];

    for (let seed = 1; seed <= 200; seed += 1) {
      const question = questionFor(seed);
      if (question.kind === 'gap') continue;

      const word = wordById.get(question.id);
      if (word === undefined) continue;
      const sameTopic = new Set(
        wordsData.words
          .filter((item) => item.topic === word.topic)
          .map((item) => (question.kind === 'pl-en' ? item.en : item.pl)),
      );
      const answer = expectedAnswer(question);

      for (const choice of question.choices) {
        if (choice === answer) continue;
        if (!sameTopic.has(choice)) {
          problems.push(`${question.id}: „${choice}” nie jest z tematu ${word.topic}`);
        }
      }
    }

    expect(problems).toEqual([]);
  });
});

describe('pickQuestion: losowość', () => {
  it('to samo ziarno daje to samo pytanie', () => {
    for (let seed = 1; seed <= 50; seed += 1) {
      expect(questionFor(seed)).toEqual(questionFor(seed));
    }
  });

  it('różne ziarna dają różne pytania', () => {
    const unique = new Set(Array.from({ length: 30 }, (_, index) => JSON.stringify(questionFor(index + 1))));
    expect(unique.size).toBeGreaterThan(5);
  });

  it('pojawiają się wszystkie trzy typy pytań', () => {
    const kinds = new Set<string>();
    for (let seed = 1; seed <= 300; seed += 1) {
      kinds.add(questionFor(seed).kind);
    }
    expect(kinds).toEqual(new Set(['pl-en', 'en-pl', 'gap']));
  });

  it('bieżący rozdział wypada częściej dzięki wadze 3', () => {
    let current = 0;
    const draws = 400;
    for (let seed = 1; seed <= draws; seed += 1) {
      if (questionFor(seed).unit === 3) current += 1;
    }
    // Rozdziały 0–3 po równo dałyby ~25%; z wagą 3 dla rozdziału 3 wychodzi ~50%.
    expect(current).toBeGreaterThan(draws * 0.4);
    expect(current).toBeLessThan(draws * 0.6);
  });

  it('rozdział bez zdań nie daje pytań „uzupełnij zdanie”', () => {
    for (let seed = 1; seed <= 100; seed += 1) {
      const question = pickQuestion(createRng(seed), {
        words: wordsData.words,
        sentences: sentencesData.sentences.filter((sentence) => sentence.unit !== 0),
        units: [0],
        currentUnit: 0,
      });
      expect(question.kind).not.toBe('gap');
    }
  });

  it('pyta się tylko z podanych rozdziałów', () => {
    for (let seed = 1; seed <= 100; seed += 1) {
      expect(questionFor(seed, [3]).unit).toBe(3);
    }
  });
});

describe('pickQuestion: złe dane wejściowe', () => {
  const base = {
    words: wordsData.words,
    sentences: sentencesData.sentences,
    currentUnit: 3,
  };

  it('odrzuca pustą listę rozdziałów', () => {
    expect(() => pickQuestion(createRng(1), { ...base, units: [] })).toThrow(RangeError);
  });

  it('odrzuca rozdziały bez słówek i zdań', () => {
    expect(() => pickQuestion(createRng(1), { ...base, units: [99] })).toThrow(RangeError);
  });

  it('odrzuca wagę mniejszą lub równą zero', () => {
    expect(() =>
      pickQuestion(createRng(1), { ...base, units: allUnits, currentUnitWeight: 0 }),
    ).toThrow(RangeError);
  });
});
