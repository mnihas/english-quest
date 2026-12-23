/**
 * Układ pola mini gry na ekranie wyboru (W-97, W-104). U góry pola widać
 * miejsce na mapie wyspy, a na dole stoi tabliczka: ikona z tytułem, rekord,
 * medal i przycisk „Graj”. Pozycje liczymy z wysokości tekstów (`Text.height`).
 * Czysta funkcja — test pilnuje, że nic na siebie nie nachodzi.
 */
import { rect, type Rect } from './layout';

export interface GameCardMetrics {
  width: number;
  height: number;
  titleWidth: number;
  titleHeight: number;
  detailHeight: number;
  medalLabelHeight: number;
  medalLabelWidth: number;
}

export interface GameCardLayout {
  width: number;
  height: number;
  /** Tabliczka z napisami przy dolnej krawędzi pola. */
  sign: Rect;
  /** Napisy mają środek w poziomie (x) i górę (y). */
  titleX: number;
  titleY: number;
  iconScale: number;
  iconX: number;
  iconY: number;
  detailX: number;
  detailY: number;
  /** Środek kółka medalu; null, gdy karta nie ma medalu. */
  medalCircleX: number | null;
  medalCircleY: number | null;
  medalCircleRadius: number;
  medalLabelX: number;
  medalLabelY: number;
  play: Rect;
}

const PAD = 8;
const GAP = 2;
const ICON_SCALE = 2;
const ICON_SIZE = ICON_SCALE * 16;
const ICON_GAP = 6;
const MEDAL_RADIUS = 10;
const PLAY_HEIGHT = 40;
const PLAY_WIDTH = 180;

/** Stała wysokość tabliczki, żeby na obu polach stały równo (z medalem i bez). */
export const SIGN_HEIGHT = 168;

/** `hasMedal` dokłada wiersz z kółkiem i napisem. */
export function layoutGameCard(metrics: GameCardMetrics, hasMedal: boolean): GameCardLayout {
  const w = Math.max(1, Math.round(metrics.width));
  const h = Math.max(1, Math.round(metrics.height));
  const signHeight = Math.min(h, SIGN_HEIGHT);
  const sign = rect(0, h - signHeight, w, signHeight);
  const play = rect(
    Math.round(w / 2 - PLAY_WIDTH / 2),
    h - PAD - PLAY_HEIGHT,
    PLAY_WIDTH,
    PLAY_HEIGHT,
  );

  const headHeight = Math.max(ICON_SIZE, metrics.titleHeight);
  const medalHeight = hasMedal ? Math.max(MEDAL_RADIUS * 2, metrics.medalLabelHeight) : 0;
  const rows = headHeight + GAP + metrics.detailHeight + (hasMedal ? GAP + medalHeight : 0);
  const free = play.y - GAP - (sign.y + PAD);
  let y = Math.round(sign.y + PAD + Math.max(0, (free - rows) / 2));

  const headWidth = ICON_SIZE + ICON_GAP + metrics.titleWidth;
  const headLeft = Math.round(w / 2 - headWidth / 2);
  const iconX = headLeft + ICON_SIZE / 2;
  const iconY = Math.round(y + headHeight / 2);
  const titleX = Math.round(headLeft + ICON_SIZE + ICON_GAP + metrics.titleWidth / 2);
  const titleY = Math.round(y + (headHeight - metrics.titleHeight) / 2);
  y += headHeight + GAP;
  const detailY = y;
  y += metrics.detailHeight + GAP;

  let medalCircleX: number | null = null;
  let medalCircleY: number | null = null;
  let medalLabelX = w / 2;
  if (hasMedal) {
    const rowWidth = MEDAL_RADIUS * 2 + ICON_GAP + metrics.medalLabelWidth;
    const rowLeft = Math.round(w / 2 - rowWidth / 2);
    medalCircleX = rowLeft + MEDAL_RADIUS;
    medalCircleY = y + medalHeight / 2;
    medalLabelX = rowLeft + MEDAL_RADIUS * 2 + ICON_GAP + metrics.medalLabelWidth / 2;
  }

  return {
    width: w,
    height: h,
    sign,
    titleX,
    titleY,
    iconScale: ICON_SCALE,
    iconX,
    iconY,
    detailX: w / 2,
    detailY,
    medalCircleX,
    medalCircleY,
    medalCircleRadius: MEDAL_RADIUS,
    medalLabelX,
    medalLabelY: y,
    play,
  };
}
