import { describe, expect, it } from 'vitest';
import {
  addService,
  createDay,
  createExtraOrder,
  createMorning,
  createPrice,
  createTally,
  giveItem,
  handOver,
  isHinted,
  isPicked,
  nextNote,
  numberWordId,
  numberWords,
  packStall,
  patienceSeconds,
  payment,
  pickGood,
  practicedWords,
  sameItem,
  sayHaveNot,
  startService,
  takeBack,
  type BazaarContext,
  type MorningPicks,
  type Order,
  type ShelfItem,
} from '../src/systems/bazaar';
import { GOOD_COLORS, parseBazaar, type GoodColor } from '../src/systems/bazaarData';
import { CHAPTERS } from '../src/systems/chapters';
import { ALL_WORDS, BAZAAR_DATA, wordsUpToChapter } from '../src/systems/gameData';
import { createRng } from '../src/systems/rng';

const STARS = [1, 2, 3, 4, 5];

function context(chapter: number, stars: number, seed: number): BazaarContext {
  return {
    config: BAZAAR_DATA,
    chapter,
    words: wordsUpToChapter(chapter),
    progress: {},
    rng: createRng(seed),
    stars,
  };
}

function item(id: string, color: GoodColor | null = null): ShelfItem {
  return { good: BAZAAR_DATA.goods.find((good) => good.id === id)!, color };
}

function order(lines: Array<[ShelfItem, number]>, available = true): Order {
  return {
    lines: lines.map(([entry, quantity]) => ({ ...entry, quantity })),
    text: 'x',
    reminder: 'A red cap, please.',
    available,
  };
}

describe('dane bazaru (W-100)', () => {
  it('każdy towar ma słówko o tej samej nazwie i poprawny opis', () => {
    for (const good of BAZAAR_DATA.goods) {
      const word = ALL_WORDS.find(({ id }) => id === good.word)!;
      expect(good.en).toBe(word.en);
      expect(`${good.clue} ${good.note}`.toLowerCase()).not.toMatch(
        new RegExp(`\\b${good.en.toLowerCase()}\\b`, 'u'),
      );
    }
  });

  it('kolory i liczby na bazarze są słówkami z gry', () => {
    const ids = new Set(ALL_WORDS.map(({ id }) => id));
    for (const color of GOOD_COLORS) expect(ids.has(color), color).toBe(true);
    for (let n = 1; n <= 100; n += 1) {
      const id = numberWordId(n);
      if (id !== null) expect(ids.has(id), id).toBe(true);
    }
  });

  it('zła cena albo nieznane słówko zatrzymują grę przy starcie', () => {
    const [first, ...rest] = BAZAAR_DATA.goods;
    const broken = (change: object) => ({ ...BAZAAR_DATA, goods: [{ ...first!, ...change }, ...rest] });
    expect(() => parseBazaar(broken({ price: 0 }), ALL_WORDS)).toThrow(/cena/);
    expect(() => parseBazaar(broken({ word: 'smok' }), ALL_WORDS)).toThrow(/słówko/);
  });
});

describe('poranek (W-145)', () => {
  it('w każdym rozdziale jest 10 różnych towarów i 3 jednoznaczne karteczki', () => {
    for (const chapter of CHAPTERS) {
      for (let seed = 1; seed <= 40; seed += 1) {
        const { offered, notes } = createMorning(context(chapter, 1, seed));
        expect(offered).toHaveLength(BAZAAR_DATA.offer);
        expect(new Set(offered.map(({ good }) => good.id)).size).toBe(BAZAAR_DATA.offer);
        expect(offered.every(({ good }) => good.unit <= chapter)).toBe(true);
        expect(notes, `rozdział ${String(chapter)}, ziarno ${String(seed)}`).toHaveLength(3);
        expect(new Set(notes.map(({ target }) => target)).size).toBe(3);
        expect(new Set(notes.map(({ regular }) => regular.id)).size).toBe(3);
        for (const { text, target } of notes) {
          const { good, color } = offered[target]!;
          const matching = offered.filter((entry) =>
            text === good.note
              ? entry.good.group === good.group
              : entry.color === color || (entry.good.looks ?? []).includes(color!),
          );
          expect(matching).toHaveLength(1);
        }
      }
    }
  });
});

