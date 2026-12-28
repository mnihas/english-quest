import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type Phaser from 'phaser';
import { MineScene } from '../src/scenes/MineScene';
import { DEFAULT_CHAPTER } from '../src/systems/chapters';
import type { MineRock, MineRun } from '../src/systems/mine';
import { MINE_DATA } from '../src/systems/gameData';
import { mineTutorialPageText } from '../src/systems/mineTutorial';
import { createEmptySave, loadSave, writeSave, type SaveData } from '../src/systems/save';
import { resetSettings } from '../src/systems/settings';
import { DEMONSTRATIVES_LESSON, createEmptySchoolSave, finishLesson } from '../src/systems/school';
import { isMuted } from '../src/systems/sfx';
import { text } from '../src/systems/texts';
import { COLLAPSE_FALL_MS, HIT_FOLLOWUP_MS, HIT_SPEECH_DELAY_MS } from '../src/systems/timing';
import { mineWithUpgrades } from '../src/systems/workshop';
import { workshopArtTexture } from '../src/ui/workshopArtTextures';
import { findGoal } from '../src/systems/visitorFinds';
import type { FakeObject, FakeScene } from './fakePhaser';

vi.mock('phaser', async () => await import('./fakePhaser'));
/** Czekuś losuje z zegara, więc tu tylko liczymy, ile razy gra go zaprasza. */
const peek = vi.hoisted(() => ({
  invited: 0,
  dances: 0,
  /** Gdy Czekuś jedzie windą, wyprawa czeka na wywołanie `arrive`. */
  inLift: false,
  rides: 0,
  arrive: (): void => {},
}));
vi.mock('../src/ui/visitorPeek', () => ({
  VisitorPeek: class {
    maybeShow(): void {
      peek.invited += 1;
    }
    leave(): void {}
  },
}));
vi.mock('../src/ui/visitorLift', () => ({
  VisitorLift: class {
    ride(_hat: string, onArrive: () => void): void {
      peek.rides += 1;
      if (peek.inLift) peek.arrive = onArrive;
      else onArrive();
    }
  },
}));
vi.mock('../src/ui/visitorDance', () => ({
  VisitorDance: class {
    maybeShow(): boolean {
      peek.dances += 1;
      return false;
    }
    isOpen(): boolean {
      return false;
    }
  },
}));

/** Kopalnia uruchomiona na zastępniku Phasera; `run` pozwala znać dobrą odpowiedź. */
type PlayedMine = FakeScene & { create: () => void; readonly run: MineRun | null };

const page = { hidden: false };
const spoken: Array<{ text: string; onend?: () => void }> = [];

const LEVEL_1 = text('mine.start.level', { n: 1 });
const ELEVATOR = text('mine.elevator');
const LEAVE = text('mine.lift.leave');
const HOW_TO = text('mine.tutorial.button');
const WORKSHOP = text('mine.workshop.title');
const AGAIN = text('mine.summary.again');
const CRACKS = (n: number, max = 3): string => text('mine.cracks', { n, max });

/** Zapis gracza, który zna już samouczek. */
function playerSave(change: Partial<SaveData> = {}): SaveData {
  return { ...createEmptySave(), mineTutorialSeen: true, ...change };
}

function mineSave(change: Partial<SaveData['mine']>, deepestLevel = 0): SaveData['mine'] {
  const empty = createEmptySave().mine;
  return {
    ...empty,
    ...change,
    chapters: { [String(DEFAULT_CHAPTER)]: { deepestLevel, stops: [5, 10], bestMedal: 'none' } },
  };
}

function openMine(save: SaveData = playerSave()): PlayedMine {
  writeSave(save);
  const game = new MineScene() as unknown as PlayedMine;
  game.create();
  return game;
}

/** Wchodzi do kopalni i czeka, aż skały zaczną przyjmować dotknięcia. */
function startMine(save?: SaveData, level = 1): PlayedMine {
  const game = openMine(save);
  game.advance(400);
  game.tap(text('mine.start.level', { n: level }));
  game.advance(400);
  return game;
}

