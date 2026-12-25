import { describe, expect, it } from 'vitest';
import lessons from '../src/data/lessons.json';
import { gapFor, withGap } from '../src/systems/gap';
import { sentencesUpToChapter } from '../src/systems/gameData';
import { fitLineSize } from '../src/ui/textStyles';

const marks = (value: string): number => value.split('_').length - 1;

describe('luka w zdaniu (W-163)', () => {
  it('ma tyle podkreśleń, ile znaków ma wyraz, razem z apostrofem', () => {
    expect(gapFor('those')).toBe('_\u00a0_\u00a0_\u00a0_\u00a0_');
    expect(marks(gapFor("can't"))).toBe(5);
    expect(gapFor('a')).toBe('_');
  });

  it('zamienia tylko lukę, a napis bez luki zostawia', () => {
    expect(withGap('This is ___ bag.', 'my')).toBe('This is _\u00a0_ bag.');
    expect(withGap('kurtka', 'jacket')).toBe('kurtka');
  });

  it('pasuje do odpowiedzi w każdym zdaniu z danych', () => {
    for (const { text, answer } of sentencesUpToChapter(8)) {
      expect(marks(withGap(text, answer)), text).toBe(answer.length);
    }
  });

  it('nie zmniejsza czcionki zdań w lekcjach Szkoły', () => {
    for (const lesson of lessons.lessons) {
      for (const task of lesson.tasks) {
        const line = `${task.before}${gapFor(task.word)}${task.after}`;
        expect(fitLineSize(line, 640, 40), line).toBe(40);
      }
    }
  });
});
