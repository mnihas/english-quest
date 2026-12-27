import { beforeEach, describe, expect, it, vi } from 'vitest';
import { SchoolScene, type SchoolSceneData } from '../src/scenes/SchoolScene';
import { LESSONS } from '../src/systems/school';
import { playLog } from '../src/systems/playLog';
import { createEmptySave, loadSave, writeSave } from '../src/systems/save';
import { resetSettings } from '../src/systems/settings';
import { text } from '../src/systems/texts';
import type { FakeScene } from './fakePhaser';

vi.mock('phaser', async () => await import('./fakePhaser'));
vi.mock('../src/ui/visitorPeek', () => ({
  VisitorPeek: class {
    maybeShow(): void {}
    leave(): void {}
  },
}));
vi.mock('../src/ui/visitorDance', () => ({
  VisitorDance: class {
    maybeShow(): boolean {
      return false;
    }
  },
}));

type Played = FakeScene & { create: (data: SchoolSceneData) => void };
const NEXT = text('mine.tutorial.next');
const SKIP = text('mine.lesson.skip');
const AGAIN = text('mine.lesson.again');
const DONE = text('mine.lesson.done');

function openLesson(): Played {
  const game = new SchoolScene() as unknown as Played;
  game.create({ lessonId: 'demonstratives' });
  return game;
}

/** Przechodzi scenki i podaną liczbę zadań. */
function play(game: Played, tasks: number): void {
  const lesson = LESSONS.find((item) => item.id === 'demonstratives')!;
  lesson.steps.forEach(() => game.tap(NEXT));
  lesson.tasks.slice(0, tasks).forEach((task) => {
    game.tap(task.word);
    game.advance(1000);
    if (task !== lesson.tasks.at(-1) || tasks === lesson.tasks.length) game.tap(NEXT);
  });
}

describe('klucz tylko za ukończoną lekcję (W-184, W-186)', () => {
  beforeEach(() => {
    resetSettings(null);
    const stored = new Map<string, string>();
    vi.stubGlobal('localStorage', {
      getItem: (key: string) => stored.get(key) ?? null,
      setItem: (key: string, value: string) => stored.set(key, value),
      removeItem: (key: string) => stored.delete(key),
    });
    writeSave(createEmptySave());
  });

  it('„Pomiń” na początku i po czterech z pięciu zadań nie daje klucza', () => {
    for (const tasks of [0, 4]) {
      const game = openLesson();
      if (tasks > 0) play(game, tasks);
      expect(game.tap(SKIP)).toBe(true);
      expect(loadSave().school.lessons).toEqual({});
      expect(loadSave().keyBonuses).toEqual([]);
    }
  });

  it('po zdobyciu klucza zostaje samo „Gotowe”, a przy powtórce jest też „Jeszcze raz”', () => {
    const first = openLesson();
    play(first, 5);
    expect(loadSave().keyBonuses).toEqual(['3:mine', '3:harbour']);
    expect(first.findButton(DONE)?.isShown()).toBe(true);
    expect(first.findButton(AGAIN)?.isShown() ?? false).toBe(false);
    const second = openLesson();
    play(second, 5);
    expect(second.findButton(AGAIN)?.isShown()).toBe(true);
  });

  it('licznik widzi lekcję ukończoną, powtórzoną i pominiętą (W-192)', () => {
    const counts = () => ({ ...Object.values(playLog.days()).at(-1)!.school! });
    openLesson().tap(SKIP);
    const before = counts();
    const game = openLesson();
    play(game, 5);
    openLesson().tap(SKIP);
    const after = counts();
    expect(after.starts - before.starts).toBe(2);
    expect(after.ends - before.ends).toBe(1);
    expect(after.again - before.again).toBe(1);
  });
});
