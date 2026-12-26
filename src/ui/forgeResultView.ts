import { qualityGain, type CardQuality } from '../systems/forgeAlbum';
import type { ForgeFrame } from '../systems/forgeLayout';
import { text } from '../systems/texts';
import type { DeckCard, ForgeQualityData } from '../systems/types';
import { drawForgeCard } from './forgeCard';
import type { Sketch } from './sketch';

export interface ForgeResult {
  readonly success: boolean;
  readonly card: DeckCard;
  /** Jakość karty przed kuciem. */
  readonly before: CardQuality;
  readonly target: ForgeQualityData;
  readonly hot: number;
  readonly steps: number;
  readonly oreLeft: number;
  /** Zdania, które wystygły i wrócą. */
  readonly retry: readonly string[];
  /** Czy można od razu kuć dalej tę samą kartę. */
  readonly canContinue: boolean;
}

/** Wynik kucia: nowa karta albo „Prawie!”, bez kary (W-101, W-127). */
export function drawForgeResult(
  sketch: Sketch,
  frame: ForgeFrame,
  result: ForgeResult,
  handlers: { onAgain: () => void; onAlbum: () => void },
): void {
  const top = frame.middleTop;
  const { centerX } = frame;
  const x = centerX - 330;
  sketch.panel(x, top + 46, 660, 448);
  sketch.text(
    x + 10,
    top + 66,
    640,
    34,
    text(result.success ? `forge.done.${result.target.id}` : 'forge.failed'),
    { size: 24, color: '#ffd166', align: 'center', title: true },
  );

  if (result.success) {
    drawForgeCard(sketch, centerX - 262, top + 124, 164, 226, result.card, {
      quality: (result.before + 1) as CardQuality,
      artScale: 6,
      nameSize: 26,
    });
  } else {
    drawColdIron(sketch, centerX - 280, top + 190);
  }

  let y = top + 124;
  const row = (label: string, value: string, color: string): void => {
    sketch.text(centerX - 50, y, 230, 34, label, { size: 26, color: '#c9c1f0' });
    sketch.text(centerX + 180, y, 130, 34, value, { size: 26, color, align: 'right' });
    y += 38;
  };
  row(
    text('forge.result.hot'),
    text('forge.hotCount', { n: result.hot, need: result.steps }),
    '#ff9a3d',
  );
  const gain = result.success ? qualityGain(result.card, result.before) : null;
  if (gain !== null) {
    const name = text(`forge.stat.${gain.type}`);
    row(
      gain.ally ? text('forge.ally', { effect: name }) : name,
      `${String(gain.from)} > ${String(gain.to)}`,
      '#8ef0b0',
    );
  }
  if (result.success) row(text('forge.result.paid'), String(result.target.cost), '#ffd166');
  row(text('forge.result.left'), String(result.oreLeft), '#ffd166');

  if (result.retry.length > 0) {
    y += 6;
    sketch.text(centerX - 50, y, 360, 26, text('forge.result.retry'), { size: 24, color: '#c9c1f0' });
    result.retry.slice(0, 2).forEach((sentence, index) => {
      sketch.text(centerX - 50, y + 27 + index * 25, 360, 26, sentence, { size: 24, color: '#ffd166' });
    });
  }

  if (result.canContinue) {
    sketch.gold(
      centerX - 290,
      top + 406,
      270,
      68,
      text(result.success ? 'forge.result.again' : 'forge.result.tryAgain'),
      handlers.onAgain,
    );
  }
  sketch.button(
    result.canContinue ? centerX + 20 : centerX - 135,
    top + 406,
    270,
    68,
    text('forge.result.album'),
    handlers.onAlbum,
    { size: 28 },
  );
}

function drawColdIron(sketch: Sketch, x: number, y: number): void {
  sketch.box(x, y, 200, 60, { fill: 0x4c5368, stroke: 0x1a1220 });
  sketch.box(x + 3, y + 3, 194, 9, { fill: 0x6b687c });
  sketch.box(x + 40, y + 63, 120, 26, { fill: 0x2b2338, stroke: 0x1a1220 });
  sketch.box(x + 16, y + 89, 168, 30, { fill: 0x3a3358, stroke: 0x1a1220 });
}
