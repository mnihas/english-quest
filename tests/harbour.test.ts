import { describe, expect, it } from 'vitest';
import {
  bottleSpeech,
  createBottle,
  createHarbourRound,
  createReel,
  createTrip,
  drawFish,
  drawFishSize,
  drawShoal,
  editDistance,
  finishCast,
  isBottleDue,
  isTripOver,
  reelOutcome,
  similarWords,
  stepReel,
  tapBottle,
  type HarbourContext,
  type HarbourTrip,
} from '../src/systems/harbour';
import { HARBOUR_ZONES, parseHarbour } from '../src/systems/harbourData';
import {
  ALL_WORDS,
  HARBOUR_DATA,
  HARBOUR_SENTENCES,
  wordsUpToChapter,
} from '../src/systems/gameData';
import { createRng } from '../src/systems/rng';

function context(chapter: number, seed = 1): HarbourContext {
  return {
    config: HARBOUR_DATA,
    chapter,
    words: wordsUpToChapter(chapter),
    sentences: HARBOUR_SENTENCES,
    progress: {},
    rng: createRng(seed),
  };
}

const LAST_CHAPTER = Math.max(...ALL_WORDS.map((word) => word.unit));

describe('dane przystani (W-99)', () => {
  it('18 gatunków, po 6 w strefie: 4 zawsze, 1 rano i 1 wieczorem', () => {
    expect(HARBOUR_DATA.fish).toHaveLength(18);
    for (const zone of HARBOUR_ZONES) {
      const times = HARBOUR_DATA.fish.filter((fish) => fish.zone === zone).map((fish) => fish.time);
      expect(times).toEqual(['any', 'any', 'any', 'any', 'morning', 'evening']);
    }
  });

  it('każdy rozdział ze słówkami ma zdania do Głębiny', () => {
    for (let chapter = 0; chapter <= LAST_CHAPTER; chapter += 1) {
      expect(HARBOUR_SENTENCES.filter((item) => item.unit === chapter).length).toBeGreaterThanOrEqual(8);
    }
  });

  it('odrzuca zepsute ryby', () => {
    const [first, ...rest] = HARBOUR_DATA.fish;
    expect(() => parseHarbour({ ...HARBOUR_DATA, fish: [{ ...first!, coins: 0 }, ...rest] })).toThrow(
      /cena/,
    );
    expect(() => parseHarbour({ ...HARBOUR_DATA, fish: [first!, first!] })).toThrow(/id/);
  });
});

describe('łowienie ze słuchu (W-99)', () => {
  it('w każdym rozdziale i strefie są różne odpowiedzi i jedna dobra', () => {
    for (let chapter = 0; chapter <= LAST_CHAPTER; chapter += 1) {
      const ctx = context(chapter, chapter + 5);
      const trip = createTrip(8, ctx.rng);
      for (const zone of HARBOUR_ZONES) {
        for (let i = 0; i < 60; i += 1) {
          const round = createHarbourRound(ctx, trip, zone);
          expect(round.options).toHaveLength(HARBOUR_DATA.choices[zone]);
          expect(new Set(round.options).size).toBe(round.options.length);
          const right = zone === 'bay' ? round.spoken : round.meaning;
          expect(round.options[round.correct]).toBe(right);
        }
      }
    }
  });

  it('Płycizna nie daje dwóch znaczeń, z których jedno zawiera drugie', () => {
    const ctx = context(LAST_CHAPTER, 3);
    const trip = createTrip(8, ctx.rng);
    for (let i = 0; i < 400; i += 1) {
      const { options } = createHarbourRound(ctx, trip, 'shallow');
      expect(options.includes('tablica') && options.includes('tablica ogłoszeń')).toBe(false);
      expect(options.includes('długopis') && options.includes('długopis żelowy')).toBe(false);
    }
  });

  it('Zatoka podsuwa słowa o podobnej pisowni', () => {
    expect(editDistance('ham', 'jam')).toBe(1);
    expect(editDistance('', 'jam')).toBe(3);
    const ham = ALL_WORDS.find((word) => word.id === 'ham')!;
    expect(similarWords(ham, ALL_WORDS, 3).map((word) => word.en)).toContain('jam');
  });

  it('pomylone słowo wraca po dwóch rzutach, a dobrze usłyszane już nie', () => {
    const ctx = context(3);
    const start = createTrip(8, ctx.rng);
    const round = createHarbourRound(ctx, start, 'shallow');
    const miss = { heard: false, caught: false };
    const hit = { heard: true, caught: true };
    let trip = finishCast(start, round, miss, HARBOUR_DATA);
    const second = createHarbourRound(ctx, trip, 'shallow');
    expect(second.sourceId).not.toBe(round.sourceId);
    trip = finishCast(trip, second, hit, HARBOUR_DATA);
    // Wraca też w innej strefie ze słówkami.
    const back = createHarbourRound(ctx, trip, 'bay');
    expect(back.sourceId).toBe(round.sourceId);
    trip = finishCast(trip, back, hit, HARBOUR_DATA);
    expect(trip.missed).toEqual([]);
    expect(trip.results).toEqual([false, true, true]);
    expect(trip.heard).toBe(2);
  });

  it('list w butelce wpada raz po czwartym rzucie, a wyprawa ma koniec', () => {
    const ctx = context(3);
    let trip: HarbourTrip = createTrip(8, ctx.rng);
    const due: number[] = [];
    while (!isTripOver(trip)) {
      const round = createHarbourRound(ctx, trip, 'shallow');
      trip = finishCast(trip, round, { heard: true, caught: true }, HARBOUR_DATA);
      if (isBottleDue(trip, HARBOUR_DATA)) {
        due.push(trip.results.length);
        trip = { ...trip, bottleDone: true };
      }
    }
    expect(due).toEqual([4]);
    expect(new Set(trip.used).size).toBe(8);
  });
});

