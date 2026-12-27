import { describe, expect, it } from 'vitest';
import { GAMES } from '../src/systems/gameData';
import { NO_SAFE_INSETS, bottom, intersects, right } from '../src/systems/layout';
import { REPORT_COLUMNS } from '../src/systems/playReport';
import { layoutPlayStats } from '../src/systems/playStatsLayout';

describe('okienko „Statystyki gry” (W-193)', () => {
  const phone = { top: 0, right: 59, bottom: 21, left: 59 };
  for (const [width, insets] of [[960, NO_SAFE_INSETS], [960, phone], [1168, phone], [1280, NO_SAFE_INSETS]] as const) {
    it(`mieści się i nic nie nachodzi (szerokość ${String(width)}, margines ${String(insets.left)})`, () => {
      const l = layoutPlayStats(width, 540, insets, GAMES.length, REPORT_COLUMNS.length);
      const all = [l.title, ...l.cells.flat(), l.note, l.period, l.copy, l.close];
      expect(l.panel.x).toBeGreaterThanOrEqual(insets.left);
      expect(right(l.panel)).toBeLessThanOrEqual(width - insets.right);
      expect(bottom(l.panel)).toBeLessThanOrEqual(540 - insets.bottom);
      all.forEach((a, index) => {
        expect(a.x).toBeGreaterThanOrEqual(l.panel.x);
        expect(right(a)).toBeLessThanOrEqual(right(l.panel));
        expect(bottom(a)).toBeLessThanOrEqual(bottom(l.panel));
        for (const b of all.slice(index + 1)) expect(intersects(a, b)).toBe(false);
      });
      expect(l.note.height).toBeGreaterThanOrEqual(26);
      for (const b of [l.period, l.copy, l.close]) expect(b.height).toBeGreaterThanOrEqual(44);
    });
  }
});