function rock(game: PlayedMine, matches: (item: MineRock) => boolean): FakeObject {
  const found = game.run?.round?.rocks.find(matches);
  const button = found === undefined ? null : game.findButton(found.label);
  if (button === null) throw new Error('Nie ma takiej skały');
  return button;
}
const goodRock = (game: PlayedMine): FakeObject => rock(game, (item) => item.correct);
const badRock = (game: PlayedMine): FakeObject => rock(game, (item) => !item.correct);
const label = (button: FakeObject): string =>
  button.list.find((child) => child.text !== '')?.text ?? '';

/** Pudło i czekanie, aż zniknie okienko z dobrą parą słów. */
function miss(game: PlayedMine): void {
  game.tap(label(badRock(game)));
  game.advance(2500);
}

/** Dobra skała; na złotej żyle także uderzenie (W-196). */
function hit(game: PlayedMine): void {
  game.tap(label(goodRock(game)));
  game.advance(400);
  if (!game.shownTexts().includes(text('mine.strike.title'))) return;
  strikeVein(game);
  game.advance(400);
}

/** Przyciemnione tło okienka uderzenia łapie dotknięcie w dowolnym miejscu. */
function tapScreen(game: PlayedMine): void {
  game.press(game.children.list.find((item) => item.depth === 900 && item.input?.enabled === true)!);
}

/** Uderza w złotą żyłę i czeka na następne słowo. */
function strikeVein(game: PlayedMine): void {
  const level = game.run!.level;
  tapScreen(game);
  while (game.run!.level === level) game.advance(10);
}

/** Winda i potwierdzenie „Wracam z rudą” (W-187). */
function rideUp(game: PlayedMine): void {
  game.tap(ELEVATOR);
  game.tap(LEAVE);
}

const days = (): number => Object.values(loadSave().days).reduce((sum, n) => sum + n, 0);
const isGreen = (button: FakeObject | null): boolean =>
  button?.list.some((child) => child.fills.includes(0x1f6b3d)) ?? false;

/** Długość świecącej części paska lampy. */
function lampWidth(game: PlayedMine): number {
  const bar = game.children.list.find((item) => item.fills.includes(0x1b1730) && item.depth === 8);
  return bar?.rects[1]?.width ?? 0;
}

beforeEach(() => {
  resetSettings(null);
  page.hidden = false;
  spoken.length = 0;
  peek.invited = 0;
  peek.dances = 0;
  peek.inLift = false;
  peek.rides = 0;
  const stored = new Map<string, string>();
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => stored.get(key) ?? null,
    setItem: (key: string, value: string) => stored.set(key, value),
    removeItem: (key: string) => stored.delete(key),
  });
  vi.stubGlobal('window', { location: { search: '?seed=5' }, devicePixelRatio: 1 });
  vi.stubGlobal(
    'document',
    Object.assign(page, {
      createElement: () => ({ setAttribute: () => {}, style: {}, remove: () => {} }),
      body: { appendChild: () => {} },
    }),
  );
  vi.stubGlobal('getComputedStyle', () => ({}));
});
afterEach(() => vi.unstubAllGlobals());

/** Włącza mowę przeglądarki, która kończy zdanie dopiero po `onend`. */
function withSpeech(): void {
  class Utterance {
    constructor(readonly text: string) {}
  }
  vi.stubGlobal('SpeechSynthesisUtterance', Utterance);
  Object.assign(window, {
    speechSynthesis: {
      speaking: false,
      getVoices: () => [],
      speak: (utterance: Utterance) => spoken.push(utterance),
      cancel: () => {},
    },
  });
}

describe('kopalnia: okienko startu (W-95)', () => {
  it('przyjmuje dotknięcia dopiero po 400 ms', () => {
    const game = openMine();
    game.advance(390);
    game.tap(LEVEL_1);
    game.tap(text('mine.start.cancel'));
    expect(game.run).toBeNull();
    expect(game.startedScene).toBeNull();
    game.advance(10);
    game.tap(LEVEL_1);
    expect(game.run?.level).toBe(1);
    expect(game.findButton(LEVEL_1)).toBeNull();
  });

  it('„Anuluj” wraca do menu, a wybrany przystanek zaczyna tam wyprawę', () => {
    const cancelled = openMine();
    cancelled.advance(400);
    cancelled.tap(text('mine.start.cancel'));
    expect(cancelled.startedScene).toBe('Menu');

    const game = startMine(playerSave({ mine: mineSave({}, 12) }), 10);
    expect(game.run?.level).toBe(10);
  });
});

