import { beforeEach, describe, expect, it, vi } from 'vitest';
import { HarbourScene } from '../src/scenes/HarbourScene';
import type { HarbourRound, ReelState } from '../src/systems/harbour';
import { legendProgress } from '../src/systems/legends';
import { createEmptySave, loadSave, writeSave } from '../src/systems/save';
import { getChapter, resetSettings } from '../src/systems/settings';
import { text } from '../src/systems/texts';
import type { FakeScene } from './fakePhaser';

vi.mock('phaser', async () => await import('./fakePhaser'));
vi.mock('../src/ui/harbourBackdrop', () => ({
  HarbourBackdrop: class {
    layout(): void {}
    update(): void {}
  },
}));
vi.mock('../src/ui/safeArea', () => ({
  readSafeAreaInsets: () => ({ left: 0, right: 0, top: 0, bottom: 0 }),
}));
vi.mock('../src/ui/visitor', () => ({ Visitor: { maybe: () => null } }));
vi.mock('../src/ui/visitorVoice', () => ({
  preloadVisitorVoice: () => undefined,
  VisitorVoice: class {
    say(): void {}
    stop(): void {}
  },
}));
vi.mock('../src/ui/visitorDance', () => ({
  VisitorDance: class {
    maybeShow(): boolean {
      return false;
    }
    isOpen(): boolean {
      return false;
    }
  },
}));

/** Prywatny stan sceny, którym test kieruje zamiast palca w holu. */
interface Inside {
  create: () => void;
  update: (time: number, delta: number) => void;
  phase: string;
  hook: { round: HarbourRound } | null;
  reel: ReelState | null;
  pickFish: (index: number) => void;
}
type Played = FakeScene & Inside;

const NEXT = text('harbour.next');
const HUNT = text('harbour.legend.hunt');

/** Dotyka złotego przycisku: napis i pole dotyku leżą osobno, więc szuka pola pod napisem. */
function tapGold(game: Played, label: string): boolean {
  const { list } = game.children;
  const at = list.find((item) => item.text === label && item.isShown());
  const zone = list.find(
    (item) =>
      at !== undefined &&
      item.input !== null &&
      item.width > 0 &&
      at.x > item.x &&
      at.x < item.x + item.width &&
      at.y > item.y &&
      at.y < item.y + item.height,
  );
  if (zone === undefined) return false;
  game.press(zone);
  return true;
}

function step(game: Played, ms = 3000): void {
  game.advance(ms);
  game.update(game.time.now, 16);
}

function open(): Played {
  const game = new HarbourScene() as unknown as Played;
  Object.assign(game.input, { manager: { pointers: [] } });
  game.create();
  step(game);
  return game;
}

/** Odpowiada i kończy hol wygraną albo przegraną. */
function answer(game: Played, right: boolean, won = true): void {
  const { correct, options } = game.hook!.round;
  game.pickFish(right ? correct : (correct + 1) % options.length);
  if (right) {
    game.reel = { ...game.reel!, seconds: 1, progress: won ? 1 : 0, field: 0.5, fish: won ? 0.5 : 5, fishTarget: won ? 0.5 : 5, nextMove: 99 };
  }
  step(game);
}

describe('wielki połów w przystani (W-195)', () => {
  beforeEach(() => {
    resetSettings(null);
    const stored = new Map<string, string>();
    vi.stubGlobal('localStorage', {
      getItem: (key: string) => stored.get(key) ?? null,
      setItem: (key: string, value: string) => stored.set(key, value),
      removeItem: (key: string) => stored.delete(key),
    });
    vi.stubGlobal('document', { hidden: false });
    writeSave({ ...createEmptySave(), legends: { open: [3], caught: [] } });
  });

  it('bez otwartej ryby nie ma przycisku połowu', () => {
    writeSave(createEmptySave());
    expect(tapGold(open(), HUNT)).toBe(false);
  });

  it('trzy wygrane części kończą zestaw i prowadzą do następnego', () => {
    const game = open();
    expect(tapGold(game, HUNT)).toBe(true);
    step(game);
    answer(game, false);
    expect(game.phase).toBe('result');
    for (let part = 1; part <= 3; part += 1) {
      expect(loadSave().legends.caught).toEqual([]);
      tapGold(game, NEXT);
      step(game);
      answer(game, true);
    }
    expect(game.phase).toBe('farewell');
    expect(loadSave().legends.caught).toEqual([3]);
    tapGold(game, NEXT);
    step(game);
    expect(game.phase).toBe('postcard');
    tapGold(game, text('harbour.legend.nextSet', { name: text('chapter.name.4') }));
    expect(getChapter()).toBe(4);
    expect(game.startedScene).toBe('Menu');
  });

  it('ucieczka wraca na pomost, a ryba dalej bierze', () => {
    const game = open();
    tapGold(game, HUNT);
    step(game);
    answer(game, true, false);
    tapGold(game, NEXT);
    step(game);
    expect(game.phase).toBe('pier');
    expect(legendProgress(loadSave(), 3).state).toBe('ready');
    expect(tapGold(game, HUNT)).toBe(true);
  });
});
