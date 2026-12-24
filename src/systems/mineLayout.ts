/**
 * Układy ekranów kopalni (W-94, W-95, W-96, W-97) w stałej rozdzielczości
 * logicznej 960×540, z marginesami bezpiecznego obszaru (iPhone).
 *
 * Czyste funkcje bez Phasera — test sprawdza, że 4 skały, najdłuższe zdanie,
 * pasek lampy, przycisk windy, okienko startu i podsumowanie mieszczą się
 * na ekranie i nic na siebie nie nachodzi.
 */
import {
  LOGICAL_HEIGHT,
  LOGICAL_WIDTH,
  rect,
  type Rect,
} from './layout';
import type { SafeAreaInsets } from '../ui/safeArea';
import type { Rng } from './rng';

export type MineInsets = SafeAreaInsets;
export const NO_MINE_INSETS: MineInsets = { top: 0, right: 0, bottom: 0, left: 0 };

const MARGIN = 12;
const TOP_BAR_HEIGHT = 44;
const CONTROL_SIZE = 44;
const LEFT_COLUMN_WIDTH = 144;
const HERO_SIZE = 128;
const LAMP_HEIGHT = 12;
const PROMPT_HEIGHT = 96;
const PROXIMITY_HEIGHT = 30;
const ROCK_MIN_WIDTH = 150;
const ROCK_MIN_HEIGHT = 110;
const ROCK_MAX_WIDTH = 230;
const ROCK_MAX_HEIGHT = 170;
const ROCK_GAP = 16;
const ELEVATOR_HEIGHT = 64;
const ELEVATOR_MIN_WIDTH = 320;
const ELEVATOR_MAX_WIDTH = 380;
const NEXT_ROCK_HEIGHT = 30;
/** Rysy pęknięć: jedna obok drugiej na belce, po lewej od lampy (W-120). */
const CRACK_WIDTH = 40;
const CRACK_HEIGHT = 28;
const CRACK_GAP = 6;
/** Pięć z najlepszą podporą i jedno z kanapki (W-141). */
const CRACK_LIMIT = 6;
/** Kupione ulepszenia pod torami, w lewej kolumnie (W-120). */
const UPGRADES_TOP_GAP = 32;
const UPGRADES_HEIGHT = 60;
const UPGRADE_COLUMNS = 3;

export const MIN_PROMPT_FONT = 34;

export interface MineLayoutOptions {
  rockCount: number;
  hasTimeLimit: boolean;
  hasProximity: boolean;
  /** Ile pęknięć wytrzymuje strop; tyle miejsca na rysy zostaje obok lampy. */
  maxCracks?: number;
  /** Bieżący napis na górze (polskie słowo albo zdanie z luką). */
  prompt: string;
}

export interface MineLayout {
  width: number;
  height: number;
  topBar: Rect;
  title: Rect;
  record: Rect;
  mute: Rect;
  /** Przycisk „?” z samouczkiem na pasku górnym (W-106). */
  help: Rect;
  left: Rect;
  levelLine: Rect;
  oreLine: Rect;
  cracksLine: Rect;
  hero: Rect;
  /** Miejsca na kupione ulepszenia (rysunek i zysk), od lewej (W-120). */
  upgrades: Rect[];
  /** Miejsca na rysy pęknięć, jedno obok drugiego (W-120). */
  cracks: Rect[];
  lamp: Rect;
  prompt: Rect;
  promptFont: number;
  proximity: Rect;
  rocks: Rect[];
  nextRock: Rect;
  elevator: Rect;
}

/** Owija tekst do `maxLines` linii o podanej szerokości znaku (VT323 ~0.4 em). */
function wrapLines(text: string, maxCharsPerLine: number, maxLines: number): string[] {
  const words = text.trim().split(/\s+/).filter((word) => word.length > 0);
  if (words.length === 0) return [''];
  const lines: string[] = [];
  let current = '';
  for (const word of words) {
    const candidate = current === '' ? word : `${current} ${word}`;
    if (candidate.length <= maxCharsPerLine) {
      current = candidate;
    } else {
      if (current !== '') lines.push(current);
      current = word;
      if (lines.length > maxLines) return lines;
    }
  }
  if (current !== '') lines.push(current);
  return lines;
}

