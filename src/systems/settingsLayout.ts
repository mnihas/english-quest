/**
 * Układ okienka „Ustawienia” (W-80) w stałej rozdzielczości logicznej 960×540.
 *
 * Czyste funkcje bez Phasera, żeby test sprawdził, że okienko mieści się na
 * ekranie, nic w nim nie nachodzi na siebie, a dolna krawędź okienka nie
 * zasłania napisu z wersją na dole ekranu głównego.
 */
import {
  LOGICAL_HEIGHT,
  LOGICAL_WIDTH,
  rect,
  type Rect,
  type SafeAreaInsets,
  NO_SAFE_INSETS,
} from './layout';
import { VERSION_BOTTOM_GAP, VERSION_HEIGHT } from './menuLayout';


export interface SettingsRowLayout {
  label: Rect;
  toggle: Rect;
}

export interface SettingsWindowLayout {
  width: number;
  height: number;
  panel: Rect;
  title: Rect;
  /** „Jak grać?” w prawym górnym rogu okienka (W-199). */
  intro: Rect;
  rows: SettingsRowLayout[];
  done: Rect;
  /** „Zacznij od nowa” obok „Gotowe” (W-112). */
  reset: Rect;
  /** „Statystyki gry” między nimi (W-193). */
  stats: Rect;
  /** Miejsce na stopkę z wersją (tekst ma origin 0.5/1) — okienko nie może w nią wejść. */
  versionReserve: Rect;
}

const MARGIN = 12;
const CONTROL_SIZE = 48;
const PANEL_MAX_WIDTH = 620;
const ROW_HEIGHT = 44;
const ROW_GAP = 4;
const ROW_COUNT = 7;
const PAD = 14;
const INTRO_WIDTH = 150;
const INTRO_HEIGHT = 44;

/** Dzieli miejsce przełącznika na „ciszej”, poziom i „głośniej” (W-154). */
export function splitStepper(toggle: Rect): { minus: Rect; value: Rect; plus: Rect } {
  const side = 56;
  const gap = 4;
  return {
    minus: rect(toggle.x, toggle.y, side, toggle.height),
    value: rect(toggle.x + side + gap, toggle.y, toggle.width - 2 * (side + gap), toggle.height),
    plus: rect(toggle.x + toggle.width - side, toggle.y, side, toggle.height),
  };
}

/** Układa okienko ustawień. `insets` to marginesy bezpiecznego obszaru ekranu. */
export function layoutSettingsWindow(
  width: number,
  height: number,
  insets: SafeAreaInsets = NO_SAFE_INSETS,
): SettingsWindowLayout {
  const w = Math.max(LOGICAL_WIDTH, Math.round(width));
  const h = Math.max(LOGICAL_HEIGHT, Math.round(height));

  const safeLeft = insets.left + MARGIN;
  const safeRight = w - insets.right - MARGIN;
  const safeTop = insets.top + MARGIN;

  // Rezerwa na stopkę z wersją: ta sama pozycja i wysokość co w MenuScene.
  const versionY = Math.round(h - insets.bottom - VERSION_BOTTOM_GAP - VERSION_HEIGHT);
  const versionReserve = rect(safeLeft, versionY, safeRight - safeLeft, VERSION_HEIGHT);

  const titleFont = 24;
  const titleHeight = Math.round(titleFont * 1.4);
  const rowsHeight = ROW_HEIGHT * ROW_COUNT + ROW_GAP * (ROW_COUNT - 1);
  const doneHeight = CONTROL_SIZE;
  const contentGap = 10;
  const panelWidth = Math.min(PANEL_MAX_WIDTH, safeRight - safeLeft);
  const panelHeight = PAD + titleHeight + contentGap + rowsHeight + contentGap + doneHeight + PAD;

  const availableTop = safeTop;
  const availableBottom = versionReserve.y;
  const panelLeft = Math.round((safeLeft + safeRight) / 2 - panelWidth / 2);
  const panelTop = Math.round(
    availableTop + Math.max(0, (availableBottom - availableTop - panelHeight) / 2),
  );
  const panel = rect(panelLeft, panelTop, panelWidth, panelHeight);

  const innerLeft = panelLeft + PAD;
  const innerWidth = panelWidth - PAD * 2;
  const intro = rect(innerLeft + innerWidth - INTRO_WIDTH, panelTop + 8, INTRO_WIDTH, INTRO_HEIGHT);
  const titleSide = INTRO_WIDTH + 8;
  const title = rect(innerLeft + titleSide, panelTop + PAD, innerWidth - 2 * titleSide, titleHeight);

  const toggleWidth = Math.min(200, Math.round(innerWidth * 0.42));
  const rows: SettingsRowLayout[] = [];
  let rowTop = title.y + title.height + contentGap;
  for (let index = 0; index < ROW_COUNT; index += 1) {
    const label = rect(innerLeft, rowTop, innerWidth - toggleWidth - 12, ROW_HEIGHT);
    const toggle = rect(innerLeft + innerWidth - toggleWidth, rowTop, toggleWidth, ROW_HEIGHT);
    rows.push({ label, toggle });
    rowTop += ROW_HEIGHT + ROW_GAP;
  }

  // Dół okienka: „Zacznij od nowa” po lewej, „Statystyki gry” na środku, „Gotowe” po prawej (W-112, W-193).
  const bottomGap = 16;
  const buttonWidth = Math.floor((innerWidth - 2 * bottomGap) / 3);
  const buttonsTop = panelTop + panelHeight - PAD - doneHeight;
  const reset = rect(innerLeft, buttonsTop, buttonWidth, doneHeight);
  const stats = rect(reset.x + buttonWidth + bottomGap, buttonsTop, buttonWidth, doneHeight);
  const done = rect(stats.x + buttonWidth + bottomGap, buttonsTop, buttonWidth, doneHeight);

  return { width: w, height: h, panel, title, intro, rows, done, reset, stats, versionReserve };
}