describe('kopalnia: skały i winda (W-94)', () => {
  it('nowe skały przyjmują dotknięcia dopiero po 350 ms', () => {
    const game = openMine();
    game.advance(400);
    game.tap(LEVEL_1);
    game.advance(340);
    game.press(goodRock(game));
    game.tap(ELEVATOR);
    expect(game.run?.level).toBe(1);
    expect(game.shownTexts()).not.toContain(AGAIN);
    game.advance(10);
    game.press(goodRock(game));
    expect(game.run?.level).toBe(2);
  });

  it('podwójne dotknięcie liczy jedną odpowiedź', () => {
    const game = startMine();
    const wrong = badRock(game);
    game.press(wrong);
    game.press(wrong);
    game.press(goodRock(game));
    expect(game.run?.cracks).toBe(1);
    expect(game.shownTexts()).toContain(CRACKS(1));
    expect(days()).toBe(0);
  });

  it('dobra skała gra uderzenie od razu, a „correct” 120 ms później (W-107)', () => {
    expect(HIT_FOLLOWUP_MS).toBe(120);
    const game = startMine();
    game.press(goodRock(game));
    expect(game.played).toEqual(['sfx-hit']);
    game.advance(110);
    expect(game.played).toEqual(['sfx-hit']);
    game.advance(10);
    expect(game.played).toEqual(['sfx-hit', 'sfx-correct']);
  });

  it('zła skała gra głuche uderzenie i „wrong”, trzęsie ekranem i pokazuje dobrą parę', () => {
    const game = startMine();
    const { prompt, answer } = game.run!.round!;
    game.press(badRock(game));
    expect(game.played).toEqual(['sfx-hitDull']);
    expect(game.shakes).toBe(1);
    const pair = text('battle.missPair', { pl: prompt, en: answer });
    expect(game.shownTexts()).toContain(pair);
    game.advance(1900);
    expect(game.shownTexts()).toContain(pair);
    game.advance(200);
    expect(game.shownTexts()).not.toContain(pair);
    expect(game.played).toEqual(['sfx-hitDull', 'sfx-wrong']);
  });

  it('po trzecim pudle przez 1 s spadają kamienie, a potem jest podsumowanie', () => {
    const game = startMine();
    miss(game);
    miss(game);
    const before = game.children.list.length;
    game.tap(label(badRock(game)));
    game.advance(2000);
    expect(game.children.list.length).toBeGreaterThan(before + 10);
    expect(game.shownTexts()).not.toContain(AGAIN);
    game.advance(COLLAPSE_FALL_MS - 20);
    expect(game.shownTexts()).not.toContain(AGAIN);
    game.advance(20);
    expect(game.shownTexts()).toContain(AGAIN);
    expect(game.shownTexts().join('\n')).toContain(text('mine.summary.collapsed'));
    expect(game.children.list.length).toBeLessThanOrEqual(before);
  });

  it('wygląd skał nie zdradza dobrej odpowiedzi, a pole dotyku pasuje do skały', () => {
    const game = startMine();
    const looks = game.run!.round!.rocks.map((item, index) => {
      const button = rock(game, (other) => other === item);
      expect(button.input?.hitArea).toMatchObject({
        x: button.width / 2,
        y: button.height / 2,
        width: button.width,
        height: button.height,
      });
      const key = button.list[0]!.texture.key;
      expect(key).toMatch(/^mine-rock-1-/);
      // Napis leży na ciemnej tabliczce.
      expect(button.list[1]!.fills).toEqual([0x14121f]);
      return key.replace(`-ore-${String(index)}-`, '-ore-');
    });
    expect(new Set(looks).size).toBe(1);
  });
});

