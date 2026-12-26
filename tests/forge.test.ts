import { describe, expect, it } from 'vitest';
import {
  coolRound,
  createForgeRound,
  createQuench,
  finishedSentence,
  heatStep,
  isClean,
  isHot,
  isRoundDone,
  nextTile,
  pickForgeSentences,
  quenchSentence,
  reheatRound,
  sentenceTimeMs,
  tapTile,
  type ForgeRound,
} from '../src/systems/forge';
import { normalizeWord, parseForge, parseForgeSentences, sentenceWords } from '../src/systems/forgeData';
import {
  ALL_WORDS,
  CARDS,
  FORGE_DATA,
  FORGE_SENTENCES,
  sentencesUpToChapter,
} from '../src/systems/gameData';
import { CHAPTERS } from '../src/systems/chapters';
import { createRng } from '../src/systems/rng';
import type { ForgeSentence } from '../src/systems/types';

const [BRONZE, SILVER, GOLD] = FORGE_DATA.qualities as [
  (typeof FORGE_DATA.qualities)[number],
  (typeof FORGE_DATA.qualities)[number],
  (typeof FORGE_DATA.qualities)[number],
];

const sample = (extra: Partial<ForgeSentence> = {}): ForgeSentence => ({
  id: 't-1',
  unit: 3,
  form: 'statement',
  en: 'My pet is a rabbit.',
  pl: 'Moje zwierzę to królik.',
  lessons: ['be'],
  extra: 'an',
  words: [],
  ...extra,
});

/** Układa zdanie w podanej kolejności słów. */
function build(round: ForgeRound, sentence: string): ForgeRound {
  return sentenceWords(sentence).map(normalizeWord).reduce((current, word) => {
    const index = current.tiles.findIndex(
      (tile, i) => !tile.slag && tile.word === word && !current.placed.includes(i),
    );
    const step = tapTile(current, index, FORGE_DATA);
    expect(step.result, `${sentence}: ${word}`).toBe('hit');
    return step.round;
  }, round);
}

describe('dane kuźni (W-123, W-125)', () => {
  it('każdy zestaw ma co najmniej 8 zdań każdej formy', () => {
    for (const chapter of CHAPTERS) {
      for (const form of Object.values(FORGE_DATA.forms)) {
        const count = FORGE_SENTENCES.filter((s) => s.unit === chapter && s.form === form).length;
        expect(count, `${String(chapter)} ${form}`).toBeGreaterThanOrEqual(8);
      }
    }
  });

  it('każde zdanie i każdą inną kolejność da się ułożyć w każdej jakości', () => {
    const rng = createRng(1);
    for (const sentence of FORGE_SENTENCES) {
      for (const quality of FORGE_DATA.qualities) {
        for (const variant of [sentence.en, ...(sentence.alt ?? [])]) {
          const start = createForgeRound(sentence, quality, 0, rng);
          const done = build(start, variant);
          expect(isRoundDone(done)).toBe(true);
          expect(finishedSentence(done)).toBe(variant);
        }
      }
    }
  });

  it('płytki nigdy nie leżą od razu w dobrej kolejności', () => {
    for (let seed = 0; seed < 300; seed += 1) {
      const round = createForgeRound(sample({ en: 'He is tall.' }), BRONZE, 0, createRng(seed));
      expect(round.tiles.map((tile) => tile.label).join(' ')).not.toBe('He is tall.');
    }
  });

  it('uszkodzone dane zgłaszają błąd', () => {
    const parse = (item: ForgeSentence): unknown =>
      parseForgeSentences({ version: 1, sentences: [item] }, ALL_WORDS);
    expect(() => parse(sample())).not.toThrow();
    expect(() => parse(sample({ lessons: ['nieznana'] }))).toThrow(RangeError);
    expect(() => parse(sample({ extra: 'pet' }))).toThrow(RangeError);
    expect(() => parse(sample({ alt: ['A rabbit is my dog.'] }))).toThrow(RangeError);
    expect(() => parse(sample({ words: ['nie-ma'] }))).toThrow(RangeError);
    expect(() => parse(sample({ form: 'x' as never }))).toThrow(RangeError);
    const short = { ...FORGE_DATA, albumOrder: { ...FORGE_DATA.albumOrder, kupcy: ['grosz'] } };
    expect(() => parseForge(short, CARDS)).toThrow(RangeError);
  });
});

