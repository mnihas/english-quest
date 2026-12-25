import { cardArtTextureKey } from '../systems/cardArt';
import { cardName } from '../systems/cardText';
import type { CardQuality } from '../systems/forgeAlbum';
import { text } from '../systems/texts';
import type { DeckCard } from '../systems/types';
import { paintDrawnCardArt } from './cardArtGraphics';
import { FACTION_STYLES, QUALITY_COLORS } from './factions';
import type { Sketch } from './sketch';

export interface ForgeCardOptions {
  readonly quality: CardQuality;
  /** Zakryta karta pokazuje tylko „?”. */
  readonly hidden?: boolean;
  readonly selected?: boolean;
  readonly artScale?: number;
  readonly nameSize?: number;
  /** Mała karta: bez nazwy i kwadracików jakości. */
  readonly mini?: boolean;
  /** Żółty napis „w talii”: karta jest w talii na start areny. */
  readonly inDeck?: boolean;
}

/** Karta w albumie, nad beczką i w wyniku kucia (UI.md 5.7). */
export function drawForgeCard(
  sketch: Sketch,
  x: number,
  y: number,
  width: number,
  height: number,
  card: DeckCard,
  options: ForgeCardOptions,
): void {
  const { quality, hidden = false, selected = false, artScale = 3, mini = false } = options;
  const alpha = hidden ? 0.75 : 1;
  if (selected) {
    sketch.box(x - 4, y - 4, width + 8, height + 8, { stroke: 0xffd166, strokeWidth: 4, radius: 13 });
  }
  sketch.box(x, y, width, height, {
    fill: 0x1c1830,
    alpha,
    stroke: hidden ? 0x3a3358 : QUALITY_COLORS[quality],
    strokeWidth: 4,
    radius: 10,
  });

  const accent = FACTION_STYLES[card.faction].accent;
  const name = hidden ? '?' : cardName(card);
  const size = options.nameSize ?? 20;
  const oneLine = name.length * size * 0.4 <= width - 10;
  const barHeight = mini ? 12 : oneLine ? size + 6 : size * 2 - 2;
  sketch.box(x + 4, y + 4, width - 8, barHeight, { fill: hidden ? 0x3a3358 : accent, alpha });
  if (!mini) {
    const label = sketch.text(x + 5, y + 4, width - 10, barHeight, name, {
      size,
      color: hidden ? '#c9c1f0' : '#14121f',
      align: 'center',
      wrap: true,
    });
    label.setLineSpacing(-4);
  }
  if (hidden) return;

  const dotsHeight = mini ? 0 : options.inDeck === true ? 40 : 24;
  const artTop = y + 4 + barHeight;
  const centerY = Math.round((artTop + y + height - dotsHeight) / 2);
  const centerX = Math.round(x + width / 2);
  if (card.art !== null) {
    const image = sketch
      .image(cardArtTextureKey(card.art), centerX, centerY, artScale)
      .setOrigin(0.5, 0.5);
    if (quality === 0) image.setTint(0x6d6788);
  } else {
    const art = sketch.add(sketch.scene.add.graphics().setPosition(centerX, centerY));
    paintDrawnCardArt(art, card.id, artScale * 16, accent);
    if (quality === 0) art.setAlpha(0.45);
  }
  if (mini) return;
  if (options.inDeck === true) {
    sketch.box(centerX - 33, y + height - 45, 66, 18, { fill: 0xffd166, radius: 4 });
    sketch.text(centerX - 33, y + height - 46, 66, 18, text('forge.inDeck'), {
      size: 18,
      color: '#14121f',
      align: 'center',
    });
  }
  for (const level of [1, 2, 3] as const) {
    sketch.box(centerX - 33 + (level - 1) * 24, y + height - 24, 18, 14, {
      fill: quality >= level ? QUALITY_COLORS[level] : 0x14121f,
      stroke: quality >= level ? 0xffffff : 0x4a4270,
      strokeWidth: 2,
    });
  }
}
