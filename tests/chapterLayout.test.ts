import { afterEach, describe, expect, it } from 'vitest';
import menuScene from '../src/scenes/MenuScene.ts?raw';
import { CHAPTER_TILE_MIN_WIDTH, layoutChapterPicker } from '../src/systems/chapterLayout';
import { chapterLabel, chapterName } from '../src/systems/chapterText';
import { CHAPTERS } from '../src/systems/chapters';
import { SUPPORTED_LANGS } from '../src/systems/i18n';
import { bottom, intersects, right, type Rect } from '../src/systems/layout';
import { resetSettings, setUiLang } from '../src/systems/settings';
import { hasText, text } from '../src/systems/texts';

const INSETS = [
  { top: 0, right: 0, bottom: 0, left: 0 },
  { top: 0, right: 47, bottom: 21, left: 47 },
  { top: 0, right: 59, bottom: 21, left: 59 },
];

function expectInside(inner: Rect, outer: Rect): void {
  expect(inner.x).toBeGreaterThanOrEqual(outer.x);
  expect(inner.y).toBeGreaterThanOrEqual(outer.y);
  expect(right(inner)).toBeLessThanOrEqual(right(outer));
  expect(bottom(inner)).toBeLessThanOrEqual(bottom(outer));
}

function expectApart(rects: Rect[]): void {
  for (let i = 0; i < rects.length; i += 1) {
    for (let j = i + 1; j < rects.length; j += 1) {
      expect(intersects(rects[i]!, rects[j]!)).toBe(false);
    }
  }
}

describe('okienko „Wybierz rozdział” (W-116)', () => {
  for (const width of [960, 1168, 1280]) {
    for (const insets of INSETS) {
      it(`${String(width)} px, margines ${String(insets.left)}: wszystko w panelu i osobno`, () => {
        const l = layoutChapterPicker(width, 540, insets);
        expectInside(l.panel, {
          x: insets.left,
          y: insets.top,
          width: width - insets.left - insets.right,
          height: 540 - insets.top - insets.bottom,
        });
        expect(l.tiles).toHaveLength(CHAPTERS.length);
        const parts = [l.title, l.hint, ...l.tiles, l.close];
        for (const part of parts) expectInside(part, l.panel);
        expectApart(parts);
        for (const tile of l.tiles) {
          expect(tile.width).toBeGreaterThanOrEqual(CHAPTER_TILE_MIN_WIDTH);
          const inside = [l.tileNumber, l.tileName, l.tileBar, l.tileMastered, l.tileMedal];
          for (const part of inside) {
            expectInside(part, { x: 0, y: 0, width: tile.width, height: tile.height });
          }
          expectApart(inside);
        }
      });
    }
  }

  it('w 960×540 bez marginesów ma wymiary z UI.md', () => {
    const l = layoutChapterPicker(960, 540);
    expect(l.panel).toEqual({ x: 40, y: 22, width: 880, height: 496 });
    expect(l.tiles[0]).toEqual({ x: 60, y: 86, width: 272, height: 106 });
    expect(l.tiles[8]).toEqual({ x: 628, y: 318, width: 272, height: 106 });
  });

  afterEach(() => resetSettings(null));

  it('nazwy rozdziałów są w każdym języku i mieszczą się w kaflu', () => {
    for (const chapter of CHAPTERS) expect(hasText(`chapter.name.${String(chapter)}`)).toBe(true);
    for (const lang of SUPPORTED_LANGS) {
      setUiLang(lang, null);
      for (const insets of INSETS) {
        const l = layoutChapterPicker(960, 540, insets);
        for (const chapter of CHAPTERS) {
          // VT323 ma znaki szerokości 0,4 rozmiaru; najmniejszy rozmiar to 20 px.
          expect(chapterName(chapter).length * 8 + 4).toBeLessThanOrEqual(l.tileName.width);
        }
        expect(text('chapter.choose').length * 24 + 6).toBeLessThanOrEqual(l.title.width);
        expect(text('chapter.hint').length * 9.6 + 4).toBeLessThanOrEqual(l.hint.width);
      }
    }
  });

  it('rozdział 0 nazywa się „Wstęp”, a pozostałe mają numer', () => {
    expect(chapterLabel(0)).toBe('Wstęp');
    expect(chapterLabel(3)).toBe('Rozdział 3');
    setUiLang('en', null);
    expect(chapterLabel(0)).toBe('Intro');
    expect(chapterLabel(8)).toBe('Chapter 8');
  });

  it('okienko, ustawienia i start gry nie działają naraz', () => {
    expect(menuScene).toMatch(/isBusy\(\): boolean \{[\s\S]*starting[\s\S]*settingsOverlay\.isOpen\(\)[\s\S]*chapterPicker\.isOpen\(\)/);
    expect(menuScene.match(/if \(this\.isBusy\(\)\) return;/g)).toHaveLength(4);
  });
});