/**
 * Największa czcionka VT323 (od 48 px w dół, min. 34 px), przy której napis
 * mieści się w `maxLines` liniach o szerokości `maxWidth`.
 */
export function fitPromptFont(
  value: string,
  maxWidth: number,
  maxHeight: number,
  minFont = MIN_PROMPT_FONT,
  maxFont = 48,
  maxLines = 2,
): number {
  for (let font = maxFont; font >= minFont; font -= 1) {
    const charWidth = font * 0.4;
    const chars = Math.max(1, Math.floor(maxWidth / charWidth));
    const lines = wrapLines(value, chars, maxLines);
    const height = lines.length * font * 1.12;
    if (lines.length <= maxLines && height <= maxHeight) return font;
  }
  return minFont;
}

/** Układ ekranu kopalni. */
export function layoutMine(
  width: number,
  height: number,
  insets: MineInsets = NO_MINE_INSETS,
  options: MineLayoutOptions = {
    rockCount: 3,
    hasTimeLimit: false,
    hasProximity: false,
    prompt: '',
  },
): MineLayout {
  const w = Math.max(LOGICAL_WIDTH, Math.round(width));
  const h = Math.max(LOGICAL_HEIGHT, Math.round(height));
  const safeLeft = insets.left + MARGIN;
  const safeRight = w - insets.right - MARGIN;
  const safeTop = insets.top;
  const safeBottom = h - insets.bottom - MARGIN;

  const topBar = rect(0, 0, w, TOP_BAR_HEIGHT + insets.top);
  const title = rect(safeLeft, safeTop, 220, TOP_BAR_HEIGHT);
  const mute = rect(safeRight - CONTROL_SIZE, safeTop, CONTROL_SIZE, CONTROL_SIZE);
  const help = rect(mute.x - 8 - CONTROL_SIZE, safeTop, CONTROL_SIZE, CONTROL_SIZE);
  const recordStart = Math.max(safeLeft + 220, Math.round(w / 2) - 150);
  const record = rect(
    recordStart,
    safeTop,
    Math.min(300, Math.max(80, help.x - 8 - recordStart)),
    TOP_BAR_HEIGHT,
  );

  const contentTop = topBar.y + topBar.height + 8;
  const left = rect(safeLeft, contentTop, LEFT_COLUMN_WIDTH, safeBottom - contentTop);
  const lineHeight = 30;
  const levelLine = rect(left.x, left.y, left.width, lineHeight);
  const oreLine = rect(left.x, levelLine.y + lineHeight + 4, left.width, lineHeight);
  const cracksLine = rect(left.x, oreLine.y + lineHeight + 4, left.width, lineHeight);
  const heroTop = cracksLine.y + lineHeight + 10;
  const hero = rect(
    left.x + Math.round((left.width - HERO_SIZE) / 2),
    Math.min(heroTop, safeBottom - HERO_SIZE),
    HERO_SIZE,
    HERO_SIZE,
  );

  const upgradeWidth = Math.floor(left.width / UPGRADE_COLUMNS);
  const upgrades = Array.from({ length: UPGRADE_COLUMNS }, (_, index) =>
    rect(
      left.x + index * upgradeWidth,
      hero.y + hero.height + UPGRADES_TOP_GAP,
      upgradeWidth,
      UPGRADES_HEIGHT,
    ),
  );

  const centerLeft = left.x + left.width + 16;
  const centerWidth = Math.max(1, safeRight - centerLeft);
  const centerX = Math.round(centerLeft + centerWidth / 2);

  const lampWidth = Math.min(360, centerWidth);
  const crackCount = Math.max(0, Math.min(CRACK_LIMIT, Math.floor(options.maxCracks ?? 3)));
  const cracks = Array.from({ length: crackCount }, (_, index) =>
    rect(
      centerLeft + 12 + index * (CRACK_WIDTH + CRACK_GAP),
      topBar.y + topBar.height - 2,
      CRACK_WIDTH,
      CRACK_HEIGHT,
    ),
  );
  // Gdy rysy nie mieszczą się obok wyśrodkowanej lampy, lampa odsuwa się w prawo.
  const lampLeft = Math.max(
    centerX - Math.round(lampWidth / 2),
    centerLeft + 12 + crackCount * (CRACK_WIDTH + CRACK_GAP) + 4,
  );
  const lamp = rect(lampLeft, contentTop, lampWidth, LAMP_HEIGHT);
  const promptTop = lamp.y + lamp.height + 10;
  const prompt = rect(centerLeft, promptTop, centerWidth, PROMPT_HEIGHT);
  const promptFont = fitPromptFont(options.prompt, centerWidth - 12, PROMPT_HEIGHT - 8);

  const proximity = rect(
    centerLeft,
    prompt.y + prompt.height,
    centerWidth,
    options.hasProximity ? PROXIMITY_HEIGHT : 0,
  );

  const elevatorWidth = Math.max(
    ELEVATOR_MIN_WIDTH,
    Math.min(ELEVATOR_MAX_WIDTH, centerWidth),
  );
  const elevator = rect(
    centerX - Math.round(elevatorWidth / 2),
    safeBottom - ELEVATOR_HEIGHT,
    elevatorWidth,
    ELEVATOR_HEIGHT,
  );
  const nextRock = rect(centerLeft, elevator.y - NEXT_ROCK_HEIGHT - 6, centerWidth, NEXT_ROCK_HEIGHT);

  const rocksTop = proximity.y + proximity.height + 12;
  const rocksBottom = nextRock.y - 10;
  const rockCount = Math.max(1, Math.min(4, Math.round(options.rockCount)));
  const availableHeight = Math.max(ROCK_MIN_HEIGHT, rocksBottom - rocksTop);
  const rockHeight = Math.min(
    ROCK_MAX_HEIGHT,
    Math.max(ROCK_MIN_HEIGHT, availableHeight),
  );
  const rockWidthRaw = Math.floor(
    (centerWidth - ROCK_GAP * (rockCount - 1)) / rockCount,
  );
  const rockWidth = Math.max(ROCK_MIN_WIDTH, Math.min(ROCK_MAX_WIDTH, rockWidthRaw));
  const rocksWidth = rockCount * rockWidth + (rockCount - 1) * ROCK_GAP;
  const rocksLeft = Math.round(centerX - rocksWidth / 2);
  const rocksY = Math.round(rocksTop + Math.max(0, (availableHeight - rockHeight) / 2));
  const rocks: Rect[] = [];
  for (let index = 0; index < rockCount; index += 1) {
    rocks.push(
      rect(rocksLeft + index * (rockWidth + ROCK_GAP), rocksY, rockWidth, rockHeight),
    );
  }

  return {
    width: w,
    height: h,
    topBar,
    title,
    record,
    mute,
    help,
    left,
    levelLine,
    oreLine,
    cracksLine,
    hero,
    upgrades,
    cracks,
    lamp,
    prompt,
    promptFont,
    proximity,
    rocks,
    nextRock,
    elevator,
  };
}

