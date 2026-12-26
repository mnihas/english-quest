import Phaser from 'phaser';
import { FORGE_ART, HERO_TEXTURE, TILE_SHEETS } from '../systems/assets';
import { cardName } from '../systems/cardText';
import {
  finishedSentence,
  heatStep,
  isRoundDone,
  nextTile,
  quenchSentence,
  type ForgeRound,
  type QuenchRound,
} from '../systems/forge';
import type { CardQuality } from '../systems/forgeAlbum';
import { sentenceWords } from '../systems/forgeData';
import {
  TILE_FONT,
  layoutForgeTiles,
  layoutIron,
  type ForgeFrame,
} from '../systems/forgeLayout';
import { withGap } from '../systems/gap';
import { text } from '../systems/texts';
import type { DeckCard, ForgeQualityData, SentenceForm } from '../systems/types';
import { FACTION_STYLES, QUALITY_COLORS, factionColor } from './factions';
import { drawForgeCard } from './forgeCard';
import { forgeUpgradeFrame } from './forgeWorkshop';
import { paintArrowIcon, paintMutedIcon, paintSpeakerIcon } from './icons';
import { Sketch } from './sketch';

const HERO_FRAME_SCALE = 4;
const HAMMER_FRAME = 117;
const HOT_COLOR = '#ff9a3d';
const PANEL = 0x14121f;
/** Kolory żelaza od zimnego (0) do białego (4): góra, środek i napis. */
const IRON_COLORS = [
  { top: 0x6b687c, body: 0x4c5368, text: '#e8e3ff' },
  { top: 0xc0412c, body: 0x8a2a26, text: '#ffe3d0' },
  { top: 0xff9a4a, body: 0xe8602a, text: '#3a1a08' },
  { top: 0xffd98a, body: 0xffab3d, text: '#3a1a08' },
  { top: 0xfff6cf, body: 0xffe27a, text: '#3a1a08' },
] as const;
const HEAT_COLORS = [0x7a2226, 0xc0412c, 0xff8a3d, 0xffd166, 0xfff3c4] as const;
const SPARKS: ReadonlyArray<readonly [number, number]> = [
  [0, -14], [22, -10], [-24, -8], [44, 0], [-46, 4], [14, -20], [-14, -19], [60, -8], [-62, -6],
];

/** Wspólny górny pasek kucia i hartowania. */
export interface ForgeWorkHeader {
  readonly card: DeckCard;
  readonly target: ForgeQualityData;
  /** Wynik każdego skończonego zdania: true = gorące. */
  readonly results: readonly boolean[];
  /** Liczba wszystkich kroków razem z hartowaniem. */
  readonly steps: number;
  readonly muted: boolean;
}

export interface ForgeWorkHandlers {
  onExit: () => void;
  onHelp: () => void;
  onMute: () => void;
}

/** Jednorazowe ruchy po dotknięciu płytki. */
export interface ForgeEffects {
  readonly swing: boolean;
  readonly sparks: boolean;
  readonly shakeTile: number | null;
}

