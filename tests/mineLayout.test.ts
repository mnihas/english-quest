import { describe, expect, it } from 'vitest';
import { bottom, intersects, right, type Rect } from '../src/systems/layout';
import {
  MIN_PROMPT_FONT,
  NO_MINE_INSETS,
  fitPromptFont,
  layoutMine,
  layoutMineStart,
  layoutMineSummary,
  layoutMineTutorial,
  truncateWordList,
  type MineInsets,
} from '../src/systems/mineLayout';
import { MINE_SENTENCES } from '../src/systems/gameData';
const WIDTHS = [960, 1168, 1280];
const INSETS: Array<[string, MineInsets]> = [
  ['komputer', NO_MINE_INSETS],
  ['iPhone 12–14 w poziomie', { top: 0, right: 47, bottom: 21, left: 47 }],
  ['iPhone z wyspą w poziomie', { top: 0, right: 59, bottom: 21, left: 59 }],
];

const longestSentence = MINE_SENTENCES.reduce(
  (longest, sentence) => (sentence.text.length > longest.text.length ? sentence : longest),
  MINE_SENTENCES[0]!,
).text;

describe('layoutMine (W-94, W-95)', () => {
  for (const width of WIDTHS) {
    for (const [label, insets] of INSETS) {
      describe(`${String(width)} px, ${label}`, () => {
        const layout = layoutMine(width, 540, insets, {
          rockCount: 4,
          hasTimeLimit: true,
          hasProximity: true,
          prompt: longestSentence,
        });

        it('górny pasek 0–44, wyciszenie i „?” 44×44, nic się nie przecina', () => {
          expect(layout.topBar.y).toBe(0);
          expect(layout.topBar.height).toBe(44 + insets.top);
          expect(layout.mute.width).toBe(44);
          expect(layout.mute.height).toBe(44);
          expect(right(layout.mute)).toBe(layout.width - insets.right - 12);
          expect(layout.help.width).toBe(44);
          expect(layout.help.height).toBe(44);
          expect(right(layout.help)).toBe(layout.mute.x - 8);
          expect(intersects(layout.title, layout.record)).toBe(false);
          expect(intersects(layout.record, layout.mute)).toBe(false);
          expect(intersects(layout.record, layout.help)).toBe(false);
          expect(intersects(layout.help, layout.mute)).toBe(false);
          expect(intersects(layout.title, layout.mute)).toBe(false);
          expect(intersects(layout.title, layout.help)).toBe(false);
        });

        it('najdłuższe zdanie mieści się czcionką min. 34 px', () => {
          expect(layout.promptFont).toBeGreaterThanOrEqual(MIN_PROMPT_FONT);
          expect(fitPromptFont(longestSentence, 600, 88)).toBeGreaterThanOrEqual(MIN_PROMPT_FONT);
          expect(bottom(layout.prompt)).toBeLessThanOrEqual(layout.proximity.y);
        });

        it('4 skały min. 150×110, odstęp min. 16, mieszczą się na ekranie', () => {
          expect(layout.rocks).toHaveLength(4);
          for (const rock of layout.rocks) {
            expect(rock.width).toBeGreaterThanOrEqual(150);
            expect(rock.height).toBeGreaterThanOrEqual(110);
            expect(rock.x).toBeGreaterThanOrEqual(insets.left);
            expect(right(rock)).toBeLessThanOrEqual(layout.width - insets.right);
            expect(rock.y).toBeGreaterThanOrEqual(insets.top);
            expect(bottom(rock)).toBeLessThanOrEqual(layout.height - insets.bottom);
          }
          for (let i = 1; i < layout.rocks.length; i += 1) {
            const previous = layout.rocks[i - 1]!;
            const current = layout.rocks[i]!;
            expect(current.x - right(previous)).toBeGreaterThanOrEqual(16);
          }
        });

        it('winda min. 320×64 i „Następna skała” na dole, bez nachodzenia', () => {
          expect(layout.elevator.width).toBeGreaterThanOrEqual(320);
          expect(layout.elevator.height).toBeGreaterThanOrEqual(64);
          expect(bottom(layout.elevator)).toBeLessThanOrEqual(layout.height - insets.bottom - 12);
          expect(intersects(layout.nextRock, layout.elevator)).toBe(false);
          expect(intersects(layout.rocks[0]!, layout.nextRock)).toBe(false);
          expect(intersects(layout.rocks[0]!, layout.elevator)).toBe(false);
        });

        it('lampa, słowo, podpowiedź, skały i lewa kolumna niczego nie nachodzą', () => {
          const elements: Array<[string, Rect]> = [
            ['lamp', layout.lamp],
            ['prompt', layout.prompt],
            ['proximity', layout.proximity],
            ['nextRock', layout.nextRock],
            ['elevator', layout.elevator],
            ['level', layout.levelLine],
            ['ore', layout.oreLine],
            ['cracks', layout.cracksLine],
            ['hero', layout.hero],
            ...layout.rocks.map((rock, index) => [`rock${String(index)}`, rock] as [string, Rect]),
          ];
          for (const [, element] of elements) {
            expect(element.x).toBeGreaterThanOrEqual(insets.left);
            expect(right(element)).toBeLessThanOrEqual(layout.width - insets.right);
            expect(element.y).toBeGreaterThanOrEqual(insets.top);
            expect(bottom(element)).toBeLessThanOrEqual(layout.height - insets.bottom);
          }
          for (let i = 0; i < elements.length; i += 1) {
            for (let j = i + 1; j < elements.length; j += 1) {
              const [nameA, a] = elements[i]!;
              const [nameB, b] = elements[j]!;
              expect(
                intersects(a, b),
                `${nameA} przecina ${nameB} przy ${String(width)} px`,
              ).toBe(false);
            }
          }
        });
      });
    }
  }

  it('3 skały na poziomach 1–10 też się mieszczą', () => {
    const layout = layoutMine(960, 540, NO_MINE_INSETS, {
      rockCount: 3,
      hasTimeLimit: false,
      hasProximity: false,
      prompt: 'kurtka',
    });
    expect(layout.rocks).toHaveLength(3);
    for (const rock of layout.rocks) {
      expect(rock.width).toBeGreaterThanOrEqual(150);
      expect(rock.height).toBeGreaterThanOrEqual(110);
    }
  });
});

