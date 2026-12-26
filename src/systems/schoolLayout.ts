/** Układ ekranu Szkoły i okienka lekcji (UI.md 5.3.1, 5.12), bez Phasera. */
import { LOGICAL_HEIGHT, LOGICAL_WIDTH, rect, type Rect, type SafeAreaInsets } from './layout';
import { layoutMineTutorial } from './mineLayout';

export const SCHOOL_COLUMNS = 4;
const MARGIN = 12;
const GAP = 8;
const TILES_TOP = 76;
const MAX_TILE_WIDTH = 280;

export interface SchoolLayout {
  readonly back: Rect;
  readonly title: Rect;
  readonly count: Rect;
  readonly tiles: readonly Rect[];
}

export function layoutSchool(
  width: number,
  height: number,
  insets: SafeAreaInsets,
  lessonCount: number,
): SchoolLayout {
  const w = Math.max(LOGICAL_WIDTH, Math.round(width));
  const h = Math.max(LOGICAL_HEIGHT, Math.round(height));
  const left = insets.left + MARGIN;
  const right = w - insets.right - MARGIN;
  const rows = Math.max(1, Math.ceil(lessonCount / SCHOOL_COLUMNS));
  const tileWidth = Math.min(
    MAX_TILE_WIDTH,
    Math.floor((right - left - GAP * (SCHOOL_COLUMNS - 1)) / SCHOOL_COLUMNS),
  );
  const gridWidth = tileWidth * SCHOOL_COLUMNS + GAP * (SCHOOL_COLUMNS - 1);
  const gridLeft = Math.round((left + right - gridWidth) / 2);
  const top = insets.top + TILES_TOP;
  const tileHeight = Math.floor((h - insets.bottom - 10 - top - GAP * (rows - 1)) / rows);
  return {
    back: rect(left, insets.top + 10, 120, 54),
    title: rect(Math.round(w / 2) - 200, insets.top + 14, 400, 46),
    count: rect(right - 220, insets.top + 14, 220, 46),
    tiles: Array.from({ length: lessonCount }, (_, index) =>
      rect(
        gridLeft + (index % SCHOOL_COLUMNS) * (tileWidth + GAP),
        top + Math.floor(index / SCHOOL_COLUMNS) * (tileHeight + GAP),
        tileWidth,
        tileHeight,
      ),
    ),
  };
}

export interface LessonLayout {
  readonly panel: Rect;
  /** Zdanie po angielsku i pod nim objaśnienie. */
  readonly text: Rect;
  readonly skip: Rect;
  /** Scena 680×248; współrzędne postaci liczą się od jej lewego dolnego rogu. */
  readonly scene: Rect;
  readonly next: Rect;
  readonly again: Rect;
  readonly done: Rect;
}

const LESSON_PAD = 20;
const BUTTON_GAP = 12;
const BUTTON_HEIGHT = 64;

/** Okienko lekcji (W-122, W-156): rozmiar jak samouczek kopalni. */
export function layoutLesson(width: number, height: number, insets: SafeAreaInsets): LessonLayout {
  const { panel } = layoutMineTutorial(width, height, insets);
  const left = panel.x + LESSON_PAD;
  const innerWidth = panel.width - LESSON_PAD * 2;
  const right = left + innerWidth;
  const skipWidth = 110;
  const buttonsTop = panel.y + panel.height - LESSON_PAD - BUTTON_HEIGHT;
  // Napis jest na środku okienka, więc po obu stronach zostaje miejsce jak na „Pomiń”.
  const text = rect(
    left + skipWidth + BUTTON_GAP,
    panel.y + 14,
    innerWidth - (skipWidth + BUTTON_GAP) * 2,
    76,
  );
  const sceneTop = text.y + text.height + 8;
  const endWidth = 220;
  const centerX = Math.round(panel.x + panel.width / 2);
  return {
    panel,
    text,
    skip: rect(right - skipWidth, panel.y + 16, skipWidth, 48),
    scene: rect(left, sceneTop, innerWidth, buttonsTop - 14 - sceneTop),
    next: rect(right - 180, buttonsTop, 180, BUTTON_HEIGHT),
    again: rect(centerX - BUTTON_GAP / 2 - endWidth, buttonsTop, endWidth, BUTTON_HEIGHT),
    done: rect(centerX + BUTTON_GAP / 2, buttonsTop, endWidth, BUTTON_HEIGHT),
  };
}

/** Odpowiedzi w jednym rzędzie na dole okienka, na całą jego szerokość. */
export function layoutLessonAnswers(layout: LessonLayout, count: number): Rect[] {
  const { scene, next } = layout;
  const width = Math.floor((scene.width - BUTTON_GAP * (count - 1)) / count);
  return Array.from({ length: count }, (_, index) =>
    rect(scene.x + index * (width + BUTTON_GAP), next.y, width, next.height),
  );
}
