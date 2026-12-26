import { describe, expect, it } from 'vitest';
import arenaIconUrl from '../public/assets/kenney-tiny-dungeon/Tiles/tile_0103.png?url';
import mineIconUrl from '../public/assets/kenney-tiny-town/Tiles/tile_0115.png?url';
import { GAMES } from '../src/systems/gameData';
import { layoutGameCard } from '../src/systems/gameCardLayout';
import {
  bottom,
  intersects,
  right,
  type Rect,
  type SafeAreaInsets,
  NO_SAFE_INSETS,
} from '../src/systems/layout';
import { MINE_DATA } from '../src/systems/gameData';
import {
  availableMineStarts,
  createEmptyMineState,
  limitMineStarts,
} from '../src/systems/mine';
import {
  crackMarks,
  layoutMine,
  layoutMineStart,
  layoutMineSummary,
} from '../src/systems/mineLayout';
import { mineSummaryLines } from '../src/systems/mineSummary';
import {
  COLLAPSE_FALL_MS,
  NEW_ROUND_INPUT_DELAY_MS,
  OVERLAY_INPUT_DELAY_MS,
  inputReadyAt,
  isInputReady,
} from '../src/systems/timing';
import mineScene from '../src/scenes/MineScene.ts?raw';
import menuScene from '../src/scenes/MenuScene.ts?raw';
import gameCardSource from '../src/ui/gameCard.ts?raw';
import realmBarSource from '../src/ui/realmBar.ts?raw';
import bootScene from '../src/scenes/BootScene.ts?raw';

const INSETS: Array<[string, SafeAreaInsets]> = [
  ['komputer', NO_SAFE_INSETS],
  ['iPhone', { top: 0, right: 59, bottom: 21, left: 59 }],
];

describe('1. blokada dotknięć po nowej skale i ruszenie lampy (350 ms)', () => {
  it('stałe czasów i liczenie chwili gotowości', () => {
    expect(NEW_ROUND_INPUT_DELAY_MS).toBe(350);
    expect(OVERLAY_INPUT_DELAY_MS).toBe(400);
    expect(COLLAPSE_FALL_MS).toBe(1000);
    expect(inputReadyAt(1000, NEW_ROUND_INPUT_DELAY_MS)).toBe(1350);
    expect(isInputReady(1349, 1350)).toBe(false);
    expect(isInputReady(1350, 1350)).toBe(true);
  });

  it('scena ustawia blokadę po nowym słowie, blokuje skały i windę oraz wstrzymuje lampę', () => {
    expect(mineScene).toContain('this.inputReadyAt = inputReadyAt(this.time.now, NEW_ROUND_INPUT_DELAY_MS)');
    expect(mineScene).toMatch(/update[\s\S]*isInputReady\(this\.time\.now, this\.inputReadyAt\)/);
    expect(mineScene).toMatch(/private onRock[\s\S]*isInputReady\(this\.time\.now, this\.inputReadyAt\)/);
    expect(mineScene).toMatch(/private onElevator[\s\S]*isInputReady\(this\.time\.now, this\.inputReadyAt\)/);
  });
});

describe('2. okienka startu i podsumowania czekają 400 ms', () => {
  it('otwarcie okienek ustawia czas gotowości, a przyciski go sprawdzają', () => {
    expect(mineScene).toContain('this.startReadyAt = inputReadyAt(this.time.now, OVERLAY_INPUT_DELAY_MS)');
    expect(mineScene).toContain('this.summaryReadyAt = inputReadyAt(this.time.now, OVERLAY_INPUT_DELAY_MS)');
    expect(mineScene).toMatch(/private chooseStartStop[\s\S]*isInputReady\(this\.time\.now, this\.startReadyAt\)/);
    expect(mineScene).toMatch(/private cancelStart[\s\S]*isInputReady\(this\.time\.now, this\.startReadyAt\)/);
    expect(mineScene).toMatch(/private playAgain[\s\S]*isInputReady\(this\.time\.now, this\.summaryReadyAt\)/);
    expect(mineScene).toMatch(/private backToMenu[\s\S]*isInputReady\(this\.time\.now, this\.summaryReadyAt\)/);
  });
});

