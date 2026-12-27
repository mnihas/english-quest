/** Układ okienka „Statystyki gry” (W-193) na ekranie 960×540. Bez Phasera. */
import { LOGICAL_HEIGHT, LOGICAL_WIDTH, rect, type Rect, type SafeAreaInsets } from './layout';

export interface PlayStatsLayout {
  readonly panel: Rect;
  readonly title: Rect;
  /** Pierwszy wiersz to nagłówek; pierwsza komórka wiersza to nazwa miejsca. */
  readonly cells: Rect[][];
  readonly note: Rect;
  readonly period: Rect;
  readonly copy: Rect;
  readonly close: Rect;
}

const MARGIN = 12;
const PAD = 16;
const PANEL_WIDTH = 900;
const PANEL_HEIGHT = 476;
const NAME_WIDTH = 130;
const HEADER_HEIGHT = 50;
const ROW_HEIGHT = 36;
const BUTTON_WIDTH = 220;
const BUTTON_HEIGHT = 48;
const BUTTON_GAP = 16;

export function layoutPlayStats(
  width: number,
  height: number,
  insets: SafeAreaInsets,
  places: number,
  columns: number,
): PlayStatsLayout {
  const w = Math.max(LOGICAL_WIDTH, Math.round(width));
  const h = Math.max(LOGICAL_HEIGHT, Math.round(height));
  const left = insets.left + MARGIN;
  const right = w - insets.right - MARGIN;
  const top = insets.top + MARGIN;
  const bottom = h - insets.bottom - MARGIN;
  const panelWidth = Math.min(PANEL_WIDTH, right - left);
  const panelHeight = Math.min(PANEL_HEIGHT, bottom - top);
  const panel = rect(
    Math.round((left + right - panelWidth) / 2),
    Math.round((top + bottom - panelHeight) / 2),
    panelWidth,
    panelHeight,
  );
  const x = panel.x + PAD;
  const inner = panel.width - 2 * PAD;
  const title = rect(x, panel.y + 12, inner, 32);
  const columnWidth = Math.floor((inner - NAME_WIDTH) / columns);
  const cells = Array.from({ length: places + 1 }, (_, row) => {
    const y = title.y + title.height + 6 + (row === 0 ? 0 : HEADER_HEIGHT + (row - 1) * ROW_HEIGHT);
    const rowHeight = row === 0 ? HEADER_HEIGHT : ROW_HEIGHT;
    return [
      rect(x, y, NAME_WIDTH, rowHeight),
      ...Array.from({ length: columns }, (__, column) =>
        rect(x + NAME_WIDTH + column * columnWidth, y, columnWidth, rowHeight),
      ),
    ];
  });
  const buttonsY = panel.y + panel.height - PAD - BUTTON_HEIGHT;
  const tableBottom = cells[places]![0]!.y + ROW_HEIGHT;
  const note = rect(x, tableBottom + 4, inner, buttonsY - tableBottom - 10);
  const buttonsX = Math.round(panel.x + (panel.width - 3 * BUTTON_WIDTH - 2 * BUTTON_GAP) / 2);
  const [period, copy, close] = [0, 1, 2].map((index) =>
    rect(buttonsX + index * (BUTTON_WIDTH + BUTTON_GAP), buttonsY, BUTTON_WIDTH, BUTTON_HEIGHT),
  ) as [Rect, Rect, Rect];
  return { panel, title, cells, note, period, copy, close };
}