describe('layoutMineStart (W-95)', () => {
  for (const width of WIDTHS) {
    for (const [label, insets] of INSETS) {
      it(`okienko startu mieści się (${String(width)} px, ${label})`, () => {
        const layout = layoutMineStart(width, 540, insets, 5);
        expect(layout.panel.x).toBeGreaterThanOrEqual(insets.left);
        expect(layout.panel.y).toBeGreaterThanOrEqual(insets.top);
        expect(right(layout.panel)).toBeLessThanOrEqual(width - insets.right);
        expect(bottom(layout.panel)).toBeLessThanOrEqual(540 - insets.bottom);
        expect(layout.stops).toHaveLength(5);
        for (const stop of layout.stops) {
          expect(stop.width).toBeGreaterThanOrEqual(44);
          expect(stop.height).toBeGreaterThanOrEqual(44);
          expect(intersects(stop, layout.title)).toBe(false);
          expect(intersects(stop, layout.hint)).toBe(false);
          expect(intersects(stop, layout.cancel)).toBe(false);
          expect(stop.x).toBeGreaterThanOrEqual(layout.panel.x);
          expect(right(stop)).toBeLessThanOrEqual(right(layout.panel));
          expect(stop.y).toBeGreaterThanOrEqual(layout.panel.y);
          expect(bottom(stop)).toBeLessThanOrEqual(bottom(layout.panel));
        }
        for (let i = 0; i < layout.stops.length; i += 1) {
          for (let j = i + 1; j < layout.stops.length; j += 1) {
            expect(intersects(layout.stops[i]!, layout.stops[j]!)).toBe(false);
          }
        }
        expect(layout.cancel.width).toBeGreaterThanOrEqual(44);
        expect(layout.cancel.height).toBeGreaterThanOrEqual(44);
        expect(layout.help.width).toBeGreaterThanOrEqual(44);
        expect(layout.help.height).toBeGreaterThanOrEqual(44);
        expect(intersects(layout.cancel, layout.help)).toBe(false);
        expect(layout.help.y).toBe(layout.cancel.y);
        expect(layout.help.x).toBeGreaterThanOrEqual(layout.panel.x);
        expect(right(layout.help)).toBeLessThanOrEqual(right(layout.panel));
        expect(bottom(layout.help)).toBeLessThanOrEqual(bottom(layout.panel));
        expect(intersects(layout.help, layout.stops[layout.stops.length - 1]!)).toBe(false);
      });
    }
  }
});