describe('kopalnia: wymowa (W-107, W-120)', () => {
  it('nowe słowo i nowy poziom pojawiają się dopiero po wymowie', () => {
    withSpeech();
    const game = startMine();
    const { prompt, answer } = game.run!.round!;
    game.press(goodRock(game));
    game.advance(HIT_SPEECH_DELAY_MS - 10);
    expect(spoken).toHaveLength(0);
    game.advance(10);
    expect(spoken.map((item) => item.text)).toEqual([answer]);
    game.advance(500);
    expect(game.run?.level).toBe(1);
    expect(game.shownTexts()).toContain(prompt);
    // W czasie wymowy winda nie działa, a kolejne dotknięcia się nie liczą.
    expect(game.tap(ELEVATOR)).toBe(false);
    game.press(goodRock(game));
    spoken[0]!.onend?.();
    game.advance(400);
    expect(game.run?.level).toBe(2);
    expect(spoken).toHaveLength(1);
    expect(days()).toBe(1);
  });

  it('po wyjściu ze sceny spóźniona wymowa niczego nie zmienia', () => {
    withSpeech();
    const game = startMine();
    game.press(goodRock(game));
    game.advance(300);
    game.events.emit('shutdown');
    spoken[0]!.onend?.();
    game.advance(1000);
    expect(game.run?.level).toBe(1);
  });
});

describe('kopalnia: uderzenie w złotą żyłę (W-196)', () => {
  const TITLE = text('mine.strike.title');
  const golden = (finds: Partial<SaveData['visitor']> = {}): PlayedMine =>
    startMine(
      playerSave({ mine: mineSave({}, 12), visitor: { ...createEmptySave().visitor, ...finds } }),
      5,
    );
  const { sweepMs } = MINE_DATA.strike;

  it('zwykła skała nie otwiera okienka, a złota tak, i wyprawa czeka na gracza', () => {
    const plain = startMine();
    hit(plain);
    expect(plain.shownTexts()).not.toContain(TITLE);

    const game = golden();
    game.press(goodRock(game));
    expect(game.shownTexts()).toContain(TITLE);
    expect(game.run?.level).toBe(5);
    expect(game.tap(ELEVATOR)).toBe(false);
    game.advance(30_000);
    expect(game.shownTexts()).toContain(TITLE);
  });

  it('zielone pole zbliża do zguby, a ruda ze złotej żyły się nie zmienia', () => {
    const game = golden();
    game.press(goodRock(game));
    // Za wczesne dotknięcie się nie liczy.
    game.advance(100);
    tapScreen(game);
    game.advance(sweepMs * 0.4 - 100);
    tapScreen(game);
    tapScreen(game);
    expect(game.shownTexts()).toContain(text('mine.strike.good'));
    expect(loadSave().visitor).toMatchObject({ finds: [], dug: 1 });
    game.advance(1100);
    expect(game.shownTexts()).not.toContain(TITLE);
    expect(game.run).toMatchObject({ level: 6, ore: 15 });
  });

  it('odkopana zguba pokazuje nazwę w obu językach i jest od razu w zapisie', () => {
    const game = golden();
    game.press(goodRock(game));
    game.advance(sweepMs / 2);
    tapScreen(game);
    expect(game.shownTexts()).toContain(text('mine.strike.found'));
    expect(game.shownTexts()).toContain('Skarpetka = Sock');
    expect(loadSave().visitor).toMatchObject({ finds: ['sock'], dug: 0 });
    // Zguba zajmuje całe okienko (W-198).
    expect(game.shownTexts()).not.toContain(TITLE);
    expect(game.shownTexts()).not.toContain(text('mine.strike.hint'));
    game.advance(2900);
    expect(game.run?.level).toBe(5);
    game.advance(300);
    expect(game.run?.level).toBe(6);
    expect(game.shownTexts()).not.toContain('Skarpetka = Sock');
  });

  it('gdy brakuje utrwalonych słówek, wraca stara zguba i gra mówi, ile ich zostało', () => {
    const game = golden({ finds: ['sock', 'umbrella'] });
    game.press(goodRock(game));
    game.advance(sweepMs / 2);
    tapScreen(game);
    const { words } = findGoal(loadSave(), DEFAULT_CHAPTER);
    expect(words).toBeGreaterThan(0);
    const shown = game.shownTexts();
    expect(shown).toContain(text('mine.strike.again'));
    expect(shown.join()).toContain(text('mine.strike.locked', { n: words }));
    expect(loadSave().visitor.finds).toEqual(['sock', 'umbrella']);
    // Na przeczytanie podpowiedzi jest więcej czasu.
    game.advance(3400);
    expect(game.run?.level).toBe(5);
    game.advance(200);
    expect(game.run?.level).toBe(6);
  });

  it('pudło nic nie zabiera, a w tle znacznik stoi', () => {
    const game = golden({ dug: 1 });
    game.press(goodRock(game));
    game.advance(400);
    page.hidden = true;
    game.advance(sweepMs / 2 - 400);
    page.hidden = false;
    // Znacznik został przy 400 ms, więc jeszcze jest za wcześnie.
    tapScreen(game);
    expect(game.shownTexts()).toContain(text('mine.strike.miss'));
    expect(loadSave().visitor).toMatchObject({ finds: [], dug: 1 });
    game.advance(1100);
    expect(game.run).toMatchObject({ level: 6, ore: 15, cracks: 0 });
  });
});