export function drawForgeHeader(
  sketch: Sketch,
  frame: ForgeFrame,
  header: ForgeWorkHeader,
  handlers: ForgeWorkHandlers,
): void {
  const y = frame.top + 10;
  sketch.button(frame.left + 12, y, 56, 56, '', handlers.onExit, { icon: paintArrowIcon(-1) });

  sketch.box(frame.left + 80, y, 300, 56, { fill: PANEL, alpha: 0.85, radius: 10 });
  sketch.text(frame.left + 94, y + 3, 272, 26, text('forge.making', { card: cardName(header.card) }), {
    size: 26,
    color: factionColor(header.card.faction),
  });
  const quality = header.target.id === 'gold' ? 3 : header.target.id === 'silver' ? 2 : 1;
  sketch.text(frame.left + 94, y + 28, 272, 24, text(`forge.to.${header.target.id}`), {
    size: 24,
    color: `#${QUALITY_COLORS[quality].toString(16)}`,
  });

  const left = frame.right - 312;
  sketch.box(left, y, 300, 56, { fill: PANEL, alpha: 0.85, radius: 10 });
  for (let index = 0; index < header.steps; index += 1) {
    const result = header.results[index];
    const current = index === header.results.length;
    const fill =
      result === true ? 0xff9a3d : result === false ? 0x6b7a94 : current ? 0xffd166 : 0x3a3358;
    sketch.box(left + 12 + index * 34, y + 14, 27, 28, {
      fill,
      stroke: current ? 0xffffff : PANEL,
      radius: index === header.steps - 1 ? 13 : 0,
    });
  }
  // Więcej gorących niż trzeba nic nie zmienia, więc licznik staje na „3 z 3”.
  const hot = Math.min(header.target.hotNeeded, header.results.filter(Boolean).length);
  sketch.text(left + 216, y + 5, 80, 22, text('forge.hotLabel'), { size: 20, align: 'center' });
  sketch.text(
    left + 216,
    y + 26,
    80,
    26,
    text('forge.hotCount', { n: hot, need: header.target.hotNeeded }),
    { size: 26, color: HOT_COLOR, align: 'center' },
  );

  sketch.button(left - 56, y + 4, 48, 48, '?', handlers.onHelp, { size: 28 });
  sketch.button(left - 112, y + 4, 48, 48, '', handlers.onMute, {
    icon: header.muted ? paintMutedIcon : paintSpeakerIcon,
  });
}

/** Drewniana tablica ze zdaniem i nazwą formy na ramce. */
function drawBoard(
  sketch: Sketch,
  frame: ForgeFrame,
  accent: number,
  title: string,
  sentence: string,
): void {
  const x = frame.centerX - 215;
  const top = frame.top;
  sketch.box(x + 40, top + 66, 6, 16, { fill: 0x5a3323 });
  sketch.box(x + 384, top + 66, 6, 16, { fill: 0x5a3323 });
  sketch.box(x, top + 80, 430, 96, { fill: 0x7d492e, stroke: 0x1a1220 });
  sketch.box(x + 5, top + 85, 420, 86, { fill: 0xc98450 });
  sketch.box(x + 11, top + 91, 408, 74, { fill: 0x2b2338, stroke: 0x1a1220 });
  sketch.box(frame.centerX - 110, top + 72, 220, 28, { fill: accent, stroke: 0x1a1220 });
  sketch.text(frame.centerX - 104, top + 72, 208, 28, title, {
    size: 24,
    color: '#14121f',
    align: 'center',
  });
  const long = sentence.length > 31;
  sketch
    .text(x + 16, top + 101, 398, 60, sentence, {
      size: long ? 26 : 32,
      color: '#ffffff',
      align: 'center',
      wrap: long,
    })
    .setLineSpacing(-2);
}

export interface ForgeWorkState {
  readonly header: ForgeWorkHeader;
  readonly form: SentenceForm;
  readonly round: ForgeRound;
  readonly bellowsLeft: number;
  readonly bellowsAll: number;
  readonly bellowsLevel: number;
  /** Gracz widzi, która płytka pasuje (po 2 pomyłkach albo po miechu bez głosu). */
  readonly glow: boolean;
  /** Ostatnia dotknięta płytka była żużlem. */
  readonly slagNote: boolean;
  /** Gra czyta: płytki i miech nie działają. */
  readonly busy: boolean;
}

