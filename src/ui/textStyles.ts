import type Phaser from 'phaser';

/**
 * Wszystkie style tekstów w grze w jednym miejscu.
 *
 * Zasady:
 * - tytuły i nazwy kart: „Press Start 2P” tylko w wielokrotnościach 8 px (min. 16),
 * - reszta tekstów: „VT323” min. 20 px,
 * - żaden tekst na tle gry nie może być ciemniejszy niż `MIN_TEXT_COLOR`.
 */
export const FONT_TITLE = '"Press Start 2P", monospace';
export const FONT_BODY = '"VT323", monospace';

export const MIN_TITLE_SIZE = 16;
export const MIN_BODY_SIZE = 20;

/** Najciemniejszy dozwolony kolor tekstu na tle gry. */
export const MIN_TEXT_COLOR = '#a59ad6';

export const TEXT_COLORS = {
  title: '#ffd166',
  body: '#e8e3ff',
  version: '#c9c1f0',
  question: '#ffffff',
  good: '#8ef0b0',
  bad: '#ffb3c0',
  crit: '#ffd166',
  muted: MIN_TEXT_COLOR,
} as const;

type TextStyle = Phaser.Types.GameObjects.Text.TextStyle;

/** Najbliższa wielokrotność 8 px, nie mniej niż 16 px. */
export function titleSize(px: number): number {
  const snapped = Math.round(px / 8) * 8;
  return Math.max(MIN_TITLE_SIZE, snapped);
}

/** Rozmiar tekstu VT323 — nigdy mniej niż 20 px. */
export function bodySize(px: number): number {
  return Math.max(MIN_BODY_SIZE, Math.round(px));
}

/** Szerokość znaku VT323 względem rozmiaru czcionki (wszystkie znaki są równe). */
export const BODY_CHAR_WIDTH = 0.4;

/**
 * Rozmiar VT323, przy którym najdłuższe słowo napisu mieści się w szerokości (W-117).
 * Napis zawija się tylko na spacji, więc długie słowo zmniejsza czcionkę (min. 20 px).
 */
export function fitBodySize(label: string, width: number, px: number): number {
  const longest = Math.max(1, ...label.split(' ').map((part) => part.length));
  return bodySize(Math.min(px, Math.floor(width / (longest * BODY_CHAR_WIDTH))));
}

/** Rozmiar VT323, przy którym cały napis mieści się w jednej linii (min. 20 px). */
export function fitLineSize(label: string, width: number, px: number): number {
  return bodySize(Math.min(px, Math.floor(width / (Math.max(1, label.length) * BODY_CHAR_WIDTH))));
}

/** Wspólny rozmiar listy, przy którym najdłuższy wiersz mieści się w jednej linii (min. 20 px). */
export function fitListSize(list: string, width: number, px: number): number {
  return Math.min(...list.split('\n').map((line) => fitLineSize(line, width, px)));
}

/**
 * Napis kafelka w jednej linii, a gdy się nie mieści, w dwóch po 20 px (W-119).
 * Dzieli na spacji albo po łączniku („great-” / „grandmother”), możliwie równo.
 * Pojedyncze długie słowo zmniejsza czcionkę.
 */
export function fitTileLabel(
  label: string,
  width: number,
  px: number,
): { text: string; size: number } {
  const lineWidth = (line: string, size: number): number => line.length * size * BODY_CHAR_WIDTH;
  if (lineWidth(label, px) <= width) return { text: label, size: px };

  let best: string[] | null = null;
  for (const match of label.matchAll(/[ -]/g)) {
    const cut = match.index + 1;
    const lines = [label.slice(0, cut).trimEnd(), label.slice(cut)];
    const longest = Math.max(...lines.map((line) => line.length));
    if (best === null || longest < Math.max(...best.map((line) => line.length))) best = lines;
  }
  if (best !== null) return { text: best.join('\n'), size: MIN_BODY_SIZE };
  return { text: label, size: fitBodySize(label, width, px) };
}

/** Tytuły ekranów — Press Start 2P. */
export function titleStyle(
  px: number,
  color: string = TEXT_COLORS.title,
  extra: TextStyle = {},
): TextStyle {
  return {
    fontFamily: FONT_TITLE,
    fontSize: `${String(titleSize(px))}px`,
    color,
    ...extra,
  };
}

/** Nazwy kart — Press Start 2P. */
export function cardNameStyle(
  px: number = MIN_TITLE_SIZE,
  color: string = TEXT_COLORS.title,
  extra: TextStyle = {},
): TextStyle {
  return {
    fontFamily: FONT_TITLE,
    fontSize: `${String(titleSize(px))}px`,
    color,
    ...extra,
  };
}

/** Zwykły tekst — VT323, min. 20 px. */
export function bodyStyle(
  px: number,
  color: string = TEXT_COLORS.body,
  extra: TextStyle = {},
): TextStyle {
  return {
    fontFamily: FONT_BODY,
    fontSize: `${String(bodySize(px))}px`,
    color,
    ...extra,
  };
}

/** Drobny tekst — VT323 20 px. */
export function smallStyle(
  color: string = TEXT_COLORS.body,
  extra: TextStyle = {},
): TextStyle {
  return bodyStyle(MIN_BODY_SIZE, color, extra);
}
