import { describe, expect, it } from 'vitest';
import rawDeck from '../src/data/deck.json';
import rawMine from '../src/data/mine.json';
import rawSentences from '../src/data/sentences.json';
import rawTexts from '../src/data/texts.json';
import rawWords from '../src/data/words.json';
import type {
  DeckData,
  MineData,
  SentencesData,
  TextsData,
  Word,
  WordsData,
} from '../src/systems/types';
import { rewardPool } from '../src/systems/deck';

// Wczytujemy pliki JSON tak, jak zrobi to gra, i rzutujemy je na typy z types.ts.
// Dzięki temu test pilnuje, że dane naprawdę pasują do typów.
const wordsData = rawWords as unknown as WordsData;
const sentencesData = rawSentences as unknown as SentencesData;
const deckData = rawDeck as unknown as DeckData;
const mineData = rawMine as unknown as MineData;
const textsData = rawTexts as unknown as TextsData;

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
      if (word.plural !== undefined && typeof word.plural !== 'boolean') {
        problems.push(`${word.id}: plural musi być true/false albo puste`);
      }
    }
    expect(problems).toEqual([]);
  });

  it('słowa w liczbie mnogiej mają pole plural = true (W-94)', () => {
    const plural = wordsData.words
      .filter((word) => word.plural === true)
      .map((word) => word.id)
      .sort();
    expect(plural).toEqual([
      'blueberries',
      'children',
      'gloves',
      'grapes',
      'headphones',
      'jeans',
      'peas',
      'pence',
      'pounds',
      'sandals',
      'scissors',
      'shoes',
      'shorts',
      'socks',
      'trainers',
      'trousers',
    ]);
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

  it('każdy rozdział 0–8 ma co najmniej 20 słówek i 9 zdań (W-117)', () => {
    for (let unit = 0; unit <= 8; unit += 1) {
      const words = wordsData.words.filter((word) => word.unit === unit);
      const sentences = sentencesData.sentences.filter((sentence) => sentence.unit === unit);
      expect(words.length, `słówka, rozdział ${String(unit)}`).toBeGreaterThanOrEqual(20);
      expect(sentences.length, `zdania, rozdział ${String(unit)}`).toBeGreaterThanOrEqual(9);
    }
  });

  it('żadne dwa słówka nie mają tego samego tłumaczenia ani tego samego angielskiego (W-117)', () => {
    for (const field of ['en', 'pl'] as const) {
      const values = wordsData.words.map((word) => word[field].toLowerCase());
      const repeated = values.filter((value, index) => values.indexOf(value) !== index);
      expect(repeated, field).toEqual([]);
    }
  });

  it('ma słówka z rozdziału 3 do nowej walki', () => {
    const unit3 = wordsData.words.filter((word) => word.unit === 3);
    expect(unit3.length).toBeGreaterThan(0);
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

describe('deck.json', () => {
  const validFactions = ['kowale', 'kupcy', 'straznicy'];
  const validEffects = ['damage', 'heart', 'shield', 'draw'];

  it('ma wersję, karty i 8-kartową talię startową', () => {
    expect(deckData.version).toBeGreaterThan(0);
    expect(deckData.cards.length).toBeGreaterThan(0);
    expect(deckData.startingDeck).toHaveLength(8);
  });

  it('każda karta ma poprawne pola i unikalne id', () => {
    const problems: string[] = [];
    const seen = new Set<string>();

    for (const card of deckData.cards) {
      if (typeof card.id !== 'string' || card.id.trim() === '') problems.push('puste id');
      if (seen.has(card.id)) problems.push(`${card.id}: powtórzone id`);
      seen.add(card.id);

      if (
        typeof card.name !== 'object' ||
        card.name === null ||
        typeof card.name.pl !== 'string' ||
        card.name.pl.trim() === '' ||
        typeof card.name.en !== 'string' ||
        card.name.en.trim() === ''
      ) {
        problems.push(`${card.id}: pusta nazwa`);
      }
      if (!validFactions.includes(card.faction)) {
        problems.push(`${card.id}: zła frakcja "${String(card.faction)}"`);
      }
      if (!Number.isInteger(card.damage) || card.damage < 0) {
        problems.push(`${card.id}: złe obrażenia ${String(card.damage)}`);
      }

      if (card.art !== null) {
        if (card.art.set !== 'dungeon' && card.art.set !== 'town') {
          problems.push(`${card.id}: zła paczka grafiki "${String(card.art.set)}"`);
        }
        if (!Number.isInteger(card.art.tile) || card.art.tile < 0 || card.art.tile > 131) {
          problems.push(`${card.id}: zły numer kafelka ${String(card.art.tile)}`);
        }
      }

      for (const [label, effect] of [
        ['effect', card.effect],
        ['ally', card.ally],
      ] as const) {
        if (effect === null) continue;
        if (!validEffects.includes(effect.type)) {
          problems.push(`${card.id}: zły typ ${label} "${String(effect.type)}"`);
        }
        if (!Number.isInteger(effect.value) || effect.value < 0) {
          problems.push(`${card.id}: zła wartość ${label} ${String(effect.value)}`);
        }
      }
    }

    expect(problems).toEqual([]);
  });

  it('każda karta ma podpowiedź do długiego przytrzymania', () => {
    const problems: string[] = [];
    for (const card of deckData.cards) {
      const hint = textsData.texts[`card.hint.${card.id}`];
      if (typeof hint?.pl !== 'string' || hint.pl.trim() === '') {
        problems.push(`${card.id}: brak card.hint.${card.id}`);
      }
    }
    expect(problems).toEqual([]);
  });

  it('nazwy kart nie zawierają zakazanych etykiet', () => {
    const forbidden = ['sojusz', 'dobierz', 'cios'];
    for (const card of deckData.cards) {
      const lower = (card.name.pl ?? '').toLowerCase();
      for (const word of forbidden) {
        expect(lower.includes(word), `${card.id}: ${card.name.pl}`).toBe(false);
      }
    }
  });

  it('talia startowa wskazuje istniejące karty', () => {
    const ids = new Set(deckData.cards.map((card) => card.id));
    for (const id of deckData.startingDeck) {
      expect(ids.has(id), id).toBe(true);
    }
  });

  it('każda frakcja ma karty w puli nagród', () => {
    const pool = rewardPool(deckData.cards, deckData.startingDeck);
    for (const faction of validFactions) {
      expect(pool.some((card) => card.faction === faction), faction).toBe(true);
    }
  });

  it('wszystkie słowa z rozdziału 3 mają co najmniej 3 błędne odpowiedzi', () => {
    // questions.ts potrzebuje 3 różnych błędnych odpowiedzi, więc pula słówek
    // musi być wystarczająco duża, także gdy wypadnie słowo z małego tematu.
    const unitWords: Word[] = wordsData.words.filter((word) => word.unit === 3);
    expect(unitWords.length).toBeGreaterThanOrEqual(4);
  });
});

describe('texts.json', () => {
  it('ma wersję i niepustą mapę napisów w obu językach', () => {
    expect(textsData.version).toBeGreaterThan(0);
    const entries = Object.values(textsData.texts);
    expect(entries.length).toBeGreaterThan(0);
    for (const entry of entries) {
      expect(typeof entry.pl).toBe('string');
      expect(typeof entry.en).toBe('string');
    }
  });
});


describe('mine.json', () => {
  it('ma wszystkie liczby i progi kopalni (W-94, W-95)', () => {
    const numeric: (keyof MineData)[] = [
      'version',
      'demonstrativeFromChapter',
      'rocks',
      'rocksDeep',
      'deepFrom',
      'demonstrativeFrom',
      'demonstrativeTo',
      'topicFrom',
      'lampFrom',
      'lampSeconds',
      'sentenceFrom',
      'sentenceSeconds',
      'goldEvery',
      'goldMultiplier',
      'cracksToCollapse',
      'collapseDivisor',
      'missedReturnMin',
      'missedReturnMax',
      'wrongFeedbackSeconds',
      'stopsEvery',
      'medalBronze',
      'medalSilver',
      'medalGold',
      'goldMasteredWords',
    ];
    for (const key of numeric) {
      const value = mineData[key];
      if (typeof value !== 'number' || !Number.isInteger(value) || value <= 0) {
        throw new Error(`mine.json: złe pole ${String(key)} = ${String(value)}`);
      }
    }
    const { strike } = mineData;
    for (const value of Object.values(strike)) expect(value).toBeGreaterThan(0);
    expect(strike.fastestMs).toBeLessThanOrEqual(strike.sweepMs);
    expect(strike.perfectHalf).toBeLessThan(strike.goodHalf);
    expect(strike.goodHalf).toBeLessThan(0.5);
    // Jedno uderzenie nie odkopuje dwóch zgub naraz.
    expect(strike.perfectDig).toBeLessThanOrEqual(strike.digToFind);
    expect(mineData.rocks).toBeLessThan(mineData.rocksDeep);
    expect(mineData.medalBronze).toBeLessThan(mineData.medalSilver);
    expect(mineData.medalSilver).toBeLessThan(mineData.medalGold);
    expect(mineData.missedReturnMin).toBeLessThanOrEqual(mineData.missedReturnMax);
    expect(mineData.wrongFeedbackSeconds).toBeGreaterThanOrEqual(2);
  });
});