/** Kucie zdania (W-123, W-124, W-126). Zwraca funkcję, która odświeża sam pasek ciepła. */
export function drawForgeWork(
  sketch: Sketch,
  frame: ForgeFrame,
  state: ForgeWorkState,
  handlers: ForgeWorkHandlers & { onTile: (index: number) => void; onBellows: () => void },
  effects: ForgeEffects,
): (heat: number) => void {
  const { round, header } = state;
  const { centerX, top } = frame;
  drawForgeHeader(sketch, frame, header, handlers);
  drawBoard(
    sketch,
    frame,
    FACTION_STYLES[header.card.faction].accent,
    text(`forge.form.${state.form}`),
    round.sentence.pl,
  );
  const updateHeat = drawHeatBar(sketch, centerX, top + 188, round.heat);
  const step = heatStep(round.heat);
  const caption = step === 0 ? 'forge.heat.cold' : step <= 2 ? 'forge.heat.cooling' : 'forge.heat.hot';
  sketch
    .text(centerX - 230, top + 214, 460, 26, text(caption), {
      size: 22,
      color: '#ffd9a8',
      align: 'center',
    })
    .setShadow(0, 2, '#14121f', 0, true, true);

  drawIron(sketch, centerX, top, round);
  drawHero(sketch, centerX - 184, top + 350, effects.swing);
  if (effects.sparks) drawSparks(sketch, centerX - 60, top + 258);
  drawBellows(sketch, frame, state, handlers.onBellows);
  drawTiles(sketch, frame, state, handlers.onTile, effects.shakeTile);
  if (state.slagNote) {
    sketch.box(centerX - 60, top + 378, 300, 34, { fill: PANEL, stroke: 0xffb3c0, strokeWidth: 2 });
    sketch.text(centerX - 56, top + 378, 292, 34, text('forge.slag'), {
      size: 24,
      color: '#ffb3c0',
      align: 'center',
    });
  }
  return updateHeat;
}

function drawHeatBar(
  sketch: Sketch,
  centerX: number,
  y: number,
  heat: number,
): (heat: number) => void {
  sketch.box(centerX - 172, y - 2, 344, 28, { fill: 0x6b5bb0 });
  sketch.box(centerX - 170, y, 340, 24, { fill: 0x1a1220 });
  const cells = 32;
  const width = 334 / cells;
  const g = sketch.paint();
  for (let index = 0; index < cells; index += 1) {
    const at = (index / (cells - 1)) * (HEAT_COLORS.length - 1);
    const from = Math.min(HEAT_COLORS.length - 2, Math.floor(at));
    const mixed = Phaser.Display.Color.Interpolate.ColorWithColor(
      Phaser.Display.Color.IntegerToColor(HEAT_COLORS[from]!),
      Phaser.Display.Color.IntegerToColor(HEAT_COLORS[from + 1]!),
      1,
      at - from,
    );
    g.fillStyle(Phaser.Display.Color.GetColor(mixed.r, mixed.g, mixed.b), 1);
    g.fillRect(centerX - 167 + index * width, y + 3, width + 1, 18);
  }
  const cover = sketch.add(sketch.scene.add.graphics());
  const update = (value: number): void => {
    const filled = Math.round(334 * Phaser.Math.Clamp(value, 0, 1));
    cover.clear().fillStyle(PANEL, 1).fillRect(centerX - 167 + filled, y + 3, 335 - filled, 18);
  };
  update(heat);
  return update;
}

function drawIron(sketch: Sketch, centerX: number, top: number, round: ForgeRound): void {
  const step = heatStep(round.heat);
  const colors = IRON_COLORS[step];
  const x = centerX - 270;
  const g = sketch.paint();
  if (step > 0) {
    // Poświata gorącego żelaza na kowadle.
    for (const [grow, alpha] of [[22, 0.1], [14, 0.14], [7, 0.2]] as const) {
      g.fillStyle(colors.body, alpha);
      g.fillRoundedRect(x - grow, top + 266 - grow, 540 + grow * 2, 54 + grow * 2, grow);
    }
  }
  sketch.box(x, top + 266, 540, 54, { fill: colors.body, stroke: 0x1a1220 });
  sketch.box(x + 3, top + 269, 534, 7, { fill: colors.top });
  sketch.box(x + 3, top + 311, 534, 6, { fill: 0x000000, alpha: 0.3 });

  const done = isRoundDone(round);
  const words = done
    ? sentenceWords(finishedSentence(round))
    : round.placed.map((index) => round.tiles[index]!.label);
  const total = round.tiles.filter((tile) => !tile.slag).length;
  const layout = layoutIron(words, total, centerX);
  words.forEach((word, index) => {
    const r = layout.words[index]!;
    sketch.text(r.x, top + r.y, r.width + 4, r.height, word, {
      size: layout.fontSize,
      color: colors.text,
      align: 'center',
    });
  });
  layout.slots.forEach((r, index) => {
    sketch.box(r.x, top + r.y, r.width, r.height, {
      fill: Phaser.Display.Color.HexStringToColor(colors.text).color,
      alpha: index === 0 ? 0.95 : 0.4,
    });
  });
}