export interface MineStartLayout {
  width: number;
  height: number;
  panel: Rect;
  title: Rect;
  hint: Rect;
  stops: Rect[];
  cancel: Rect;
  /** Przycisk „Jak grać?” w jednym rzędzie z „Anuluj” (W-106). */
  help: Rect;
  /** Przycisk „Warsztat” obok „Jak grać?” (W-111). */
  workshop: Rect;
}

/** Okienko wyboru przystanku windy przed wyprawą (W-95). */
export function layoutMineStart(
  width: number,
  height: number,
  insets: MineInsets = NO_MINE_INSETS,
  stopCount = 1,
): MineStartLayout {
  const w = Math.max(LOGICAL_WIDTH, Math.round(width));
  const h = Math.max(LOGICAL_HEIGHT, Math.round(height));
  const margin = 24;
  const safeLeft = insets.left + margin;
  const safeRight = w - insets.right - margin;
  const safeTop = insets.top + margin;
  const safeBottom = h - insets.bottom - margin;
  const usableWidth = safeRight - safeLeft;
  const usableHeight = safeBottom - safeTop;

  const count = Math.max(1, Math.floor(stopCount));
  const columns = Math.min(3, count);
  const rows = Math.ceil(count / columns);
  const gap = 16;
  const pad = 20;
  const titleHeight = 34;
  const hintHeight = 30;
  const buttonHeight = 64;
  const bottomGap = 16;

  const panelWidth = Math.min(720, usableWidth);
  const innerWidth = panelWidth - pad * 2;
  const buttonWidth = Math.max(
    160,
    Math.min(240, Math.floor((innerWidth - gap * (columns - 1)) / columns)),
  );
  const gridHeight = rows * buttonHeight + (rows - 1) * gap;
  const bottomButtonWidth = Math.max(
    120,
    Math.min(216, Math.floor((innerWidth - bottomGap * 2) / 3)),
  );
  const panelHeight =
    pad + titleHeight + 8 + hintHeight + 14 + gridHeight + 18 + buttonHeight + pad;
  const panelLeft = Math.round((safeLeft + safeRight) / 2 - panelWidth / 2);
  const panelTop = Math.round(safeTop + Math.max(0, (usableHeight - panelHeight) / 2));
  const panel = rect(panelLeft, panelTop, panelWidth, panelHeight);

  const title = rect(panelLeft + pad, panelTop + pad, innerWidth, titleHeight);
  const hint = rect(title.x, title.y + title.height + 8, innerWidth, hintHeight);

  const stops: Rect[] = [];
  const gridTop = hint.y + hint.height + 14;
  let index = 0;
  for (let row = 0; row < rows; row += 1) {
    const inRow = Math.min(columns, count - index);
    const rowWidth = inRow * buttonWidth + (inRow - 1) * gap;
    const rowLeft = Math.round(panelLeft + (panelWidth - rowWidth) / 2);
    for (let column = 0; column < inRow; column += 1) {
      stops.push(
        rect(
          rowLeft + column * (buttonWidth + gap),
          gridTop + row * (buttonHeight + gap),
          buttonWidth,
          buttonHeight,
        ),
      );
      index += 1;
    }
  }

  const rowWidth = bottomButtonWidth * 3 + bottomGap * 2;
  const rowLeft = Math.round(panelLeft + (panelWidth - rowWidth) / 2);
  const rowTop = gridTop + gridHeight + 18;
  const cancel = rect(rowLeft, rowTop, bottomButtonWidth, buttonHeight);
  const help = rect(
    rowLeft + bottomButtonWidth + bottomGap,
    rowTop,
    bottomButtonWidth,
    buttonHeight,
  );
  const workshop = rect(
    rowLeft + (bottomButtonWidth + bottomGap) * 2,
    rowTop,
    bottomButtonWidth,
    buttonHeight,
  );

  return { width: w, height: h, panel, title, hint, stops, cancel, help, workshop };
}