describe('gatunki i długość ryb (W-139)', () => {
  it('rzadkie ryby biorą tylko o swojej porze, a nieznane częściej', () => {
    const rng = createRng(7);
    const count = (time: 'morning' | 'day' | 'evening', album: Record<string, number>) => {
      const seen: Record<string, number> = {};
      for (let i = 0; i < 2000; i += 1) {
        const { id } = drawFish(HARBOUR_DATA, 'deep', time, album, rng);
        seen[id] = (seen[id] ?? 0) + 1;
      }
      return seen;
    };
    const day = count('day', {});
    expect(day.shark).toBeUndefined();
    expect(day.swordfish).toBeUndefined();
    const evening = count('evening', { tuna: 1, ray: 1, squid: 1, octopus: 1 });
    expect(evening.shark!).toBeGreaterThan(300);
    expect(evening.swordfish).toBeUndefined();
  });

  it('przy każdej odpowiedzi pływa inny gatunek, który bierze o tej porze (W-152)', () => {
    const ctx = context(LAST_CHAPTER, 11);
    for (const time of ['morning', 'day', 'evening'] as const) {
      const trip: HarbourTrip = { ...createTrip(8, ctx.rng), time };
      for (const zone of HARBOUR_ZONES) {
        for (let i = 0; i < 60; i += 1) {
          const round = createHarbourRound(ctx, trip, zone);
          const shoal = drawShoal(HARBOUR_DATA, round, time, {}, ctx.rng);
          expect(shoal).toHaveLength(round.options.length);
          expect(new Set(shoal.map((fish) => fish.id)).size).toBe(shoal.length);
          for (const fish of shoal) {
            expect(fish.zone).toBe(zone);
            expect(['any', time]).toContain(fish.time);
          }
        }
      }
    }
  });

  it('ryba przy dobrej odpowiedzi to ta wylosowana według szans na gatunek (W-152)', () => {
    const ctx = context(3);
    const round = createHarbourRound(ctx, createTrip(8, ctx.rng), 'bay');
    for (let seed = 0; seed < 100; seed += 1) {
      const shoal = drawShoal(HARBOUR_DATA, round, 'evening', {}, createRng(seed));
      expect(shoal[round.correct]).toBe(
        drawFish(HARBOUR_DATA, 'bay', 'evening', {}, createRng(seed)),
      );
    }
  });

  it('po ponownym słuchaniu ryba nie bywa największa', () => {
    const shark = HARBOUR_DATA.fish.find((fish) => fish.id === 'shark')!;
    const rng = createRng(9);
    for (let i = 0; i < 300; i += 1) {
      const first = drawFishSize(HARBOUR_DATA, shark, false, rng);
      expect(first).toBeGreaterThanOrEqual(180);
      expect(first).toBeLessThanOrEqual(450);
      expect(drawFishSize(HARBOUR_DATA, shark, true, rng)).toBeLessThanOrEqual(369);
    }
  });
});

describe('hol (W-138)', () => {
  const play = (holds: (fish: number, field: number, speed: number) => boolean, seed: number) => {
    const rng = createRng(seed);
    let reel = createReel(HARBOUR_DATA, 'deep', 36, 4, false);
    for (let i = 0; i < 60 * 60 && reelOutcome(reel) === 'pulling'; i += 1) {
      reel = stepReel(HARBOUR_DATA, reel, holds(reel.fish, reel.field, reel.speed), 1 / 60, rng);
      expect(reel.field).toBeGreaterThanOrEqual(reel.zone / 2 - 1e-9);
      expect(reel.field).toBeLessThanOrEqual(1 - reel.zone / 2 + 1e-9);
    }
    return reelOutcome(reel);
  };

  it('kto pilnuje ryby, prawie zawsze ją złowi', () => {
    let caught = 0;
    for (let seed = 0; seed < 40; seed += 1) {
      if (play((fish, field, speed) => fish < field + speed * 0.3, seed) === 'caught') caught += 1;
    }
    expect(caught).toBeGreaterThanOrEqual(36);
  });

  it('kto nic nie robi, na głębinie często ją traci', () => {
    let lost = 0;
    for (let seed = 0; seed < 40; seed += 1) if (play(() => false, seed) === 'lost') lost += 1;
    expect(lost).toBeGreaterThanOrEqual(20);
  });

  it('pierwsze słuchanie daje większe pole, a „Bierze!” nie zmienia postępu', () => {
    const first = createReel(HARBOUR_DATA, 'bay', 36, 4, false);
    expect(first.zone).toBeCloseTo(0.42);
    expect(createReel(HARBOUR_DATA, 'bay', 36, 4, true).zone).toBeCloseTo(0.36);
    const waiting = stepReel(HARBOUR_DATA, first, true, 0.05, createRng(1));
    expect(waiting.progress).toBe(first.progress);
    expect(waiting.field).toBe(first.field);
  });
});

describe('list w butelce (W-142)', () => {
  it('trzy słowa po kolei dają nagrodę, zła kolejność kończy próbę', () => {
    const start = createBottle(context(0, 4));
    expect(new Set(start.options.map((word) => word.id)).size).toBe(5);
    expect(bottleSpeech(start).split(', ')).toHaveLength(3);
    const at = (index: number): number => start.options.indexOf(start.sequence[index]!);
    let bottle = tapBottle(start, at(0));
    expect(tapBottle(bottle, at(0))).toBe(bottle);
    bottle = tapBottle(bottle, at(1));
    expect(bottle.result).toBe('open');
    expect(tapBottle(bottle, at(2)).result).toBe('won');
    expect(tapBottle(start, at(1)).result).toBe('lost');
  });
});
