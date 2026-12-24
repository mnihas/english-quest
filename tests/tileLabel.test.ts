import { describe, expect, it } from 'vitest';
import { ALL_WORDS } from '../src/systems/gameData';
import { layoutStats } from '../src/systems/statsLayout';
import { hasText, text } from '../src/systems/texts';
import { fitLineSize, fitTileLabel } from '../src/ui/textStyles';

describe('napisy na ekranie „Postępy” (W-119)', () => {
  it('krótkie słowo ma jedną linię, dłuższe dwie po 20 px', () => {
    expect(fitTileLabel('phone', 107, 25)).toEqual({ text: 'phone', size: 25 });
    expect(fitTileLabel('memory stick', 107, 25)).toEqual({ text: 'memory\nstick', size: 20 });
    expect(fitTileLabel('great-grandmother', 107, 25)).toEqual({
      text: 'great-\ngrandmother',
      size: 20,
    });
    expect(fitTileLabel('supermarket', 107, 25)).toEqual({ text: 'supermarket', size: 24 });
  });

  it('każde słówko mieści się w najwęższym kafelku', () => {
    const { tileWidth } = layoutStats(960, 540, { top: 0, right: 0, bottom: 0, left: 0 }, 52);
    for (const word of ALL_WORDS) {
      const { text: label, size } = fitTileLabel(word.en, tileWidth - 6, 25);
      const lines = label.split('\n');
      expect(lines.length).toBeLessThanOrEqual(2);
      for (const line of lines) {
        expect(line.length * size * 0.4, word.en).toBeLessThanOrEqual(tileWidth - 6);
      }
    }
  });

  it('para słów i zdanie podpowiedzi mieszczą się obok przycisku strony', () => {
    const { hint } = layoutStats(960, 540, { top: 0, right: 0, bottom: 0, left: 0 }, 52);
    for (const word of ALL_WORDS) {
      expect(`${word.en} = ${word.pl}`.length * 23 * 0.4 + 8).toBeLessThanOrEqual(hint.width);
    }
    expect(hasText('stats.tapHint')).toBe(true);
    const sentence = text('stats.tapHint');
    expect(sentence.length * fitLineSize(sentence, hint.width - 4, 23) * 0.4).toBeLessThanOrEqual(
      hint.width,
    );
  });
});