export interface MineTutorialLayout {
  width: number;
  height: number;
  panel: Rect;
  title: Rect;
  image: Rect;
  text: Rect;
  dots: Rect;
  close: Rect;
  /** Przycisk lekcji this / that w wierszu tytułu (W-122). */
  lesson: Rect;
  /** Przycisk „Wstecz” — null na pierwszej stronie (W-106). */
  back: Rect | null;
  next: Rect;
  pageIndex: number;
  pageCount: number;
}

/** Okienko samouczka kopalni „Jak grać?” (W-106): najwyżej 720×444 na środku. */
export function layoutMineTutorial(
  width: number,
  height: number,
  insets: MineInsets = NO_MINE_INSETS,
  pageIndex = 0,
  pageCount = 5,
): MineTutorialLayout {
  const w = Math.max(LOGICAL_WIDTH, Math.round(width));
  const h = Math.max(LOGICAL_HEIGHT, Math.round(height));
  const margin = 16;
  const safeLeft = insets.left + margin;
  const safeRight = w - insets.right - margin;
  const safeTop = insets.top + margin;
  const safeBottom = h - insets.bottom - margin;
  const usableWidth = safeRight - safeLeft;
  const usableHeight = safeBottom - safeTop;
  const pad = 20;
  const buttonWidth = 180;
  const buttonHeight = 64;

  const panelWidth = Math.min(720, usableWidth);
  const panelHeight = Math.min(444, usableHeight);
  const panelLeft = Math.round((safeLeft + safeRight) / 2 - panelWidth / 2);
  const panelTop = Math.round((safeTop + safeBottom) / 2 - panelHeight / 2);
  const panel = rect(panelLeft, panelTop, panelWidth, panelHeight);
  const innerLeft = panelLeft + pad;
  const innerWidth = panelWidth - pad * 2;
  const centerX = Math.round(panelLeft + panelWidth / 2);

  const title = rect(innerLeft, panelTop + pad, innerWidth, 34);
  const lesson = rect(innerLeft + innerWidth - 170, panelTop + 12, 170, 46);
  const image = rect(innerLeft, title.y + title.height + 8, innerWidth, 170);
  const text = rect(innerLeft, image.y + image.height + 10, innerWidth, 68);
  const dots = rect(innerLeft, text.y + text.height + 8, innerWidth, 16);
  const buttonsTop = panelTop + panelHeight - pad - buttonHeight;
  const close = rect(innerLeft, buttonsTop, buttonWidth, buttonHeight);
  const next = rect(innerLeft + innerWidth - buttonWidth, buttonsTop, buttonWidth, buttonHeight);
  const count = Math.max(1, Math.floor(pageCount));
  const page = Math.max(0, Math.min(count - 1, Math.floor(pageIndex)));
  const back =
    page > 0
      ? rect(centerX - Math.round(buttonWidth / 2), buttonsTop, buttonWidth, buttonHeight)
      : null;

  return {
    width: w,
    height: h,
    panel,
    title,
    image,
    text,
    dots,
    close,
    lesson,
    back,
    next,
    pageIndex: page,
    pageCount: count,
  };
}