describe('3. karta gry: pozycje z wysokości tekstów, medal i obrazek', () => {
  const cases = [
    { width: 280, height: 200 },
    { width: 320, height: 260 },
    { width: 360, height: 360 },
  ];

  for (const card of cases) {
    it(`rekord i medal mieszczą się w karcie ${String(card.width)}×${String(card.height)}`, () => {
      const metrics = {
        ...card,
        titleWidth: 198,
        titleHeight: 30,
        detailHeight: 28,
        medalLabelHeight: 26,
        medalLabelWidth: 140,
      };
      const l = layoutGameCard(metrics, true);
      const iconSize = 16 * l.iconScale;
      const title: Rect = { x: l.titleX - 99, y: l.titleY, width: 198, height: 30 };
      const icon: Rect = {
        x: l.iconX - iconSize / 2,
        y: l.iconY - iconSize / 2,
        width: iconSize,
        height: iconSize,
      };
      const detail: Rect = {
        x: l.detailX - card.width / 2,
        y: l.detailY,
        width: card.width,
        height: 28,
      };
      const medalLabel: Rect = {
        x: l.medalLabelX - metrics.medalLabelWidth / 2,
        y: l.medalLabelY,
        width: metrics.medalLabelWidth,
        height: 26,
      };
      const circle: Rect = {
        x: (l.medalCircleX ?? 0) - l.medalCircleRadius,
        y: (l.medalCircleY ?? 0) - l.medalCircleRadius,
        width: l.medalCircleRadius * 2,
        height: l.medalCircleRadius * 2,
      };
      const elements: Array<[string, Rect]> = [
        ['title', title],
        ['icon', icon],
        ['detail', detail],
        ['medalLabel', medalLabel],
        ['circle', circle],
        ['play', l.play],
      ];
      for (const [name, r] of elements) {
        expect(r.x, name).toBeGreaterThanOrEqual(0);
        expect(r.y, name).toBeGreaterThanOrEqual(0);
        expect(right(r), name).toBeLessThanOrEqual(card.width);
        expect(bottom(r), name).toBeLessThanOrEqual(card.height);
      }
      for (let i = 0; i < elements.length; i += 1) {
        for (let j = i + 1; j < elements.length; j += 1) {
          expect(
            intersects(elements[i]![1], elements[j]![1]),
            `${elements[i]![0]} przecina ${elements[j]![0]}`,
          ).toBe(false);
        }
      }
      expect(l.play.height).toBeGreaterThanOrEqual(40);
      for (const [name, r] of elements) expect(r.y, name).toBeGreaterThanOrEqual(l.sign.y);
    });
  }

  it('karta używa wysokości tekstów, nie getBounds, i osobno id/napis medalu', () => {
    expect(gameCardSource).not.toContain('getBounds');
    expect(gameCardSource).toContain('this.title.height');
    expect(gameCardSource).toContain('config.iconTexture');
    expect(gameCardSource).toContain('medal.id');
    expect(menuScene).toContain('iconTexture: gameIconTextureKey(entry.id)');
    expect(menuScene).toMatch(/return \{ id, label: text\(/);
  });

  it('obrazki kart gier leżą w assets', () => {
    expect(GAMES.length).toBeGreaterThan(0);
    expect(arenaIconUrl).toContain('tile_0103');
    expect(mineIconUrl).toContain('tile_0115');
    for (const game of GAMES) {
      expect(game.icon).toMatch(/^assets\/(kenney-|harbour\/)/);
    }
    expect(bootScene).toContain('gameIconTextureKey(game.id)');
    expect(menuScene).toContain('gameIconTextureKey');
  });
});

describe('4. pasek krainy rysuje się od nowa po zmianie szerokości', () => {
  it('setRect wywołuje rysowanie z zapamiętanymi liczbami', () => {
    expect(realmBarSource).toContain('this.counts = counts');
    expect(realmBarSource).toMatch(/this\.counts = counts;[\s\S]*this\.draw\(\)/);
    expect(realmBarSource).toMatch(/setRect[\s\S]*if \(this\.counts !== null\) this\.draw\(\)/);
  });
});

describe('5. wybór przystanku przy wielkim rekordzie', () => {
  it('przy rekordzie 100 pokazuje poziom 1 i 8 najgłębszych przystanków', () => {
    const mine = { ...createEmptyMineState(), deepestLevel: 100 };
    const starts = availableMineStarts(mine, MINE_DATA);
    expect(starts.length).toBe(21);
    const limited = limitMineStarts(starts);
    expect(limited).toEqual([1, 65, 70, 75, 80, 85, 90, 95, 100]);
  });

  it('nie ucina krótkiej listy ani nie gubi poziomu 1', () => {
    expect(limitMineStarts([1, 5, 10])).toEqual([1, 5, 10]);
    expect(limitMineStarts([5, 10, 15, 20, 25, 30, 35, 40, 45, 50])).toEqual([
      1,
      15,
      20,
      25,
      30,
      35,
      40,
      45,
      50,
    ]);
  });

  it('okienko z 9 przystankami mieści się w marginesach', () => {
    for (const width of [960, 1168, 1280]) {
      for (const [label, insets] of INSETS) {
        const layout = layoutMineStart(width, 540, insets, 9);
        expect(layout.stops).toHaveLength(9);
        expect(layout.panel.x).toBeGreaterThanOrEqual(insets.left);
        expect(layout.panel.y).toBeGreaterThanOrEqual(insets.top);
        expect(right(layout.panel)).toBeLessThanOrEqual(width - insets.right);
        expect(bottom(layout.panel)).toBeLessThanOrEqual(540 - insets.bottom);
        for (const r of [...layout.stops, layout.cancel, layout.title, layout.hint]) {
          expect(r.x, label).toBeGreaterThanOrEqual(layout.panel.x);
          expect(right(r), label).toBeLessThanOrEqual(right(layout.panel));
          expect(r.y, label).toBeGreaterThanOrEqual(layout.panel.y);
          expect(bottom(r), label).toBeLessThanOrEqual(bottom(layout.panel));
        }
        expect(intersects(layout.title, layout.hint)).toBe(false);
        expect(intersects(layout.title, layout.stops[0]!)).toBe(false);
        expect(intersects(layout.cancel, layout.stops[layout.stops.length - 1]!)).toBe(false);
      }
    }
  });
});

describe('6. podsumowanie: listy min. 5 wierszy i brak „Poziom: 1” bez rozbitej skały', () => {
  for (const width of [960, 1168, 1280]) {
    for (const [label, insets] of INSETS) {
      it(`min. 5 wierszy list (${String(width)} px, ${label})`, () => {
        const layout = layoutMineSummary(width, 540, insets);
        expect(layout.maxListLines).toBeGreaterThanOrEqual(5);
        expect(layout.advancedList.height).toBeGreaterThanOrEqual(5 * layout.listLineHeight);
        expect(layout.reviewList.height).toBeGreaterThanOrEqual(5 * layout.listLineHeight);
        expect(intersects(layout.stats, layout.advancedHeading)).toBe(false);
        expect(intersects(layout.realm, layout.reviewHeading)).toBe(false);
      });
    }
  }

  it('bez rozbitej skały nie pisze „Poziom: 1”', () => {
    const lines = mineSummaryLines({
      collapsed: false,
      reachedLevel: null,
      oreBanked: 0,
      newRecord: false,
      medalLabel: 'Brak medalu',
      goldWordsMissing: 0,
    });
    expect(lines.some((line) => line.includes('Poziom'))).toBe(false);
    expect(lines.some((line) => line.includes('Ruda'))).toBe(true);
  });

  it('po rozbiciu skał pokazuje poziom, a przy nowym rekordzie „Nowy rekord!”', () => {
    const lines = mineSummaryLines({
      collapsed: false,
      reachedLevel: 12,
      oreBanked: 30,
      newRecord: true,
      medalLabel: 'Brązowy medal',
      goldWordsMissing: 0,
    });
    expect(lines).toContain('Poziom: 12');
    expect(lines).toContain('Nowy rekord!');
    expect(lines.some((line) => line.includes('Brązowy medal'))).toBe(true);
  });
});

describe('7. rysy nie nachodzą na lampę i są większe; spadające kamienie', () => {
  for (const width of [960, 1168, 1280]) {
    for (const [label, insets] of INSETS) {
      it(`3 rysy poza lampą (${String(width)} px, ${label})`, () => {
        const layout = layoutMine(width, 540, insets, {
          rockCount: 4,
          hasTimeLimit: true,
          hasProximity: true,
          prompt: 'kurtka',
        });
        const marks = crackMarks(layout, 3);
        expect(marks).toHaveLength(3);
        for (const mark of marks) {
          expect(mark.width).toBeGreaterThanOrEqual(40);
          expect(mark.height).toBeGreaterThanOrEqual(24);
          expect(intersects(mark, layout.lamp)).toBe(false);
          expect(intersects(mark, layout.prompt)).toBe(false);
          expect(mark.x).toBeGreaterThanOrEqual(insets.left);
          expect(right(mark)).toBeLessThanOrEqual(width - insets.right);
        }
        for (let i = 0; i < marks.length; i += 1) {
          for (let j = i + 1; j < marks.length; j += 1) {
            expect(intersects(marks[i]!, marks[j]!)).toBe(false);
          }
        }
      });
    }
  }

  it('po trzecim pęknięciu scena gra spadające kamienie ok. 1 s, potem podsumowanie', () => {
    expect(mineScene).toContain('animateCollapse');
    expect(mineScene).toContain('COLLAPSE_FALL_MS');
    expect(mineScene).toContain('crackMarks(this.currentLayout, cracks)');
  });

  it('podpora stropu: 5 rysów i jedna z kanapki mieszczą się poza lampą (W-111, W-141)', () => {
    for (const width of [960, 1168, 1280]) {
      for (const [label, insets] of INSETS) {
        const layout = layoutMine(width, 540, insets, {
          rockCount: 4,
          hasTimeLimit: true,
          hasProximity: true,
          prompt: 'kurtka',
          maxCracks: 6,
        });
        const marks = crackMarks(layout, 6);
        expect(marks, label).toHaveLength(6);
        // Rysy stoją jedna obok drugiej, a nie po obu stronach belki (W-120).
        marks.slice(1).forEach((mark, index) => {
          expect(mark.y).toBe(marks[index]!.y);
          expect(mark.x - right(marks[index]!)).toBe(6);
        });
        for (const mark of marks) {
          expect(mark.width).toBe(40);
          expect(mark.height).toBe(28);
          expect(intersects(mark, layout.lamp)).toBe(false);
          expect(intersects(mark, layout.prompt)).toBe(false);
          expect(mark.x).toBeGreaterThanOrEqual(insets.left);
          expect(right(mark)).toBeLessThanOrEqual(width - insets.right);
        }
        for (let i = 0; i < marks.length; i += 1) {
          for (let j = i + 1; j < marks.length; j += 1) {
            expect(intersects(marks[i]!, marks[j]!), `${String(width)} ${label}`).toBe(false);
          }
        }
      }
    }
    const layout = layoutMine(960, 540, NO_SAFE_INSETS, {
      rockCount: 4,
      hasTimeLimit: true,
      hasProximity: true,
      prompt: 'kurtka',
      maxCracks: 6,
    });
    expect(crackMarks(layout, 99)).toHaveLength(6);
  });
});

describe('8. skały rysowane w kodzie (W-105)', () => {
  it('RockView używa tekstury skały w dokładnym rozmiarze, napis zostaje na ciemnym tle', () => {
    expect(mineScene).toContain('rockTexture(this.scene, this.width, this.height');
    expect(mineScene).toContain('fillStyle(0x14121f, 0.9)');
  });
});