describe('wybór dla klientów (W-159)', () => {
  it('towar trafia do wskazanej karteczki, a wybór przechodzi do pustej', () => {
    let picks: MorningPicks = [null, null, null];
    picks = pickGood(picks, 1, 7);
    expect(picks).toEqual([null, 7, null]);
    expect(nextNote(picks, 1)).toBe(0);
    picks = pickGood(pickGood(picks, 0, 2), 2, 5);
    expect(isPicked(picks)).toBe(true);
    expect(nextNote(picks, 2)).toBe(2);
    expect(pickGood(picks, 2, 9)).toEqual([2, 7, 9]);
    expect(pickGood(picks, 0, 7)).toEqual([2, null, 5]);
  });

  it('gra dobiera resztę do 6 i nie dokłada towaru, którego gracz nie trafił', () => {
    for (let seed = 1; seed <= 40; seed += 1) {
      const ctx = context(3, 2, seed);
      const morning = createMorning(ctx);
      const [first, second, third] = morning.notes.map(({ target }) => target);
      const wrong = [...morning.offered.keys()].find((i) => ![first, second, third].includes(i))!;
      const packed = packStall(ctx, morning, [first!, second!, wrong]);
      expect(new Set(packed).size).toBe(BAZAAR_DATA.pack);
      expect(packed).toEqual(expect.arrayContaining([first, second, wrong]));
      expect(packed).not.toContain(third);
      const day = createDay(ctx, morning, packed);
      const asked = morning.notes.map(
        ({ regular }) => day.customers.find((customer) => customer.regular.id === regular.id)!.order,
      );
      expect(asked.map(({ available }) => available)).toEqual([true, true, false]);
    }
  });
});

describe('dzień targowy (W-146)', () => {
  it('8 różnych klientów, a „nie mam” jest prawdą dokładnie wtedy, gdy towaru nie ma', () => {
    for (const chapter of [0, 3, 6, 8]) {
      for (const stars of STARS) {
        for (let seed = 1; seed <= 40; seed += 1) {
          const ctx = context(chapter, stars, seed);
          const morning = createMorning(ctx);
          const day = createDay(ctx, morning, [0, 1, 2, 3, 4, 5]);
          expect(day.shelf.length).toBeLessThanOrEqual(BAZAAR_DATA.pack + BAZAAR_DATA.twins);
          expect(day.customers).toHaveLength(BAZAAR_DATA.customers);
          expect(new Set(day.customers.map(({ regular }) => regular.id)).size).toBe(8);
          expect(day.customers.some(({ order: asked }) => !asked.available)).toBe(true);
          for (const { order: asked } of day.customers) {
            for (const line of asked.lines) {
              const matches = day.shelf.filter(
                (entry) =>
                  entry.good.id === line.good.id && (line.color === null || line.color === entry.color),
              );
              // Dokładnie jeden towar pasuje, więc prośba nie jest dwuznaczna.
              expect(matches).toHaveLength(asked.available ? 1 : 0);
            }
            const total = asked.lines.reduce((sum, line) => sum + line.good.price * line.quantity, 0);
            expect(total).toBeLessThanOrEqual(100);
            if (stars < 3) expect(asked.lines[0]!.quantity).toBe(1);
            if (stars < 4) expect(asked.lines).toHaveLength(1);
            if (stars < 2) expect(asked.lines[0]!.color).toBeNull();
          }
        }
      }
    }
  });

  it('klient z karteczki prosi o rzecz z karteczki', () => {
    const ctx = context(3, 2, 5);
    const morning = createMorning(ctx);
    const targets = morning.notes.map(({ target }) => target);
    const packed = [...targets, ...[...morning.offered.keys()].filter((i) => !targets.includes(i))].slice(0, 6);
    const day = createDay(ctx, morning, packed);
    for (const { regular, target } of morning.notes) {
      const { order: asked } = day.customers.find((customer) => customer.regular.id === regular.id)!;
      expect(asked.available).toBe(true);
      expect(asked.lines[0]!.good.id).toBe(morning.offered[target]!.good.id);
    }
  });

  it('dodatkowa prośba dotyczy innego towaru, który leży na ladzie', () => {
    for (let seed = 1; seed <= 30; seed += 1) {
      const ctx = context(3, 4, seed);
      const day = createDay(ctx, createMorning(ctx), [0, 1, 2, 3, 4, 5]);
      const { order: asked } = day.customers.find((customer) => customer.order.available)!;
      const extra = createExtraOrder(ctx, day.shelf, asked);
      expect(day.shelf.some((entry) => sameItem(entry, extra.lines[0]!))).toBe(true);
      expect(asked.lines.some(({ good }) => good.id === extra.lines[0]!.good.id)).toBe(false);
    }
  });

  it('angielski jest poprawny: przedimki, liczba mnoga, some i any', () => {
    const texts = STARS.flatMap((stars) =>
      Array.from({ length: 60 }, (_, seed) => {
        const ctx = context(6, stars, seed);
        return createDay(ctx, createMorning(ctx), [0, 1, 2, 3, 4, 5]).customers;
      }).flat(),
    ).map((customer) => customer.order.text);
    for (const text of texts) {
      expect(text).not.toMatch(/\ba [aeiou]/iu);
      expect(text).not.toMatch(/\ban [^aeiou]/iu);
      expect(text).not.toMatch(/got some|have any|undefined|null| {2}/u);
      expect(text).not.toMatch(/\ba (trousers|gloves|socks|shoes|headphones|bread|cheese|grapes)\b/u);
    }
  });
});