export interface GrammarLessonLayout {
  panel: Rect;
  /** Zdanie po angielsku i pod nim objaśnienie. */
  text: Rect;
  skip: Rect;
  scene: Rect;
  /** Punkty na ziemi, na których stoją stopy bohatera i przedmioty. */
  hero: { x: number; y: number };
  near: { x: number; y: number };
  far: { x: number; y: number };
  next: Rect;
  answers: Rect[];
  again: Rect;
  done: Rect;
}

/** Okienko lekcji this / that / these / those (W-122): rozmiar jak samouczek kopalni. */
export function layoutGrammarLesson(
  width: number,
  height: number,
  insets: MineInsets = NO_MINE_INSETS,
): GrammarLessonLayout {
  const { panel } = layoutMineTutorial(width, height, insets);
  const pad = 20;
  const gap = 12;
  const left = panel.x + pad;
  const innerWidth = panel.width - pad * 2;
  const right = left + innerWidth;
  const skipWidth = 110;
  const buttonHeight = 64;
  const buttonsTop = panel.y + panel.height - pad - buttonHeight;

  // Napis jest na środku okienka, więc po obu stronach zostaje miejsce jak na „Pomiń”.
  const text = rect(left + skipWidth + gap, panel.y + 14, innerWidth - (skipWidth + gap) * 2, 76);
  const skip = rect(right - skipWidth, panel.y + 16, skipWidth, 48);
  const sceneTop = text.y + text.height + 8;
  const scene = rect(left, sceneTop, innerWidth, buttonsTop - 14 - sceneTop);
  const groundY = scene.y + scene.height - 20;

  const answerWidth = Math.floor((innerWidth - gap * 3) / 4);
  const endWidth = 220;
  const centerX = Math.round(panel.x + panel.width / 2);
  return {
    panel,
    text,
    skip,
    scene,
    hero: { x: scene.x + 80, y: groundY },
    near: { x: scene.x + 240, y: groundY },
    far: { x: right - 90, y: scene.y + Math.round(scene.height * 0.52) },
    next: rect(right - 180, buttonsTop, 180, buttonHeight),
    answers: [0, 1, 2, 3].map((index) =>
      rect(left + index * (answerWidth + gap), buttonsTop, answerWidth, buttonHeight),
    ),
    again: rect(centerX - gap / 2 - endWidth, buttonsTop, endWidth, buttonHeight),
    done: rect(centerX + gap / 2, buttonsTop, endWidth, buttonHeight),
  };
}

