/**
 * Układ walki w stałej rozdzielczości logicznej 960×540.
 *
 * Wysokość jest zawsze 540 px; szerokość rośnie na szerszych ekranach
 * (Phaser.Scale.EXPAND). Elementy przy krawędziach są przypięte do lewej
 * i prawej krawędzi, a środek (stół, ręka) liczony jest od środka szerokości.
 * Funkcje są czyste (bez Phasera), żeby dało się je sprawdzić testem.
 */
export const LOGICAL_WIDTH = 960;
export const LOGICAL_HEIGHT = 540;

export const TOP_BAR_HEIGHT = 56;
export const CONTROL_SIZE = 48;
export const ARENA_TOP = 60;
export const ARENA_BOTTOM = 240;
export const HAND_TOP = 260;
export const HAND_BOTTOM = 530;
export const CARD_WIDTH = 170;
export const CARD_HEIGHT = 250;
export const PILE_WIDTH = 90;
export const PILE_HEIGHT = 126;
export const TABLE_MAX_WIDTH = 420;
export const SPRITE_SIZE = 128;

export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** Marginesy bezpiecznego obszaru ekranu; czyta je `ui/safeArea.ts`. */
export interface SafeAreaInsets {
  readonly top: number;
  readonly right: number;
  readonly bottom: number;
  readonly left: number;
}

export const NO_SAFE_INSETS: SafeAreaInsets = { top: 0, right: 0, bottom: 0, left: 0 };

export interface BattleLayout {
  width: number;
  height: number;
  topBar: Rect;
  status: Rect;
  enemiesLeft: Rect;
  deckButton: Rect;
  muteButton: Rect;
  exitButton: Rect;
  prompt: Rect;
  arena: Rect;
  table: Rect;
  hero: Rect;
  enemyName: Rect;
  enemyHealth: Rect;
  enemySprite: Rect;
  hand: Rect;
  cards: Rect[];
  drawPile: Rect;
  discardPile: Rect;
  drawPileLabel: Rect;
  discardPileLabel: Rect;
  endTurnButton: Rect;
}

const MARGIN = 12;
const GAP = 8;
const CARD_GAP = 16;
const ENEMY_BLOCK_WIDTH = 200;
const ENEMIES_LEFT_WIDTH = 190;
const PROMPT_HEIGHT = 26;
const PILE_LABEL_HEIGHT = 22;
const PILE_STACK_BOTTOM = 506;
const DECK_BUTTON_WIDTH = 84;
const END_TURN_WIDTH = 120;
const END_TURN_HEIGHT = 56;
/** Odstęp „Końca tury” od stosu: kółko z liczbą kart wystaje nad stos. */
const END_TURN_GAP = 16;

export function rect(x: number, y: number, width: number, height: number): Rect {
  return { x, y, width, height };
}

export function right(r: Rect): number {
  return r.x + r.width;
}

export function bottom(r: Rect): number {
  return r.y + r.height;
}

export function centerX(r: Rect): number {
  return r.x + r.width / 2;
}

export function centerY(r: Rect): number {
  return r.y + r.height / 2;
}

/** Prawdziwe przecięcie (styk krawędziami to nie jest nachodzenie). */
export function intersects(a: Rect, b: Rect): boolean {
  return (
    a.x < right(b) &&
    right(a) > b.x &&
    a.y < bottom(b) &&
    bottom(a) > b.y
  );
}

/**
 * Dwa duże przyciski „Uderz” i „Ryzykuj” obok siebie (W-85).
 * Minimalny odstęp to 16 px; każdy przycisk ma co najmniej 200×72.
 */
export function layoutChoiceButtons(
  left: number,
  top: number,
  width: number,
  height: number,
  gap = 16,
): [Rect, Rect] {
  const safeGap = Math.max(16, Math.round(gap));
  const safeWidth = Math.max(2 * 200 + safeGap, Math.round(width));
  const safeHeight = Math.max(72, Math.round(height));
  const buttonWidth = (safeWidth - safeGap) / 2;
  return [
    rect(Math.round(left), Math.round(top), Math.round(buttonWidth), safeHeight),
    rect(
      Math.round(left + buttonWidth + safeGap),
      Math.round(top),
      Math.round(buttonWidth),
      safeHeight,
    ),
  ];
}

/** Karty w ręce: 170×250, przy dużej liczbie zwężają odstęp i zachodzą na siebie. */
export function layoutHandCards(width: number, count: number): Rect[] {
  if (count <= 0) return [];
  const availableLeft = MARGIN + PILE_WIDTH + GAP;
  const availableRight = width - MARGIN - PILE_WIDTH - GAP;
  const available = Math.max(CARD_WIDTH, availableRight - availableLeft);
  const y = HAND_BOTTOM - CARD_HEIGHT;

  const natural = count * CARD_WIDTH + (count - 1) * CARD_GAP;
  let spacing: number;
  if (count === 1) {
    spacing = 0;
  } else if (natural <= available) {
    spacing = CARD_WIDTH + CARD_GAP;
  } else {
    spacing = Math.max(12, (available - CARD_WIDTH) / (count - 1));
  }
  const total = CARD_WIDTH + spacing * (count - 1);
  const startX = availableLeft + Math.max(0, (available - total) / 2);

  const cards: Rect[] = [];
  for (let index = 0; index < count; index += 1) {
    cards.push(rect(Math.round(startX + index * spacing), y, CARD_WIDTH, CARD_HEIGHT));
  }
  return cards;
}