describe('kucie zdania (W-123, W-126)', () => {
  it('złe słowo zabiera 20% ciepła i nie rusza ułożonych słów', () => {
    const start = createForgeRound(sample(), BRONZE, 0, createRng(2));
    const one = build(start, 'My');
    const wrong = one.tiles.findIndex((tile) => tile.word === 'rabbit');
    const { round, result } = tapTile(one, wrong, FORGE_DATA);
    expect(result).toBe('miss');
    expect(round.heat).toBeCloseTo(0.8);
    expect(round.placed).toEqual(one.placed);
    expect(round.missesHere).toBe(1);
    expect(isClean(round)).toBe(false);
  });

  it('podpowiedź wskazuje słowo, które pasuje, także w innej kolejności', () => {
    const sentence = sample({ alt: ['A rabbit is my pet.'] });
    const start = createForgeRound(sentence, SILVER, 0, createRng(3));
    expect(start.tiles[nextTile(start)!]!.word).toBe('my');
    const other = build(start, 'a rabbit');
    expect(other.tiles[nextTile(other)!]!.word).toBe('is');
    expect(nextTile(build(start, sentence.en))).toBeNull();
  });

  it('powtórzone słowa są wymienne', () => {
    const sentence = sample({ en: 'The dog likes the cat.' });
    const start = createForgeRound(sentence, BRONZE, 0, createRng(4));
    const second = start.tiles.findIndex((tile) => tile.label === 'the');
    const step = tapTile(start, second, FORGE_DATA);
    expect(step.result).toBe('hit');
    expect(isRoundDone(build(step.round, 'dog likes the cat'))).toBe(true);
  });

  it('żużel jest od srebra, nigdy nie pasuje i odsłania się tylko raz', () => {
    expect(createForgeRound(sample(), BRONZE, 0, createRng(5)).tiles).toHaveLength(5);
    const start = createForgeRound(sample(), GOLD, 0, createRng(5));
    expect(start.tiles).toHaveLength(6);
    const slag = start.tiles.findIndex((tile) => tile.slag);
    const first = tapTile(start, slag, FORGE_DATA);
    expect(first.result).toBe('slag');
    expect(tapTile(first.round, slag, FORGE_DATA).result).toBe('ignored');
    expect(isRoundDone(build(first.round, sample().en))).toBe(true);
  });

  it('od srebra płytki nie zdradzają początku i końca zdania', () => {
    const labels = (item: ForgeSentence): string[] =>
      createForgeRound(item, SILVER, 0, createRng(6)).tiles.map((tile) => tile.label);
    expect(labels(sample())).toEqual(expect.arrayContaining(['my', 'rabbit']));
    expect(labels(sample({ en: 'I am tall.', properStart: true }))).toContain('I');
  });
});

describe('ciepło i miech (W-124)', () => {
  it('czas zależy od liczby słów, jakości i paleniska', () => {
    expect(sentenceTimeMs(sample({ en: 'He is tall.' }), BRONZE, 0)).toBe(16500);
    expect(sentenceTimeMs(sample({ en: 'a b c d e f g' }), BRONZE, 0)).toBe(30500);
    expect(sentenceTimeMs(sample(), GOLD, 0)).toBe(16500);
    expect(sentenceTimeMs(sample(), GOLD, 60)).toBe(26400);
  });

  it('żelazo stygnie do zera, a miech rozgrzewa je także wystygłe', () => {
    const start = createForgeRound(sample(), BRONZE, 0, createRng(7));
    const half = coolRound(start, start.totalMs / 2);
    expect(half.heat).toBeCloseTo(0.5);
    const cold = coolRound(half, start.totalMs);
    expect(isHot(cold)).toBe(false);
    // Wystygłe zdanie nadal da się skończyć.
    expect(isRoundDone(build(cold, sample().en))).toBe(true);
    const hot = reheatRound(cold);
    expect(hot.heat).toBe(1);
    expect(isClean(hot)).toBe(false);
  });

  it('stopnie ciepła mają granice 0, 25, 50 i 75%', () => {
    expect([0, 0.1, 0.25, 0.5, 0.75, 1].map(heatStep)).toEqual([0, 1, 2, 3, 4, 4]);
  });
});

describe('wybór zdań i hartowanie (W-123, W-127)', () => {
  const pick = (seed: number, retry: string[] = [], recent: string[] = [], chapter = 3) =>
    pickForgeSentences({
      sentences: FORGE_SENTENCES,
      form: 'negative',
      chapter,
      retry,
      recent,
      config: FORGE_DATA,
      rng: createRng(seed),
    });

  it('daje 5 różnych zdań jednej formy bez późniejszych rozdziałów, głównie z wybranego', () => {
    let own = 0;
    for (let seed = 0; seed < 200; seed += 1) {
      const picked = pick(seed);
      expect(new Set(picked.map((item) => item.id)).size).toBe(5);
      expect(picked.every((item) => item.form === 'negative' && item.unit <= 3)).toBe(true);
      own += picked.filter((item) => item.unit === 3).length;
    }
    expect(own / 1000).toBeGreaterThan(0.68);
    expect(own / 1000).toBeLessThan(0.82);
  });

  it('najpierw do 2 powtórek, a ostatnich zdań unika, gdy są inne', () => {
    const ids = pick(1, ['f-3-n-1', 'f-3-n-2', 'f-3-n-3', 'f-3-s-1']).map((item) => item.id);
    expect(ids).toEqual(expect.arrayContaining(['f-3-n-1', 'f-3-n-2']));
    const recent = ['f-0-n-1', 'f-0-n-2', 'f-0-n-3'];
    for (let seed = 0; seed < 30; seed += 1) {
      const picked = pick(seed, [], recent, 0).map((item) => item.id);
      expect(picked.some((id) => recent.includes(id))).toBe(false);
      // Gdy wszystko było niedawno, kucie i tak ma 5 zdań.
      const all = FORGE_SENTENCES.map((item) => item.id);
      expect(pick(seed, [], all, 0)).toHaveLength(5);
    }
  });

  it('hartowanie bierze zdanie z wybranego rozdziału i 4 różne odpowiedzi', () => {
    for (const chapter of CHAPTERS) {
      const quench = createQuench(sentencesUpToChapter(chapter), chapter, createRng(chapter));
      expect(quench.sentence.unit).toBe(chapter);
      expect(new Set(quench.answers).size).toBe(4);
      expect(quenchSentence(quench)).not.toContain('_');
    }
  });
});