describe('obsługa klienta (W-146)', () => {
  const asked = order([[item('cap', 'red'), 1]]);

  it('dobry towar kończy prośbę, a słówka idą do dobrych', () => {
    const service = giveItem(startService(asked, false), item('cap', 'red'));
    expect(service).toMatchObject({ done: true, mistakes: 0, complaint: null });
    expect(practicedWords(service)).toEqual({ right: ['cap', 'red'], wrong: [] });
  });

  it('zły kolor: klient poprawia, a do powtórki idzie kolor, nie rzecz', () => {
    let service = giveItem(startService(asked, false), item('cap', 'blue'));
    expect(service.complaint).toBe('No, not the blue cap. A red cap, please.');
    service = giveItem(service, item('cap', 'red'));
    expect(service.done).toBe(true);
    expect(practicedWords(service)).toEqual({ right: [], wrong: ['red'] });
  });

  it('po dwóch pomyłkach dobry towar świeci', () => {
    let service = giveItem(startService(asked, false), item('scarf', 'green'));
    expect(isHinted(service, item('cap', 'red'), BAZAAR_DATA)).toBe(false);
    service = sayHaveNot(service);
    expect(service.done).toBe(false);
    expect(isHinted(service, item('cap', 'red'), BAZAAR_DATA)).toBe(true);
    expect(isHinted(service, item('cap', 'blue'), BAZAAR_DATA)).toBe(false);
  });

  it('gdy towaru nie ma, dobra odpowiedź to „Sorry, I haven\'t”', () => {
    const missing = order([[item('cap', 'green'), 1]], false);
    expect(sayHaveNot(startService(missing, true))).toMatchObject({ done: true, mistakes: 0 });
    expect(giveItem(startService(missing, true), item('cap', 'red')).mistakes).toBe(1);
  });

  it('liczba sztuk: gra sprawdza ją dopiero po „Here you are.”', () => {
    const many = order([[item('lemon'), 3], [item('cap', 'red'), 1]]);
    let service = startService(many, true);
    expect(handOver(service)).toBe(service);
    service = giveItem(giveItem(service, item('lemon')), item('lemon'));
    expect(service.done).toBe(false);
    service = handOver(service);
    expect(service.complaint).toBe('And a red cap, please.');
    service = handOver(giveItem(service, item('cap', 'red')));
    expect(service.complaint).toBe('Not two. Three lemons, please.');
    expect(service.given).toEqual([0, 1]);
    for (let n = 0; n < 4; n += 1) service = giveItem(service, item('lemon'));
    service = handOver(takeBack(service, 0));
    expect(service.done).toBe(true);
    expect(practicedWords(service).wrong).toEqual(['three', 'cap']);
  });
});

describe('cena i zapłata (W-146, W-147)', () => {
  it('liczby słowami', () => {
    expect([1, 13, 30, 45, 100].map(numberWords)).toEqual([
      'one',
      'thirteen',
      'thirty',
      'forty-five',
      'a hundred',
    ]);
    expect(() => numberWords(0)).toThrow();
  });

  it('trzy różne kwoty, wśród nich łatwa do pomylenia', () => {
    for (let seed = 1; seed <= 50; seed += 1) {
      for (const good of BAZAAR_DATA.goods) {
        const price = createPrice(createRng(seed), order([[{ good, color: null }, 1]]));
        expect(new Set(price.options).size).toBe(3);
        expect(price.options[price.correct]).toContain(` ${numberWords(good.price)} pound`);
      }
    }
    const thirteen = createPrice(createRng(1), order([[item('cap', 'red'), 1]]));
    expect(thirteen.options).toContain("It's thirty pounds.");
    expect(createPrice(createRng(1), order([[item('gloves', 'red'), 1]])).question).toMatch(/are they/);
  });

  it('napiwek zależy od cierpliwości i szyldu, a zapłata od gwiazdek', () => {
    expect(payment(BAZAAR_DATA, 1, 1, 0, true)).toEqual({ pay: 5, tip: 5 });
    expect(payment(BAZAAR_DATA, 5, 0.6, 100, true)).toEqual({ pay: 9, tip: 6 });
    expect(payment(BAZAAR_DATA, 3, 1, 0, false)).toEqual({ pay: 0, tip: 5 });
    expect(payment(BAZAAR_DATA, 1, 0, 100, true).tip).toBe(0);
    expect(patienceSeconds(BAZAAR_DATA, 20)).toBe(30);
  });

  it('podsumowanie liczy serię i monety', () => {
    let tally = createTally();
    for (const clean of [true, true, false, true]) tally = addService(tally, clean, { pay: 5, tip: 2 });
    expect(tally).toMatchObject({ bestStreak: 2, streak: 1, coins: 28, bestTip: 2 });
  });
});
