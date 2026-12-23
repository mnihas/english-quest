import { describe, expect, it } from 'vitest';
import { hasText, text } from '../src/systems/texts';
import {
  DAYS_KEEP,
  addRightAnswer,
  trimDays,
  weekView,
  wordHintKey,
} from '../src/systems/stats';
import { createEmptyWordProgress } from '../src/systems/wordStages';
import type { WordProgress } from '../src/systems/wordStages';

const TODAY = '2026-12-23';

function progress(overrides: Partial<WordProgress> = {}): WordProgress {
  return { ...createEmptyWordProgress(), ...overrides };
}

describe('podpowiedź do słowa (W-110, W-96)', () => {
  it('opanowane ma zawsze „Opanowane!”', () => {
    expect(
      wordHintKey(
        progress({
          stage: 'mastered',
          stageDate: TODAY,
          games: ['arena', 'mine'],
          wrongDate: TODAY,
        }),
        TODAY,
      ),
    ).toBe('stats.hint.mastered');
  });

  it('pomyłka dzisiaj ma pierwszeństwo przed nowym i pozostałymi', () => {
    expect(wordHintKey(progress({ stage: 'known', wrongDate: TODAY }), TODAY)).toBe(
      'stats.hint.missedToday',
    );
    expect(wordHintKey(progress({ stage: 'new', wrongDate: TODAY }), TODAY)).toBe(
      'stats.hint.missedToday',
    );
    expect(wordHintKey(progress({ stage: 'new', wrongDate: '2026-12-22' }), TODAY)).toBe(
      'stats.hint.new',
    );
  });

  it('nowe i brak wpisu proszą o pierwszą dobrą odpowiedź', () => {
    expect(wordHintKey(undefined, TODAY)).toBe('stats.hint.new');
    expect(wordHintKey(progress(), TODAY)).toBe('stats.hint.new');
  });

  it('utrwalone trafione tylko w kopalni czeka na arenę (dziś albo jutro)', () => {
    const mineOnly = progress({
      stage: 'consolidated',
      games: ['mine'],
      stageDate: TODAY,
    });
    expect(wordHintKey(mineOnly, TODAY)).toBe('stats.hint.consolidatedMineToday');
    expect(wordHintKey({ ...mineOnly, stageDate: '2026-12-25' }, TODAY)).toBe(
      'stats.hint.consolidatedMineToday',
    );
    expect(wordHintKey({ ...mineOnly, stageDate: '2026-12-22' }, TODAY)).toBe(
      'stats.hint.consolidatedMine',
    );
  });

  it('utrwalone trafione tylko na arenie czeka na kopalnię (dziś albo jutro)', () => {
    const arenaOnly = progress({
      stage: 'consolidated',
      games: ['arena'],
      stageDate: TODAY,
    });
    expect(wordHintKey(arenaOnly, TODAY)).toBe('stats.hint.consolidatedArenaToday');
    expect(wordHintKey({ ...arenaOnly, stageDate: '2027-01-01' }, TODAY)).toBe(
      'stats.hint.consolidatedArenaToday',
    );
    expect(wordHintKey({ ...arenaOnly, stageDate: '2026-12-22' }, TODAY)).toBe(
      'stats.hint.consolidatedArena',
    );
  });

  it('poznane albo utrwalone ze stopniem zmienionym dzisiaj prosi o jutro', () => {
    expect(
      wordHintKey(progress({ stage: 'known', stageDate: TODAY, games: ['mine'] }), TODAY),
    ).toBe('stats.hint.advancedToday');
    expect(
      wordHintKey(
        progress({
          stage: 'consolidated',
          stageDate: TODAY,
          games: ['arena', 'mine'],
        }),
        TODAY,
      ),
    ).toBe('stats.hint.advancedToday');
  });

  it('pozostałe prosi o jeszcze jedną poprawną odpowiedź', () => {
    expect(
      wordHintKey(progress({ stage: 'known', stageDate: '2026-12-22', games: ['mine'] }), TODAY),
    ).toBe('stats.hint.remaining');
    expect(
      wordHintKey(
        progress({
          stage: 'consolidated',
          stageDate: '2026-12-22',
          games: ['arena', 'mine'],
        }),
        TODAY,
      ),
    ).toBe('stats.hint.remaining');
  });

  it('każda podpowiedź ma tekst po polsku i angielsku', () => {
    const keys = [
      wordHintKey(progress({ stage: 'mastered' }), TODAY),
      wordHintKey(progress({ wrongDate: TODAY }), TODAY),
      wordHintKey(progress({ stage: 'new' }), TODAY),
      wordHintKey(progress({ stage: 'consolidated', games: ['mine'], stageDate: TODAY }), TODAY),
      wordHintKey(progress({ stage: 'consolidated', games: ['mine'] }), TODAY),
      wordHintKey(progress({ stage: 'consolidated', games: ['arena'], stageDate: TODAY }), TODAY),
      wordHintKey(progress({ stage: 'consolidated', games: ['arena'] }), TODAY),
      wordHintKey(progress({ stage: 'known', stageDate: TODAY }), TODAY),
      wordHintKey(progress({ stage: 'known' }), TODAY),
    ];
    expect(new Set(keys).size).toBe(9);
    for (const key of keys) {
      expect(hasText(key), key).toBe(true);
      expect(text(key, {}, 'pl'), key).not.toBe(key);
      expect(text(key, {}, 'en'), key).not.toBe(key);
    }
  });
});

