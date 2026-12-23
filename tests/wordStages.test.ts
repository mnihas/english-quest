import { describe, expect, it } from 'vitest';
import {
  countMasteredWords,
  createEmptyWordProgress,
  localDateKey,
  recordWordAnswer,
} from '../src/systems/wordStages';
import type { WordProgressMap } from '../src/systems/wordStages';
import { recordAnswer } from '../src/systems/difficulty';

const DAY1 = '2026-12-20';
const DAY2 = '2026-12-21';
const DAY3 = '2026-12-22';
const DAY4 = '2026-12-23';

describe('stopnie słówek (W-96)', () => {
  it('nowe → poznane → utrwalone → opanowane wymaga różnych dni i dwóch gier', () => {
    let progress: WordProgressMap = {};

    progress = recordWordAnswer(progress, 'jacket', true, 'arena', DAY1);
    expect(progress.jacket?.stage).toBe('known');
    expect(progress.jacket?.stageDate).toBe(DAY1);

    // Ten sam dzień nie awansuje dalej.
    progress = recordWordAnswer(progress, 'jacket', true, 'arena', DAY1);
    expect(progress.jacket?.stage).toBe('known');

    progress = recordWordAnswer(progress, 'jacket', true, 'arena', DAY2);
    expect(progress.jacket?.stage).toBe('consolidated');
    expect(progress.jacket?.stageDate).toBe(DAY2);

    // Ten sam dzień w drugiej grze też nie awansuje — liczy się kolejny dzień.
    progress = recordWordAnswer(progress, 'jacket', true, 'mine', DAY2);
    expect(progress.jacket?.stage).toBe('consolidated');
    expect(progress.jacket?.games).toEqual(['arena', 'mine']);

    // Kolejny dzień i dwie gry — opanowane.
    progress = recordWordAnswer(progress, 'jacket', true, 'mine', DAY3);
    expect(progress.jacket?.stage).toBe('mastered');
    expect(progress.jacket?.stageDate).toBe(DAY3);
  });

  it('warunek dwóch gier jest sprawdzany przy przejściu na opanowane', () => {
    let progress: WordProgressMap = {
      jacket: {
        ...createEmptyWordProgress(),
        streak: 2,
        stage: 'consolidated',
        stageDate: DAY1,
        games: ['arena'],
      },
    };
    progress = recordWordAnswer(progress, 'jacket', true, 'arena', DAY2);
    expect(progress.jacket?.stage).toBe('consolidated');

    progress = recordWordAnswer(progress, 'jacket', true, 'mine', DAY3);
    expect(progress.jacket?.stage).toBe('mastered');
  });

  it('pomyłka cofa o jeden stopień, nie niżej niż poznane, najwyżej raz dziennie', () => {
    let progress: WordProgressMap = {
      jacket: {
        ...createEmptyWordProgress(),
        streak: 3,
        stage: 'mastered',
        stageDate: DAY1,
        games: ['arena', 'mine'],
      },
    };
    progress = recordWordAnswer(progress, 'jacket', false, 'arena', DAY2);
    expect(progress.jacket?.stage).toBe('consolidated');
    expect(progress.jacket?.stageDate).toBe(DAY2);

    // Druga pomyłka tego samego dnia nic nie zmienia.
    progress = recordWordAnswer(progress, 'jacket', false, 'arena', DAY2);
    expect(progress.jacket?.stage).toBe('consolidated');

    progress = recordWordAnswer(progress, 'jacket', false, 'arena', DAY3);
    expect(progress.jacket?.stage).toBe('known');

    progress = recordWordAnswer(progress, 'jacket', false, 'arena', DAY4);
    expect(progress.jacket?.stage).toBe('known');
  });

  it('tego samego dnia po pomyłce słowo nie awansuje', () => {
    let progress: WordProgressMap = {};
    progress = recordWordAnswer(progress, 'jacket', false, 'mine', DAY1);
    expect(progress.jacket?.stage).toBe('new');
    progress = recordWordAnswer(progress, 'jacket', true, 'mine', DAY1);
    expect(progress.jacket?.stage).toBe('new');

    progress = recordWordAnswer(progress, 'jacket', true, 'mine', DAY2);
    expect(progress.jacket?.stage).toBe('known');
  });

  it('data lokalna urządzenia daje klucz YYYY-MM-DD', () => {
    expect(localDateKey(new Date(2026, 11, 23, 10, 30))).toBe('2026-12-23');
    expect(localDateKey(new Date(2026, 0, 5, 23, 59))).toBe('2026-01-05');
  });

  it('recordWordAnswer zachowuje serię i ostatnią pomyłkę tak jak recordAnswer (wagi i KRYTYK)', () => {
    let oldProgress: WordProgressMap = {};
    let newProgress: WordProgressMap = {};

    for (const correct of [true, true, false, true]) {
      oldProgress = recordAnswer(oldProgress, 'jacket', correct);
      newProgress = recordWordAnswer(newProgress, 'jacket', correct, 'arena', DAY1);
      expect(newProgress.jacket?.streak).toBe(oldProgress.jacket?.streak);
      expect(newProgress.jacket?.lastWrong).toBe(oldProgress.jacket?.lastWrong);
    }
  });

  it('liczy tylko słówka z podanej listy jako opanowane', () => {
    const progress: WordProgressMap = {
      jacket: { ...createEmptyWordProgress(), stage: 'mastered' },
      shoes: { ...createEmptyWordProgress(), stage: 'consolidated' },
      red: { ...createEmptyWordProgress(), stage: 'mastered' },
    };
    expect(countMasteredWords(progress, [{ id: 'jacket' }, { id: 'shoes' }])).toBe(1);
  });
});