export function layoutBattle(
  width: number,
  handCount = 3,
  insets: SafeAreaInsets = NO_SAFE_INSETS,
): BattleLayout {
  const w = Math.max(LOGICAL_WIDTH, Math.round(width));
  const h = LOGICAL_HEIGHT;

  // --- Górny pasek y 0–56 jak w innych grach (W-190): wyjście w lewym rogu, za nim
  //     serca/tarcza/combo, licznik wrogów na środku, Talia i dźwięk po prawej ---
  const topBar = rect(0, 0, w, TOP_BAR_HEIGHT);
  const controlY = Math.round((TOP_BAR_HEIGHT - CONTROL_SIZE) / 2);
  const exitButton = rect(insets.left + MARGIN, controlY, CONTROL_SIZE, CONTROL_SIZE);
  const muteButton = rect(
    w - insets.right - MARGIN - CONTROL_SIZE,
    controlY,
    CONTROL_SIZE,
    CONTROL_SIZE,
  );
  const deckButton = rect(
    muteButton.x - GAP - DECK_BUTTON_WIDTH,
    controlY,
    DECK_BUTTON_WIDTH,
    CONTROL_SIZE,
  );
  const enemiesLeft = rect(
    Math.round((w - ENEMIES_LEFT_WIDTH) / 2),
    controlY,
    ENEMIES_LEFT_WIDTH,
    CONTROL_SIZE,
  );
  const statusLeft = right(exitButton) + MARGIN;
  const status = rect(
    statusLeft,
    controlY,
    Math.max(0, enemiesLeft.x - statusLeft - GAP),
    CONTROL_SIZE,
  );

  // --- Arena y 60–240: bohater po lewej, wróg po prawej, stół pośrodku ---
  const arena = rect(0, ARENA_TOP, w, ARENA_BOTTOM - ARENA_TOP);

  // Napis „Twoja tura...” nad stołem (nie na ramce).
  const promptWidth = Math.min(TABLE_MAX_WIDTH, w - 2 * MARGIN);
  const prompt = rect(
    Math.round((w - promptWidth) / 2),
    ARENA_TOP + 1,
    promptWidth,
    PROMPT_HEIGHT,
  );

  // Stół: maks. 420 px, od dołu napisu do dolnej krawędzi areny.
  const tableTop = bottom(prompt) + 4;
  const tableWidth = Math.min(TABLE_MAX_WIDTH, w - 2 * (MARGIN + SPRITE_SIZE + GAP));
  const table = rect(
    Math.round((w - tableWidth) / 2),
    tableTop,
    tableWidth,
    ARENA_BOTTOM - tableTop,
  );

  // Bohater po lewej — przy dolnej krawędzi areny.
  const spriteTop = ARENA_BOTTOM - SPRITE_SIZE - 4;
  const hero = rect(MARGIN, spriteTop, SPRITE_SIZE, SPRITE_SIZE);

  // Wróg po prawej: nazwa nad paskiem życia, oba nad sprite'em.
  const enemyX = w - MARGIN - ENEMY_BLOCK_WIDTH;
  const enemyName = rect(enemyX, ARENA_TOP, ENEMY_BLOCK_WIDTH, 24);
  const enemyHealth = rect(enemyX, bottom(enemyName) + 2, ENEMY_BLOCK_WIDTH, 18);
  const enemySprite = rect(w - MARGIN - SPRITE_SIZE, spriteTop, SPRITE_SIZE, SPRITE_SIZE);

  // --- Ręka y 260–530: karty 170×250 ---
  const hand = rect(0, HAND_TOP, w, HAND_BOTTOM - HAND_TOP);
  const cards = layoutHandCards(w, handCount);

  // --- Stosy 90×126 w dolnych rogach, podpis pod stosem ---
  const pileY = PILE_STACK_BOTTOM - PILE_HEIGHT;
  const drawPile = rect(MARGIN, pileY, PILE_WIDTH, PILE_HEIGHT);
  const discardPile = rect(w - MARGIN - PILE_WIDTH, pileY, PILE_WIDTH, PILE_HEIGHT);
  const drawPileLabel = rect(MARGIN, PILE_STACK_BOTTOM + 2, PILE_WIDTH, PILE_LABEL_HEIGHT);
  const discardPileLabel = rect(
    w - MARGIN - PILE_WIDTH,
    PILE_STACK_BOTTOM + 2,
    PILE_WIDTH,
    PILE_LABEL_HEIGHT,
  );

  // „Koniec tury” nad stosem odrzuconych.
  const endTurnButton = rect(
    w - MARGIN - END_TURN_WIDTH,
    discardPile.y - END_TURN_GAP - END_TURN_HEIGHT,
    END_TURN_WIDTH,
    END_TURN_HEIGHT,
  );

  return {
    width: w,
    height: h,
    topBar,
    status,
    enemiesLeft,
    deckButton,
    muteButton,
    exitButton,
    prompt,
    arena,
    table,
    hero,
    enemyName,
    enemyHealth,
    enemySprite,
    hand,
    cards,
    drawPile,
    discardPile,
    drawPileLabel,
    discardPileLabel,
    endTurnButton,
  };
}