/** Bohater z młotem; zamach trwa 200 ms. */
function drawHero(sketch: Sketch, x: number, y: number, swing: boolean): void {
  sketch.image(HERO_TEXTURE, x, y, HERO_FRAME_SCALE);
  const hammer = sketch.scene.add
    .image(x + 52, y + 44, TILE_SHEETS.dungeon.key, HAMMER_FRAME)
    .setOrigin(0.3, 0.9)
    .setScale(3);
  sketch.add(hammer);
  if (!swing) return;
  hammer.setAngle(75);
  sketch.scene.tweens.add({ targets: hammer, angle: 0, duration: 200, delay: 60 });
}

function drawSparks(sketch: Sketch, x: number, y: number): void {
  const g = sketch.scene.add.graphics();
  SPARKS.forEach(([dx, dy], index) => {
    const size = index % 2 === 0 ? 9 : 6;
    g.fillStyle(index % 3 === 0 ? 0xfff6cf : 0xffd166, 1);
    g.fillRect(x + dx, y + dy, size, size);
  });
  sketch.add(g);
  sketch.scene.tweens.add({ targets: g, alpha: 0, y: -14, duration: 250 });
}

function drawBellows(
  sketch: Sketch,
  frame: ForgeFrame,
  state: ForgeWorkState,
  onBellows: () => void,
): void {
  const x = frame.left + 12;
  const y = frame.top + 330;
  const active = state.bellowsLeft > 0 && !state.busy;
  sketch.box(x, y, 150, 84, {
    fill: 0x2a2545,
    alpha: 0.95,
    stroke: active ? 0xffd166 : 0x4a4270,
  });
  const art = sketch.image(
    FORGE_ART.upgrades.key,
    x + 8,
    y + 12,
    2.5,
    forgeUpgradeFrame('bellows', state.bellowsLevel),
  );
  sketch.text(x + 70, y + 10, 76, 30, text('forge.bellows'), { size: 26, align: 'center' });
  sketch.text(
    x + 70,
    y + 40,
    76,
    32,
    text('forge.bellowsLeft', { n: state.bellowsLeft, all: state.bellowsAll }),
    { size: 28, color: active ? '#ffd166' : '#a59ad6', align: 'center' },
  );
  if (!active) art.setAlpha(0.45);
  sketch
    .text(x - 6, y + 86, 162, 24, text('forge.bellowsHint'), { size: 20, align: 'center' })
    .setShadow(0, 2, '#14121f', 0, true, true);
  sketch.tap(x, y, 150, 84, onBellows);
}

function drawTiles(
  sketch: Sketch,
  frame: ForgeFrame,
  state: ForgeWorkState,
  onTile: (index: number) => void,
  shakeTile: number | null,
): void {
  const { round } = state;
  const layout = layoutForgeTiles(round.tiles.map((tile) => tile.label), frame.centerX, frame.top);
  sketch.box(layout.tray.x, layout.tray.y, layout.tray.width, layout.tray.height, {
    fill: PANEL,
    alpha: 0.8,
    radius: 10,
  });
  const glowing = state.glow && !state.busy ? nextTile(round) : null;
  round.tiles.forEach((tile, index) => {
    const r = layout.tiles[index]!;
    const used = round.placed.includes(index);
    const slag = tile.slag && round.slagFound;
    const root = sketch.scene.add.container(r.x, r.y);
    sketch.add(root);
    const part = new Sketch(sketch.scene, root);
    if (glowing === index) {
      part.box(-9, -9, r.width + 18, r.height + 18, { fill: 0xffd166, alpha: 0.35, radius: 10 });
      part.box(-4, -4, r.width + 8, r.height + 8, { fill: 0xffd166 });
    }
    part.box(0, 0, r.width, r.height, { fill: slag ? 0xd46a7c : 0xa4aec4, stroke: 0x1a1220 });
    part.box(3, 3, r.width - 6, 6, { fill: slag ? 0xffb3c0 : 0xc6cede });
    part.box(3, r.height - 10, r.width - 6, 7, { fill: slag ? 0x7c3040 : 0x5e667c });
    part.text(4, -1, r.width - 8, r.height, tile.label, {
      size: TILE_FONT,
      color: '#1a1220',
      align: 'center',
    });
    if (used) root.setAlpha(0.18);
    else part.tap(-5, -4, r.width + 10, r.height + 8, () => onTile(index), 'down');
    if (shakeTile === index) {
      sketch.scene.tweens.add({ targets: root, x: r.x + 6, duration: 45, yoyo: true, repeat: 3 });
    }
  });
}

