import { describe, expect, it } from 'vitest';
import { bottom, intersects, right } from '../src/systems/layout';
import { layoutSettingsWindow, splitStepper } from '../src/systems/settingsLayout';

describe('okienko ustawień (W-80)', () => {
  for (const width of [960, 1168, 1280]) {
    it(`mieści się na ekranie 960×540 (szerokość ${String(width)}), nic nie nachodzi`, () => {
      const layout = layoutSettingsWindow(width, 540);
      expect(layout.rows).toHaveLength(7);
      const all = [
        layout.title,
        layout.intro,
        ...layout.rows.flatMap((row) => [row.label, row.toggle]),
        layout.done,
        layout.reset,
        layout.stats,
      ];

      expect(layout.panel.x).toBeGreaterThanOrEqual(0);
      expect(right(layout.panel)).toBeLessThanOrEqual(layout.width);
      expect(layout.panel.y).toBeGreaterThanOrEqual(0);
      expect(bottom(layout.panel)).toBeLessThanOrEqual(layout.height);

      for (const r of all) {
        expect(r.x).toBeGreaterThanOrEqual(layout.panel.x);
        expect(right(r)).toBeLessThanOrEqual(right(layout.panel));
        expect(r.y).toBeGreaterThanOrEqual(layout.panel.y);
        expect(bottom(r)).toBeLessThanOrEqual(bottom(layout.panel));
      }

      // Przełączniki na tyle duże, żeby dało się w nie trafić palcem (min. 44 px).
      for (const row of layout.rows) {
        expect(row.toggle.width).toBeGreaterThanOrEqual(44);
        expect(row.toggle.height).toBeGreaterThanOrEqual(44);
        expect(intersects(row.label, row.toggle)).toBe(false);
      }

      // Kolejne wiersze i przycisk „Gotowe” nie zasłaniają siebie.
      for (let i = 0; i < layout.rows.length; i += 1) {
        for (let j = i + 1; j < layout.rows.length; j += 1) {
          const a = layout.rows[i]!;
          const b = layout.rows[j]!;
          expect(intersects(a.label, b.label)).toBe(false);
          expect(intersects(a.toggle, b.toggle)).toBe(false);
          expect(intersects(a.toggle, b.label)).toBe(false);
          expect(intersects(a.label, b.toggle)).toBe(false);
        }
        expect(intersects(layout.rows[i]!.toggle, layout.done)).toBe(false);
        expect(intersects(layout.rows[i]!.label, layout.done)).toBe(false);
      }
      expect(intersects(layout.title, layout.done)).toBe(false);

      // „Zacznij od nowa” (W-112): obok „Gotowe”, nie zasłania wierszy, palcem da się trafić.
      expect(intersects(layout.reset, layout.done)).toBe(false);
      expect(layout.reset.width).toBeGreaterThanOrEqual(44);
      expect(layout.reset.height).toBeGreaterThanOrEqual(44);
      for (const row of layout.rows) {
        expect(intersects(row.toggle, layout.reset)).toBe(false);
        expect(intersects(row.label, layout.reset)).toBe(false);
      }

      // „Jak grać?” (W-199) obok tytułu, nad wierszami.
      expect(intersects(layout.intro, layout.title)).toBe(false);
      expect(intersects(layout.intro, layout.rows[0]!.toggle)).toBe(false);
      expect(layout.intro.height).toBeGreaterThanOrEqual(44);

      // „Statystyki gry” (W-193) między nimi.
      expect(intersects(layout.stats, layout.reset)).toBe(false);
      expect(intersects(layout.stats, layout.done)).toBe(false);
      expect(layout.stats.height).toBeGreaterThanOrEqual(44);

      // Okienko nie nachodzi na wersję gry na dole ekranu.
      expect(intersects(layout.panel, layout.versionReserve)).toBe(false);
      expect(bottom(layout.panel)).toBeLessThanOrEqual(layout.versionReserve.y);
    });
  }

  it('rezerwuje miejsce na wersję z uwzględnieniem bezpiecznego obszaru', () => {
    const layout = layoutSettingsWindow(960, 540, { top: 0, right: 0, bottom: 34, left: 0 });
    expect(bottom(layout.panel)).toBeLessThanOrEqual(layout.versionReserve.y);
    expect(bottom(layout.versionReserve)).toBeLessThanOrEqual(540 - 34);
  });

  it('głośność muzyki: trzy przyciski min. 44 px obok siebie w miejscu przełącznika (W-154)', () => {
    const { toggle } = layoutSettingsWindow(960, 540).rows[2]!;
    const { minus, value, plus } = splitStepper(toggle);
    for (const r of [minus, value, plus]) {
      expect(Math.min(r.width, r.height)).toBeGreaterThanOrEqual(44);
    }
    expect(minus.x).toBe(toggle.x);
    expect(right(minus)).toBeLessThan(value.x);
    expect(right(value)).toBeLessThan(plus.x);
    expect(right(plus)).toBe(right(toggle));
  });
});
