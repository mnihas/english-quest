import { describe, expect, it } from 'vitest';
import { GAMES } from '../src/systems/gameData';
import { INTRO_STEPS, introScroll, layoutIntro } from '../src/systems/intro';
import { bottom, intersects, right } from '../src/systems/layout';
import { layoutMenu } from '../src/systems/menuLayout';
import { SAVE_KEY, createEmptySave, loadSave } from '../src/systems/save';

function load(value: unknown): ReturnType<typeof loadSave> {
  const raw = value === null ? null : JSON.stringify(value);
  return loadSave({ getItem: (key) => (key === SAVE_KEY ? raw : null), setItem: () => undefined });
}

describe('wprowadzenie z Czekusiem (W-199)', () => {
  it('najpierw pokazuje Szkołę, a dopiero potem grę', () => {
    const places = INTRO_STEPS.map(({ target }) => (typeof target === 'number' ? GAMES[target]!.id : target));
    expect(places).toEqual([null, null, 'chapter', 'school', 'harbour', null]);
    for (const { line: said } of INTRO_STEPS) {
      for (const line of [said.pl, said.en]) {
        expect(line.length).toBeGreaterThan(0);
        // Dłuższe zdanie nie zmieści się w czterech wierszach dymka.
        expect(line.length).toBeLessThanOrEqual(80);
      }
    }
  });

  for (const [width, height, side] of [[960, 540, 0], [1168, 540, 50], [960, 720, 0], [1300, 540, 60]] as const) {
    it(`Czekuś, dymek i przyciski nie zasłaniają pokazywanego miejsca (${String(width)}×${String(height)})`, () => {
      const insets = { top: 0, bottom: 20, left: side, right: side };
      const menu = layoutMenu(width, height, insets, GAMES.length);
      for (const step of INTRO_STEPS) {
        const l = layoutIntro(step, menu, introScroll(step, menu));
        const parts = [l.dancer, l.bubble, l.skip, l.next];
        parts.forEach((part, index) => {
          expect(part.x).toBeGreaterThanOrEqual(menu.safeLeft);
          expect(right(part)).toBeLessThanOrEqual(menu.safeRight);
          expect(bottom(part)).toBeLessThanOrEqual(menu.version.y);
          if (l.hole !== null) expect(intersects(part, l.hole)).toBe(false);
          for (const other of parts.slice(index + 1)) expect(intersects(part, other)).toBe(false);
        });
        expect(Math.min(l.skip.width, l.skip.height, l.next.width, l.next.height)).toBeGreaterThanOrEqual(44);
      }
    });
  }

  it('widzi je tylko nowy gracz i ten, kto go nie skończył', () => {
    const { introSeen: _seen, ...old } = createEmptySave();
    const word = { streak: 1, lastWrong: false, stage: 'known', stageDate: null, games: ['arena'], wrongDate: null };
    expect(load(null).introSeen).toBe(false);
    expect(load(old).introSeen).toBe(false);
    expect(load({ ...old, words: { jacket: word } }).introSeen).toBe(true);
    expect(load({ ...old, words: { jacket: word }, introSeen: false }).introSeen).toBe(false);
    expect(load({ ...old, introSeen: true }).introSeen).toBe(true);
  });
});