describe('kopalnia: zapis (W-95, W-96)', () => {
  it('każda odpowiedź zapisuje się od razu, a dobra liczy się do dnia (W-110)', () => {
    const game = startMine();
    const first = game.run!.round!.wordId!;
    game.press(goodRock(game));
    expect(loadSave().words[first]).toMatchObject({ streak: 1, lastWrong: false, games: ['mine'] });
    expect(days()).toBe(1);
    game.advance(400);
    const second = game.run!.round!.wordId!;
    game.press(badRock(game));
    expect(loadSave().words[second]).toMatchObject({ streak: 0, lastWrong: true });
    expect(days()).toBe(1);
  });

  it('winda dodaje rudę tylko raz i pokazuje podsumowanie', () => {
    const game = startMine();
    hit(game);
    hit(game);
    const ore = game.run!.ore;
    expect(ore).toBeGreaterThan(0);
    const elevator = game.findButton(ELEVATOR)!;
    game.press(elevator);
    const leave = game.findButton(LEAVE)!;
    game.press(leave);
    const banked = loadSave().mine.ore;
    expect(banked).toBeGreaterThanOrEqual(ore);
    game.press(leave);
    game.press(elevator);
    game.advance(1000);
    expect(loadSave().mine.ore).toBe(banked);
    expect(game.shownTexts().join('\n')).toContain(text('mine.summary.ore', { n: ore }));
  });

  it('podsumowanie pokazuje słowa do powtórki i ucina zbyt długą listę', () => {
    const game = startMine();
    const { prompt, answer } = game.run!.round!;
    miss(game);
    for (let count = 0; count < 12; count += 1) hit(game);
    rideUp(game);
    expect(game.shownTexts()).toContain(`${answer} = ${prompt}`);
    expect(game.shownTexts().join('\n')).toMatch(/^\+\d+$/m);
    expect(game.shownTexts().join('\n')).toMatch(/osiągnięci/i);
  });

  it('przyciski podsumowania działają dopiero po 400 ms', () => {
    const game = startMine();
    rideUp(game);
    game.advance(390);
    game.tap(AGAIN);
    game.tap(text('mine.summary.back'));
    expect(game.shownTexts()).toContain(AGAIN);
    expect(game.startedScene).toBeNull();
    game.advance(10);
    game.tap(AGAIN);
    expect(game.shownTexts()).not.toContain(AGAIN);
    expect(game.run?.status).toBe('active');
    game.advance(400);
    rideUp(game);
    game.advance(400);
    game.tap(text('mine.summary.back'));
    expect(game.startedScene).toBe('Menu');
  });

  it('kanapka znika z zapisu i daje jedno pęknięcie więcej tylko na tę wyprawę (W-141)', () => {
    const { harbour } = createEmptySave();
    const save = playerSave({
      harbour: { ...harbour, meals: { ...harbour.meals, sandwich: true } },
    });
    const game = startMine(save);
    expect(loadSave().harbour.meals.sandwich).toBe(false);
    expect(game.shownTexts()).toContain(CRACKS(0, 4));
    rideUp(game);
    game.advance(400);
    game.tap(AGAIN);
    expect(game.shownTexts()).toContain(CRACKS(0, 3));
  });
});