describe('layoutMineTutorial (W-106)', () => {
  for (const width of WIDTHS) {
    for (const [label, insets] of INSETS) {
      describe(`${String(width)} px, ${label}`, () => {
        it('okienko najwyżej 720×444 mieści się na ekranie i nic się nie przecina', () => {
          for (const page of [0, 1, 2, 3, 4]) {
            const layout = layoutMineTutorial(width, 540, insets, page, 5);
            expect(layout.panel.width).toBeLessThanOrEqual(720);
            expect(layout.panel.height).toBeLessThanOrEqual(444);
            expect(layout.image.width).toBeGreaterThanOrEqual(680);
            expect(layout.image.height).toBe(170);
            expect(layout.panel.x).toBeGreaterThanOrEqual(insets.left);
            expect(layout.panel.y).toBeGreaterThanOrEqual(insets.top);
            expect(right(layout.panel)).toBeLessThanOrEqual(width - insets.right);
            expect(bottom(layout.panel)).toBeLessThanOrEqual(540 - insets.bottom);

            const buttons: Array<[string, Rect]> = [
              ['close', layout.close],
              ['next', layout.next],
            ];
            if (page > 0) {
              expect(layout.back).not.toBeNull();
              buttons.push(['back', layout.back!]);
              expect(layout.back!.width).toBe(180);
              expect(layout.back!.height).toBe(64);
            } else {
              expect(layout.back).toBeNull();
            }
            expect(layout.close.width).toBe(180);
            expect(layout.close.height).toBe(64);
            expect(layout.next.width).toBe(180);
            expect(layout.next.height).toBe(64);

            const elements: Array<[string, Rect]> = [
              ['title', layout.title],
              ['image', layout.image],
              ['text', layout.text],
              ['dots', layout.dots],
              ...buttons,
            ];
            for (const [, element] of elements) {
              expect(element.x).toBeGreaterThanOrEqual(layout.panel.x);
              expect(element.y).toBeGreaterThanOrEqual(layout.panel.y);
              expect(right(element)).toBeLessThanOrEqual(right(layout.panel));
              expect(bottom(element)).toBeLessThanOrEqual(bottom(layout.panel));
            }
            for (let i = 0; i < elements.length; i += 1) {
              for (let j = i + 1; j < elements.length; j += 1) {
                const [nameA, a] = elements[i]!;
                const [nameB, b] = elements[j]!;
                expect(
                  intersects(a, b),
                  `${nameA} przecina ${nameB} (strona ${String(page)}, ${String(width)} px)`,
                ).toBe(false);
              }
            }
          }
        });
      });
    }
  }
});

describe('layoutMineSummary (W-95, W-96)', () => {
  for (const width of WIDTHS) {
    for (const [label, insets] of INSETS) {
      it(`podsumowanie mieści się i ma miejsce na listy (${String(width)} px, ${label})`, () => {
        const layout = layoutMineSummary(width, 540, insets);
        expect(layout.panel.x).toBeGreaterThanOrEqual(insets.left);
        expect(layout.panel.y).toBeGreaterThanOrEqual(insets.top);
        expect(right(layout.panel)).toBeLessThanOrEqual(width - insets.right);
        expect(bottom(layout.panel)).toBeLessThanOrEqual(540 - insets.bottom);
        expect(layout.maxListLines).toBeGreaterThanOrEqual(5);
        expect(layout.again.width).toBeGreaterThanOrEqual(200);
        expect(layout.back.width).toBeGreaterThanOrEqual(200);
        expect(layout.again.height).toBeGreaterThanOrEqual(72);
        expect(layout.back.height).toBeGreaterThanOrEqual(72);
        expect(intersects(layout.again, layout.back)).toBe(false);

        const elements: Array<[string, Rect]> = [
          ['title', layout.title],
          ['stats', layout.stats],
          ['realm', layout.realm],
          ['advancedHeading', layout.advancedHeading],
          ['advancedList', layout.advancedList],
          ['reviewHeading', layout.reviewHeading],
          ['reviewList', layout.reviewList],
          ['again', layout.again],
          ['back', layout.back],
        ];
        for (const [, element] of elements) {
          expect(element.x).toBeGreaterThanOrEqual(layout.panel.x);
          expect(element.y).toBeGreaterThanOrEqual(layout.panel.y);
          expect(right(element)).toBeLessThanOrEqual(right(layout.panel));
          expect(bottom(element)).toBeLessThanOrEqual(bottom(layout.panel));
        }
        for (let i = 0; i < elements.length; i += 1) {
          for (let j = i + 1; j < elements.length; j += 1) {
            const [nameA, a] = elements[i]!;
            const [nameB, b] = elements[j]!;
            expect(intersects(a, b), `${nameA} przecina ${nameB}`).toBe(false);
          }
        }
      });
    }
  }
});

describe('truncateWordList (długie listy w podsumowaniu)', () => {
  const more = (hidden: number): string => `+${String(hidden)}`;

  it('krótka lista mieści się cała', () => {
    expect(truncateWordList(['a', 'b'], 5, more)).toEqual({
      visible: ['a', 'b'],
      hidden: 0,
      lines: ['a', 'b'],
    });
  });

  it('długa lista pokazuje ile się mieści i „+N”', () => {
    const result = truncateWordList(['a', 'b', 'c', 'd', 'e', 'f', 'g'], 4, more);
    expect(result.visible).toEqual(['a', 'b', 'c']);
    expect(result.hidden).toBe(4);
    expect(result.lines).toEqual(['a', 'b', 'c', '+4']);
    expect(result.lines).toHaveLength(4);
  });

  it('przy jednej linii zostaje samo „+N”', () => {
    const result = truncateWordList(['a', 'b', 'c'], 1, more);
    expect(result.visible).toEqual([]);
    expect(result.lines).toEqual(['+3']);
  });
});
