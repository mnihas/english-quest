import { beforeEach, describe, expect, it, vi } from 'vitest';
import { SchoolScene, type SchoolSceneData } from '../src/scenes/SchoolScene';
import { LESSONS, lessonStars } from '../src/systems/school';
import { POTATO_DATA, findPotato } from '../src/systems/potatoes';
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
// Rozmowa z Czekusiem jest losowa; tu nigdy jej nie ma.
vi.mock('../src/systems/potatoes', async (original) => ({
  ...(await original<typeof import('../src/systems/potatoes')>()),
  isPotatoJokeTime: () => joke.now,
}));
vi.mock('../src/ui/visitorDance', () => ({
  VisitorDance: class {
    maybeShow(): boolean {
      return false;
    }
  },
}));

const joke = vi.hoisted(() => ({ now: false }));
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
  game.tap(NEXT); // powitanie ziemniaka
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
    expect(first.findButton(DONE)?.isShown() ?? false).toBe(false);
    first.tap(NEXT); // nowa kartka
    expect(first.findButton(DONE)?.isShown()).toBe(true);
    expect(first.findButton(AGAIN)?.isShown() ?? false).toBe(false);
    const second = openLesson();
    play(second, 5);
    expect(second.findButton(AGAIN)?.isShown()).toBe(true);
  });

  it('ziemniak wita raz, a kartka jest tylko za lekcję bez pomyłki (W-202, W-203)', () => {
    const lesson = LESSONS.find((item) => item.id === 'demonstratives')!;
    const potato = findPotato('demonstratives');
    const game = openLesson();
    expect(game.shownTexts()).toContain(potato.hello.pl);
    game.tap(NEXT);
    lesson.steps.forEach(() => game.tap(NEXT));
    game.tap(lesson.tasks[0]!.options.find((option) => option !== lesson.tasks[0]!.word)!);
    lesson.tasks.forEach((task) => {
      game.tap(task.word);
      game.advance(1000);
      game.tap(NEXT);
    });
    expect(game.shownTexts()).not.toContain(potato.card.en);
    expect(lessonStars(loadSave().school, 'demonstratives')).toBe(0);
    expect(loadSave().keyBonuses).toEqual([]);
    expect(game.shownTexts()).toContain(text('keys.waits'));
    expect(game.findButton(AGAIN)?.isShown()).toBe(true);
    expect(game.findButton(DONE)?.isShown()).toBe(true);
    game.tap(DONE);

    const second = openLesson();
    play(second, 5);
    expect(loadSave().keyBonuses).toEqual(['3:mine', '3:harbour']);
    second.tap(NEXT);
    expect(second.shownTexts()).toContain(potato.card.en);
    expect(second.shownTexts()).toContain(text('potatoes.new'));
    expect(second.findButton(DONE)?.isShown()).toBe(true);
  });

  it('Czekuś zagaduje ziemniaka najwyżej raz, a potem zaczyna się lekcja (W-203)', () => {
    joke.now = true;
    const game = openLesson();
    joke.now = true;
    game.tap(NEXT);
    game.advance(5000);
    const replies = POTATO_DATA.replies.map((line) => line.pl);
    expect(game.shownTexts().some((shown) => replies.includes(shown))).toBe(true);
    game.tap(NEXT);
    expect(game.shownTexts().some((shown) => replies.includes(shown))).toBe(false);
    joke.now = false;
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