describe('kopalnia: pytanie przed powrotem windą (W-187)', () => {
  const STAY = text('mine.lift.stay');

  it('„Kop dalej” wraca do tego samego pytania i niczego nie zapisuje', () => {
    const game = startMine();
    hit(game);
    const before = game.run;
    game.tap(ELEVATOR);
    expect(game.shownTexts()).toContain(text('mine.lift.body', { n: before!.ore }));
    game.tap(label(goodRock(game)));
    expect(game.run).toBe(before);

    game.tap(STAY);
    expect(game.shownTexts()).not.toContain(text('mine.lift.title'));
    expect(game.shownTexts()).not.toContain(AGAIN);
    expect(game.run).toBe(before);
    expect(loadSave().mine.ore).toBe(0);

    game.advance(350);
    hit(game);
    expect(game.run?.level).toBe(before!.level + 1);
  });

  it('„Wracam z rudą” kończy wyprawę z całą rudą', () => {
    const game = startMine();
    hit(game);
    const { ore } = game.run!;
    rideUp(game);
    expect(game.shownTexts()).toContain(AGAIN);
    expect(game.run?.status).toBe('elevator');
    expect(loadSave().mine.ore).toBeGreaterThanOrEqual(ore);
  });

  it('lampa nie gaśnie, gdy okienko jest otwarte', () => {
    const game = startMine(playerSave({ mine: mineSave({}, 15) }), 15);
    game.tap(ELEVATOR);
    const width = lampWidth(game);
    game.advance(20000);
    expect(lampWidth(game)).toBe(width);
    expect(game.run?.cracks).toBe(0);
  });
});

describe('kopalnia: lampa (W-94)', () => {
  const deep = (): PlayedMine => startMine(playerSave({ mine: mineSave({}, 12) }), 10);
  /** Pierwszy poziom z lampą to 11. */
  function litMine(): PlayedMine {
    const game = deep();
    hit(game);
    expect(game.run?.round?.timeLimitSeconds).toBe(10);
    return game;
  }

  it('gaśnie jak zła skała i mówi, że zgasła', () => {
    const game = litMine();
    game.played.length = 0;
    game.advance(9000);
    expect(game.run?.cracks).toBe(0);
    game.advance(1000);
    expect(game.run?.cracks).toBe(1);
    expect(game.shownTexts()).toContain(text('mine.lampOut'));
    expect(game.played).toEqual(['sfx-wrong']);
  });

  it('czeka 350 ms po nowym pytaniu, a w tle stoi', () => {
    const game = deep();
    game.press(goodRock(game));
    game.advance(400);
    strikeVein(game);
    const full = lampWidth(game);
    expect(full).toBeGreaterThan(0);
    game.advance(340);
    expect(lampWidth(game)).toBe(full);
    game.advance(500);
    const burning = lampWidth(game);
    expect(burning).toBeLessThan(full);
    page.hidden = true;
    game.advance(20000);
    expect(lampWidth(game)).toBe(burning);
    page.hidden = false;
    game.advance(100);
    expect(lampWidth(game)).toBeLessThan(burning);
  });

  it('stoi przy otwartym samouczku, a wyprawa wraca z tym samym pytaniem po 350 ms (W-106)', () => {
    const game = litMine();
    game.advance(1000);
    const round = game.run!.round!;
    const burning = lampWidth(game);
    const rocks = [goodRock(game), badRock(game)];
    const elevator = game.findButton(ELEVATOR)!;
    game.tap('?');
    game.advance(20000);
    expect(lampWidth(game)).toBe(burning);
    for (const button of [...rocks, elevator]) game.press(button);
    expect(game.tap(ELEVATOR)).toBe(false);

    game.tap(text('mine.tutorial.close'));
    expect(game.run?.round).toBe(round);
    expect(game.run?.cracks).toBe(0);
    game.press(rocks[0]!);
    expect(game.run?.round).toBe(round);
    game.advance(340);
    expect(lampWidth(game)).toBe(burning);
    game.advance(20);
    expect(lampWidth(game)).toBeLessThan(burning);
    game.press(rocks[0]!);
    expect(game.run?.level).toBe(12);
  });
});