export interface ForgeQuenchState {
  readonly header: ForgeWorkHeader;
  readonly quench: QuenchRound;
  /** Wybrana odpowiedź; null = jeszcze nie wybrana. */
  readonly chosen: number | null;
}

/** Hartowanie: zdanie z luką i cztery odpowiedzi (W-127). */
export function drawForgeQuench(
  sketch: Sketch,
  frame: ForgeFrame,
  state: ForgeQuenchState,
  handlers: ForgeWorkHandlers & { onAnswer: (index: number) => void },
  animate: boolean,
): void {
  const { header, quench, chosen } = state;
  const { centerX, top } = frame;
  const answered = chosen !== null;
  const right = answered && quench.answers[chosen] === quench.sentence.answer;
  drawForgeHeader(sketch, frame, header, handlers);
  drawBoard(
    sketch,
    frame,
    0xaad4ff,
    text('forge.quench'),
    answered ? quenchSentence(quench) : withGap(quench.sentence.text, quench.sentence.answer),
  );
  sketch
    .text(
      centerX - 300,
      top + 186,
      600,
      30,
      answered ? quench.sentence.pl : text('forge.quenchHint'),
      { size: 26, color: answered ? '#ffd166' : '#aad4ff', align: 'center' },
    )
    .setShadow(0, 2, '#14121f', 0, true, true);

  const quality = header.target.id === 'gold' ? 3 : header.target.id === 'silver' ? 2 : 1;
  drawBarrelCard(sketch, frame, header.card, quality, right, animate);
  sketch.image(HERO_TEXTURE, centerX + 160, top + 310, HERO_FRAME_SCALE);

  quench.answers.forEach((answer, index) => {
    const button = sketch.button(
      centerX - 316 + (index % 2) * 324,
      top + 412 + Math.floor(index / 2) * 62,
      308,
      54,
      answer,
      () => handlers.onAnswer(index),
      { size: 32 },
    );
    if (!answered) return;
    if (answer === quench.sentence.answer) button.setTone('correct');
    else if (index === chosen) button.setTone('wrong');
    button.setEnabled(false);
  });
}

/** Karta nad beczką; dobra odpowiedź zanurza ją w wodzie i leci para. */
function drawBarrelCard(
  sketch: Sketch,
  frame: ForgeFrame,
  card: DeckCard,
  quality: CardQuality,
  dipped: boolean,
  animate: boolean,
): void {
  const x = frame.centerX + 239;
  const y = frame.top + 92;
  const root = sketch.scene.add.container(0, 0);
  sketch.add(root);
  drawForgeCard(new Sketch(sketch.scene, root), x, y, 92, 112, card, { quality });
  if (!dipped) return;
  if (animate) sketch.scene.tweens.add({ targets: root, y: 60, duration: 260 });
  else root.setY(60);

  const steam = sketch.scene.add.graphics();
  steam.fillStyle(0xe8f4ff, 0.85);
  for (const [dx, dy, size] of [
    [-22, 66, 16], [104, 56, 20], [88, 20, 14], [-32, 30, 12], [118, 16, 12], [42, -16, 14], [10, 0, 18],
  ] as const) {
    steam.fillRect(x + dx, y + dy + 40, size, size);
  }
  sketch.add(steam);
  if (animate) sketch.scene.tweens.add({ targets: steam, y: -46, alpha: 0, duration: 900 });
  else steam.setVisible(false);
}
