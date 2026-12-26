import { describe, expect, it } from 'vitest';
import { cardName, cardText } from '../src/systems/cardText';
import { CARDS } from '../src/systems/gameData';
import { SUPPORTED_LANGS } from '../src/systems/i18n';
import { layoutBattle } from '../src/systems/layout';
import { MINI_LINE, NAME_WIDTH, layoutTableRow, wrapEffects } from '../src/systems/tableLayout';
import { BODY_CHAR_WIDTH, MIN_BODY_SIZE } from '../src/ui/textStyles';

const { table } = layoutBattle(960);
const textWidth = (label: string): number => label.length * MIN_BODY_SIZE * BODY_CHAR_WIDTH;

describe('zagrane karty na stole (W-191)', () => {
  for (let count = 1; count <= 8; count += 1) {
    it(`${String(count)}: karty nie nachodzą na siebie i mieszczą się w ramce`, () => {
      for (const ally of [false, true]) {
        const row = layoutTableRow(count, table.width, table.height, ally);
        expect(row.spacing).toBeGreaterThan(row.cardWidth);
        expect(-row.firstX + row.cardWidth / 2).toBeLessThanOrEqual(table.width / 2);
        const effects = row.named ? 18 : 36;
        expect(row.centerY - row.cardHeight / 2 - effects).toBeGreaterThanOrEqual(0);
        expect(row.centerY + row.cardHeight / 2).toBeLessThanOrEqual(table.height - MINI_LINE);
        expect(row.artSize).toBeLessThan(row.cardWidth);
        if (row.named) expect(row.cardWidth).toBeGreaterThanOrEqual(NAME_WIDTH);
      }
    });
  }

  it('każda nazwa i napis o sojuszu mieszczą się w karcie, w każdym języku', () => {
    for (const lang of SUPPORTED_LANGS) {
      for (const card of CARDS) {
        const words = cardName(card, lang).split(' ');
        expect(words.length, cardName(card, lang)).toBeLessThanOrEqual(2);
        for (const word of words) expect(textWidth(word), word).toBeLessThanOrEqual(NAME_WIDTH);
      }
      expect(textWidth(cardText('battle.allyNote', { n: 2 }, lang))).toBeLessThanOrEqual(NAME_WIDTH);
    }
  });

  it('efekty zawijają się, gdy nie mieszczą się nad kartą', () => {
    expect(wrapEffects([24, 24], 78, 6)).toEqual([[0, 1]]);
    expect(wrapEffects([24, 24, 24], 47, 6)).toEqual([[0], [1], [2]]);
    expect(wrapEffects([24, 24, 24], 58, 6)).toEqual([[0, 1], [2]]);
    expect(wrapEffects([], 78, 6)).toEqual([]);
  });
});