describe('kopalnia: Czekuś (W-169)', () => {
  it('zagląda po dobrej odpowiedzi, ale nie wtedy, gdy pali się lampa', () => {
    hit(startMine());
    expect(peek.invited).toBe(1);
    const game = startMine(playerSave({ mine: mineSave({}, 12) }), 10);
    hit(game);
    expect(game.run?.level).toBe(11);
    expect(peek.invited).toBe(1);
  });

  it('może zatańczyć po powrocie windą, ale nie po zawale (W-175)', () => {
    const lost = startMine();
    for (let i = 0; i < 3; i += 1) miss(lost);
    lost.advance(COLLAPSE_FALL_MS + 1000);
    expect(lost.shownTexts().join('\n')).toContain(text('mine.summary.collapsed'));
    expect(peek.dances).toBe(0);
    const game = startMine();
    hit(game);
    rideUp(game);
    expect(peek.dances).toBe(1);
  });

  it('po powrocie windą dostaje grzyba, a po zawale nic (W-201)', () => {
    const lost = startMine();
    for (let i = 0; i < 3; i += 1) miss(lost);
    lost.advance(COLLAPSE_FALL_MS + 1000);
    expect(loadSave().visitor.meal.bites).toBe(0);
    const game = startMine();
    hit(game);
    rideUp(game);
    expect(loadSave().visitor.meal).toMatchObject({ bites: 1, eaten: ['mine'] });
    expect(game.shownTexts()).toContain(text('meal.ate', { food: 'grzyba' }));
  });
});

describe('kopalnia: samouczek (W-106)', () => {
  it('przy pierwszej wyprawie otwiera się sam, a potem już nie', () => {
    const game = openMine(playerSave({ mineTutorialSeen: false }));
    game.advance(400);
    game.tap(LEVEL_1);
    expect(game.shownTexts()).toContain(text('mine.tutorial.title'));
    expect(loadSave().mineTutorialSeen).toBe(false);
    game.tap(text('mine.tutorial.close'));
    expect(loadSave().mineTutorialSeen).toBe(true);
    expect(startMine(loadSave()).shownTexts()).not.toContain(text('mine.tutorial.title'));
  });

  it('„Jak grać?” działa też w okienku startu i wraca do niego', () => {
    const game = openMine();
    game.advance(400);
    game.tap(HOW_TO);
    expect(game.tap(LEVEL_1)).toBe(false);
    game.tap(text('mine.tutorial.close'));
    game.tap(LEVEL_1);
    expect(game.run).toBeNull();
    game.advance(400);
    game.tap(LEVEL_1);
    expect(game.run?.level).toBe(1);
  });

  it('otwarty samouczek blokuje też wyciszenie', () => {
    const game = startMine();
    const mute = game.children.list.find(
      (item) =>
        item.input !== null && item.isShown() && item.list.length === 3 &&
        item.y < 40 && item.list.every((child) => child.text === ''),
    )!;
    game.tap('?');
    game.press(mute);
    expect(isMuted()).toBe(false);
    game.tap(text('mine.tutorial.close'));
    game.press(mute);
    expect(isMuted()).toBe(true);
    expect(game.sound.mute).toBe(true);
  });

  it('pytanie o this/that nie otwiera lekcji ze Szkoły, a pomyłka ją poleca (W-183)', () => {
    const mine = mineSave({}, 12);
    const school = finishLesson(createEmptySchoolSave(), DEMONSTRATIVES_LESSON, false, '2026-12-26');
    // Bez ukończonej lekcji nie ma pytań o this/that (W-188).
    const before = openMine(playerSave({ mine }));
    before.advance(400);
    before.tap(text('mine.start.level', { n: 10 }));
    expect(before.run?.round?.demonstrative).toBeNull();
    const game = openMine(playerSave({ mine, school }));
    game.advance(400);
    game.tap(text('mine.start.level', { n: 10 }));
    expect(game.run?.round?.demonstrative).not.toBeNull();
    expect(game.shownTexts()).not.toContain(text('mine.lesson.skip'));
    game.advance(400);
    game.press(badRock(game));
    expect(loadSave().school.misses).toEqual({ [DEMONSTRATIVES_LESSON]: 1 });
    expect(game.shownTexts()).not.toContain(text('mine.lesson.skip'));
  });
});