export interface MineSummaryLayout {
  width: number;
  height: number;
  panel: Rect;
  title: Rect;
  stats: Rect;
  realm: Rect;
  advancedHeading: Rect;
  advancedList: Rect;
  reviewHeading: Rect;
  reviewList: Rect;
  again: Rect;
  /** Przycisk „Warsztat” między „Jeszcze raz” i „Wróć” (W-111). */
  workshop: Rect;
  back: Rect;
  listLineHeight: number;
  listFont: number;
  /** Ile wierszy listy mieści się w kolumnie (nadmiar pokazujemy jako „+N”). */
  maxListLines: number;
}

/** Podsumowanie wyprawy w kopalni (W-95, W-96). */
export function layoutMineSummary(
  width: number,
  height: number,
  insets: MineInsets = NO_MINE_INSETS,
): MineSummaryLayout {
  const w = Math.max(LOGICAL_WIDTH, Math.round(width));
  const h = Math.max(LOGICAL_HEIGHT, Math.round(height));
  const margin = 16;
  const safeLeft = insets.left + margin;
  const safeRight = w - insets.right - margin;
  const safeTop = insets.top + margin;
  const safeBottom = h - insets.bottom - margin;
  const usableWidth = safeRight - safeLeft;
  const usableHeight = safeBottom - safeTop;
  const pad = 20;

  const panelWidth = Math.min(880, usableWidth);
  const panelHeight = Math.min(500, usableHeight);
  const panelLeft = Math.round((safeLeft + safeRight) / 2 - panelWidth / 2);
  const panelTop = Math.round((safeTop + safeBottom) / 2 - panelHeight / 2);
  const panel = rect(panelLeft, panelTop, panelWidth, panelHeight);
  const innerLeft = panelLeft + pad;
  const innerWidth = panelWidth - pad * 2;

  const title = rect(innerLeft, panelTop + pad, innerWidth, 36);
  const contentTop = title.y + title.height + 10;
  const buttonHeight = 72;
  const buttonsTop = panelTop + panelHeight - pad - buttonHeight;
  const contentBottom = buttonsTop - 12;
  const contentHeight = Math.max(0, contentBottom - contentTop);

  const columnsGap = 20;
  const columnWidth = Math.floor((innerWidth - columnsGap) / 2);
  const statsWidth = Math.floor(innerWidth * 0.5);
  const realm = rect(
    innerLeft + statsWidth + columnsGap,
    contentTop + 4,
    innerWidth - statsWidth - columnsGap,
    64,
  );

  const headingHeight = 30;
  const listFont = 22;
  const listLineHeight = 26;
  const minListHeight = 5 * listLineHeight;
  const gapAfterStats = 10;
  // Statystyki zajmują maks. 140 px, ale listy zawsze dostają min. 5 wierszy.
  const statsHeight = Math.max(
    80,
    Math.min(140, contentHeight - gapAfterStats - headingHeight - minListHeight),
  );
  const stats = rect(innerLeft, contentTop, statsWidth, statsHeight);

  const listsTop = contentTop + statsHeight + gapAfterStats;
  const advancedHeading = rect(innerLeft, listsTop, columnWidth, headingHeight);
  const reviewHeading = rect(
    innerLeft + columnWidth + columnsGap,
    listsTop,
    columnWidth,
    headingHeight,
  );
  const listTop = listsTop + headingHeight;
  const listHeight = Math.max(0, contentBottom - listTop);
  const advancedList = rect(innerLeft, listTop, columnWidth, listHeight);
  const reviewList = rect(innerLeft + columnWidth + columnsGap, listTop, columnWidth, listHeight);

  const maxListLines = Math.max(0, Math.floor(listHeight / listLineHeight));

  const buttonsGap = 16;
  const bottomButtonWidth = Math.max(
    180,
    Math.min(260, Math.floor((innerWidth - buttonsGap * 2) / 3)),
  );
  const buttonsWidth = bottomButtonWidth * 3 + buttonsGap * 2;
  const buttonsLeft = Math.round(innerLeft + (innerWidth - buttonsWidth) / 2);
  const again = rect(buttonsLeft, buttonsTop, bottomButtonWidth, buttonHeight);
  const workshop = rect(
    buttonsLeft + bottomButtonWidth + buttonsGap,
    buttonsTop,
    bottomButtonWidth,
    buttonHeight,
  );
  const back = rect(
    buttonsLeft + (bottomButtonWidth + buttonsGap) * 2,
    buttonsTop,
    bottomButtonWidth,
    buttonHeight,
  );

  return {
    width: w,
    height: h,
    panel,
    title,
    stats,
    realm,
    advancedHeading,
    advancedList,
    reviewHeading,
    reviewList,
    again,
    workshop,
    back,
    listLineHeight,
    listFont,
    maxListLines,
  };
}

