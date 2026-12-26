import { describe, expect, it } from 'vitest';
import { recordAnswers } from '../src/systems/answers';
import { createEmptySave } from '../src/systems/save';
import { localDateKey, recordWordAnswer } from '../src/systems/wordStages';

const DATE = '2026-12-26';

describe('zapis odpowiedzi gracza (W-96, W-110, W-173)', () => {
  it('dobre i złe słówka zmieniają stopnie z nazwą gry', () => {
    const { words } = recordAnswers(createEmptySave(), {
      game: 'mine',
      right: ['jacket'],
      wrong: ['cap'],
      date: DATE,
    });
    expect(words).toEqual(
      recordWordAnswer(recordWordAnswer({}, 'jacket', true, 'mine', DATE), 'cap', false, 'mine', DATE),
    );
    expect(words.jacket).toMatchObject({ stage: 'known', games: ['mine'], lastWrong: false });
    expect(words.cap).toMatchObject({ lastWrong: true, wrongDate: DATE });
  });

  it('dzień rośnie o jeden tylko wtedy, gdy odpowiedź się liczy', () => {
    const save = { ...createEmptySave(), days: { [DATE]: 2 } };
    const two = ['jacket', 'cap'];
    expect(recordAnswers(save, { game: 'forge', right: two, date: DATE }).days).toBe(save.days);
    expect(
      recordAnswers(save, { game: 'forge', right: two, countsToday: true, date: DATE }).days,
    ).toEqual({ [DATE]: 3 });
  });

  it('zdanie bez słówka może liczyć się do dnia i nie zmienia słówek', () => {
    const save = createEmptySave();
    const next = recordAnswers(save, { game: 'mine', countsToday: true });
    expect(next.words).toBe(save.words);
    expect(next.days).toEqual({ [localDateKey(new Date())]: 1 });
  });

  it('nie zmienia starego zapisu', () => {
    const save = createEmptySave();
    recordAnswers(save, { game: 'arena', right: ['jacket'], countsToday: true, date: DATE });
    expect(save).toEqual(createEmptySave());
  });
});