describe('kopalnia: premia za klucz (W-185)', () => {
  it('pierwsza udana wyprawa daje rudę drugi raz i mówi o tym w podsumowaniu', () => {
    const game = startMine(playerSave({ keyBonuses: [`${String(DEFAULT_CHAPTER)}:mine`] }));
    hit(game);
    const ore = game.run!.ore;
    rideUp(game);
    expect(ore).toBeGreaterThan(0);
    expect(loadSave().keyBonuses).toEqual([]);
    expect(loadSave().mine.ore).toBe(ore * 2);
    expect(game.shownTexts().join('\n')).toContain(text('mine.summary.keyBonus', { n: ore }));
  });
});

describe('kopalnia: warsztat (W-111)', () => {
  const rich = (): SaveData => playerSave({ mine: mineSave({ ore: 100 }) });
  const buy = (price: number): string => text('mine.workshop.buy', { cost: price });

  it('zakup od razu odejmuje rudę, zapisuje się i zmienia liczby w grze', () => {
    const game = openMine(rich());
    expect(isGreen(game.findButton(WORKSHOP))).toBe(true);
    game.advance(400);
    game.tap(WORKSHOP);
    // Pod otwartym warsztatem okienko startu nie działa.
    expect(game.tap(LEVEL_1)).toBe(false);
    game.press(game.findButton(LEVEL_1)!);
    expect(game.run).toBeNull();

    game.tap(buy(60));
    expect(loadSave().mine).toMatchObject({ ore: 40, upgrades: { pickaxe: 1 } });
    game.tap(text('mine.workshop.close'));
    expect(isGreen(game.findButton(WORKSHOP))).toBe(false);
    game.tap(LEVEL_1);
    expect(game.run).toBeNull();
    game.advance(400);
    game.tap(LEVEL_1);
    // Kilof poziomu 1 daje +25% rudy; pierwszy poziom to 1, piąty (złoty) 15.
    game.advance(400);
    for (let level = 1; level < 5; level += 1) hit(game);
    expect(game.shownTexts()).toContain(text('mine.nextRockGolden', { n: 19 }));
  });

  it('podpora dodaje pęknięcie, także w samouczku, a bohater ma kupiony kilof', () => {
    const upgrades = { pickaxe: 2, lamp: 0, support: 1 };
    const game = startMine(playerSave({ mine: mineSave({ upgrades }) }));
    expect(game.shownTexts()).toContain(CRACKS(0, 4));
    const hero = game.children.list.filter((item) => item.depth === 6);
    expect(hero.map((item) => item.texture.key)).toEqual([
      workshopArtTexture(game as unknown as Phaser.Scene, 'pickaxe', 2),
    ]);
    game.tap('?');
    game.tap(text('mine.tutorial.next'));
    game.tap(text('mine.tutorial.next'));
    const config = mineWithUpgrades(MINE_DATA, upgrades);
    expect(game.shownTexts()).toContain(mineTutorialPageText(2, config));
    expect(mineTutorialPageText(2, config)).not.toBe(mineTutorialPageText(2, MINE_DATA));
  });

  it('otwiera się z podsumowania i wraca do niego, a w czasie wyprawy go nie ma', () => {
    const game = startMine(rich());
    expect(game.findButton(WORKSHOP)).toBeNull();
    rideUp(game);
    expect(isGreen(game.findButton(WORKSHOP))).toBe(true);
    game.advance(400);
    game.tap(WORKSHOP);
    // Okienko jest ułożone od razu, bez zmiany rozmiaru ekranu.
    expect(game.findButton(buy(60))!.width).toBeGreaterThan(50);
    game.tap(text('mine.workshop.close'));
    expect(game.shownTexts()).toContain(AGAIN);
    game.advance(400);
    game.tap(AGAIN);
    expect(game.run?.status).toBe('active');
  });
});

describe('Czekuś w windzie (W-179)', () => {
  it('wyprawa rusza dopiero po przejażdżce', () => {
    peek.inLift = true;
    const game = startMine();
    expect(game.run).toBeNull();
    peek.arrive();
    expect(game.run?.round).not.toBeNull();
  });

  it('nie jedzie z graczem, który nie zna jeszcze samouczka', () => {
    const game = startMine(createEmptySave());
    expect(peek.rides).toBe(0);
    expect(game.run).not.toBeNull();
  });
});