export interface MineWorkshopLayout {
  width: number;
  height: number;
  panel: Rect;
  title: Rect;
  /** Miejsce na „Ruda: 240” po prawej stronie nagłówka. */
  ore: Rect;
  cards: Rect[];
  cardArt: Rect[];
  cardName: Rect[];
  cardBoxes: Rect[];
  cardDesc: Rect[];
  cardValues: Rect[];
  cardButtons: Rect[];
  close: Rect;
}

/**
 * Okienko warsztatu przy kopalni (W-111): panel 880×444 na środku
 * bezpiecznego obszaru, 3 karty ulepszeń i przycisk „Zamknij”.
 */
export function layoutMineWorkshop(
  width: number,
  height: number,
  insets: MineInsets = NO_MINE_INSETS,
): MineWorkshopLayout {
  const w = Math.max(LOGICAL_WIDTH, Math.round(width));
  const h = Math.max(LOGICAL_HEIGHT, Math.round(height));
  const margin = 16;
  const safeLeft = insets.left + margin;
  const safeRight = w - insets.right - margin;
  const safeTop = insets.top + margin;
  const safeBottom = h - insets.bottom - margin;
  const usableWidth = safeRight - safeLeft;
  const usableHeight = safeBottom - safeTop;

  const panelWidth = Math.min(880, usableWidth);
  const panelHeight = Math.min(444, usableHeight);
  const panelLeft = Math.round((safeLeft + safeRight) / 2 - panelWidth / 2);
  const panelTop = Math.round((safeTop + safeBottom) / 2 - panelHeight / 2);
  const panel = rect(panelLeft, panelTop, panelWidth, panelHeight);

  const title = rect(panelLeft + 20, panelTop + 24, Math.min(300, panelWidth - 300), 34);
  const ore = rect(
    panelLeft + panelWidth - 20 - Math.min(260, panelWidth - 340),
    panelTop + 22,
    Math.min(260, panelWidth - 340),
    40,
  );

  const innerLeft = panelLeft + 20;
  const innerWidth = Math.max(0, panelWidth - 40);
  const scale = Math.min(1, innerWidth / 840);
  const gap = Math.max(8, Math.round(24 * scale));
  const cardWidth = Math.max(240, Math.floor((innerWidth - gap * 2) / 3));
  const rowWidth = cardWidth * 3 + gap * 2;
  const cardsLeft = Math.round(innerLeft + (innerWidth - rowWidth) / 2);
  const cardsTop = panelTop + 64;
  const cardHeight = 290;

  const cards: Rect[] = [];
  const cardArt: Rect[] = [];
  const cardName: Rect[] = [];
  const cardBoxes: Rect[] = [];
  const cardDesc: Rect[] = [];
  const cardValues: Rect[] = [];
  const cardButtons: Rect[] = [];
  for (let index = 0; index < 3; index += 1) {
    const card = rect(cardsLeft + index * (cardWidth + gap), cardsTop, cardWidth, cardHeight);
    cards.push(card);
    cardArt.push(rect(card.x + Math.round((cardWidth - 96) / 2), card.y + 10, 96, 96));
    cardName.push(rect(card.x + 4, card.y + 114, cardWidth - 8, 30));
    cardBoxes.push(rect(card.x + 4, card.y + 148, cardWidth - 8, 16));
    cardDesc.push(rect(card.x + 4, card.y + 174, cardWidth - 8, 22));
    cardValues.push(rect(card.x + 4, card.y + 198, cardWidth - 8, 30));
    const buttonWidth = Math.min(240, cardWidth);
    cardButtons.push(
      rect(
        card.x + Math.round((cardWidth - buttonWidth) / 2),
        card.y + 230,
        buttonWidth,
        50,
      ),
    );
  }

  const close = rect(
    Math.round(panelLeft + panelWidth / 2 - 100),
    panelTop + panelHeight - 14 - 64,
    200,
    64,
  );

  return {
    width: w,
    height: h,
    panel,
    title,
    ore,
    cards,
    cardArt,
    cardName,
    cardBoxes,
    cardDesc,
    cardValues,
    cardButtons,
    close,
  };
}

