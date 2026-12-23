/**
 * Układ karty mini gry na ekranie wyboru (W-97). Liczymy pozycje z wysokości
 * tekstów (`Text.height`), a nie z `getBounds()` (to zwraca współrzędne ekranu,
 * nie karty). Czysta funkcja — test pilnuje, że rekord i medal mieszczą się
 * w karcie i nic na siebie nie nachodzi.
 */
export interface GameCardMetrics {
  width: number;
  height: number;
  titleHeight: number;
  detailHeight: number;
  medalLabelHeight: number;
  medalLabelWidth: number;
}

export interface GameCardLayout {
  width: number;
  height: number;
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
}

/** Rysuje układ od góry karty; `hasMedal` dokłada wiersz z kółkiem i napisem. */
export function layoutGameCard(metrics: GameCardMetrics, hasMedal: boolean): GameCardLayout {
  const w = Math.max(1, Math.round(metrics.width));
  const h = Math.max(1, Math.round(metrics.height));
  const pad = h >= 240 ? 12 : 8;
  const gap = h >= 240 ? 8 : 4;
  const iconScale = h >= 240 ? 4 : 3;
  const iconSize = iconScale * 16;
  const medalRadius = 12;
  const medalRowHeight = hasMedal
    ? Math.max(medalRadius * 2, metrics.medalLabelHeight)
    : 0;
  const medalGap = hasMedal ? gap : 0;

  const total =
    pad +
    metrics.titleHeight +
    gap +
    iconSize +
    gap +
    metrics.detailHeight +
    medalGap +
    medalRowHeight +
    pad;
  let y = Math.max(pad, Math.round((h - total) / 2) + pad);

  const titleY = y;
  y += metrics.titleHeight + gap;
  const iconY = y + iconSize / 2;
  y += iconSize + gap;
  const detailY = y;
  y += metrics.detailHeight + medalGap;

  let medalCircleX: number | null = null;
  let medalCircleY: number | null = null;
  let medalLabelX = w / 2;
  const medalLabelY = y;
  if (hasMedal) {
    const rowWidth = medalRadius * 2 + 6 + metrics.medalLabelWidth;
    const rowLeft = Math.round(w / 2 - rowWidth / 2);
    medalCircleX = rowLeft + medalRadius;
    medalCircleY = y + medalRowHeight / 2;
    medalLabelX = rowLeft + medalRadius * 2 + 6 + metrics.medalLabelWidth / 2;
  }

  return {
    width: w,
    height: h,
    titleX: w / 2,
    titleY,
    iconScale,
    iconX: w / 2,
    iconY,
    detailX: w / 2,
    detailY,
    medalCircleX,
    medalCircleY,
    medalCircleRadius: medalRadius,
    medalLabelX,
    medalLabelY,
  };
}