describe('tydzień od poniedziałku do niedzieli (W-110)', () => {
  it('środa wskazuje poniedziałek tego tygodnia i siedem dni', () => {
    const view = weekView({}, '2026-12-23');
    expect(view.days.map((day) => day.date)).toEqual([
      '2026-12-21',
      '2026-12-22',
      '2026-12-23',
      '2026-12-24',
      '2026-12-25',
      '2026-12-26',
      '2026-12-27',
    ]);
    expect(view.days.map((day) => day.weekday)).toEqual([0, 1, 2, 3, 4, 5, 6]);
    expect(view.total).toBe(0);
  });

  it('liczy dobre odpowiedzi z tygodnia, a nie z innych dni', () => {
    const view = weekView(
      {
        '2026-12-20': 9,
        '2026-12-21': 2,
        '2026-12-23': 4,
        '2026-12-27': 1,
        '2026-12-28': 7,
      },
      '2026-12-23',
    );
    expect(view.days.map((day) => day.count)).toEqual([2, 0, 4, 0, 0, 0, 1]);
    expect(view.total).toBe(7);
  });

  it('niedziela zamyka tydzień, a poniedziałek go otwiera', () => {
    expect(weekView({}, '2026-12-27').days.map((day) => day.date)).toEqual([
      '2026-12-21',
      '2026-12-22',
      '2026-12-23',
      '2026-12-24',
      '2026-12-25',
      '2026-12-26',
      '2026-12-27',
    ]);
    expect(weekView({}, '2026-12-28').days.map((day) => day.date)).toEqual([
      '2026-12-28',
      '2026-12-29',
      '2026-12-30',
      '2026-12-31',
      '2027-01-01',
      '2027-01-02',
      '2027-01-03',
    ]);
  });

  it('działa na przełomie miesiąca i roku', () => {
    const month = weekView({ '2026-11-30': 3, '2026-12-06': 5 }, '2026-12-01');
    expect(month.days.map((day) => day.date)).toEqual([
      '2026-11-30',
      '2026-12-01',
      '2026-12-02',
      '2026-12-03',
      '2026-12-04',
      '2026-12-05',
      '2026-12-06',
    ]);
    expect(month.total).toBe(8);

    const year = weekView({ '2026-12-31': 2, '2027-01-01': 4 }, '2027-01-01');
    expect(year.days.map((day) => day.date)).toEqual([
      '2026-12-28',
      '2026-12-29',
      '2026-12-30',
      '2026-12-31',
      '2027-01-01',
      '2027-01-02',
      '2027-01-03',
    ]);
    expect(year.total).toBe(6);
  });
});

describe('dni z dobrymi odpowiedziami (W-110)', () => {
  it('dodaje odpowiedź do dnia i przycina do 60 dni', () => {
    expect(addRightAnswer({ '2026-12-23': 2 }, '2026-12-23')).toEqual({ '2026-12-23': 3 });
    expect(addRightAnswer({ '2026-12-22': 2 }, '2026-12-23')).toEqual({
      '2026-12-22': 2,
      '2026-12-23': 1,
    });

    const days: Record<string, number> = {};
    for (let index = 0; index < 70; index += 1) {
      const date = new Date(Date.UTC(2026, 0, 1 + index));
      days[date.toISOString().slice(0, 10)] = 1;
    }
    const trimmed = addRightAnswer(days, '2026-04-01');
    expect(Object.keys(trimmed)).toHaveLength(DAYS_KEEP);
    expect(trimmed['2026-01-10']).toBeUndefined();
    expect(trimmed['2026-04-01']).toBe(1);
    expect(Object.keys(trimDays(days, 2))).toEqual(['2026-03-10', '2026-03-11']);
  });
});