export interface TruncatedList {
  visible: string[];
  hidden: number;
  /** Linie do narysowania: widoczne wpisy plus ewentualnie „+N”. */
  lines: string[];
}

/** Rysy do narysowania: pierwsze miejsca z układu, jedna obok drugiej (W-120). */
export function crackMarks(layout: MineLayout, cracks: number): Rect[] {
  return layout.cracks.slice(0, Math.max(0, Math.floor(cracks)));
}

/**
 * Przycina długą listę do miejsca na ekranie: pokazuje tyle wpisów, ile się
 * mieści, a resztę zbiera w jeden napis „+N” (W-95).
 */
export function truncateWordList(
  items: readonly string[],
  maxLines: number,
  moreLabel: (hidden: number) => string,
): TruncatedList {
  const limit = Math.max(0, Math.floor(maxLines));
  if (items.length <= limit) return { visible: [...items], hidden: 0, lines: [...items] };
  const visibleCount = Math.max(0, limit - 1);
  const visible = items.slice(0, visibleCount);
  const hidden = items.length - visibleCount;
  return {
    visible,
    hidden,
    lines: [...visible, moreLabel(hidden)],
  };
}

/**
 * Losowe miejsce (x) spadającego kamienia przy zawaleniu stropu. Na telefonie
 * szerokość gry bywa ułamkowa (np. 1168,6), a `rng.int` przyjmuje tylko liczby
 * całkowite, więc zaokrąglamy ją w dół.
 */
export function fallingStoneX(rng: Rng, width: number): number {
  return rng.int(16, Math.max(17, Math.floor(width) - 16));
}
