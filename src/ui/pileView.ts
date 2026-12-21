import Phaser from 'phaser';
import { cardArtTextureKey } from '../systems/cardArt';
import { text } from '../systems/texts';
import type { DeckCard } from '../systems/types';
import { paintDrawnCardArt } from './cardArtGraphics';
import { FACTION_STYLES } from './factions';
import { crispText } from './textResolution';

const FONT = '"Courier New", "Lucida Console", monospace';
const BACK_FILL = 0x241e3d;
const BACK_EDGE = 0x8b7fd0;
const DISCARD_FILL = 0x1b1730;
const LABEL_COLOR = '#c9c2ff';
const COUNT_COLOR = '#ffd166';

/** Minimalne wielkości napisów na stosie. */
const COUNT_FONT = 20;
const LABEL_FONT = 14;

export type PileKind = 'draw' | 'discard';

/**
 * Stos kart w dolnym rogu: „Do dobrania” (2–3 rewersy + liczba) albo
 * „Odrzucone” (przygaszona wierzchnia karta + liczba).
 */
export class PileView {
  readonly root: Phaser.GameObjects.Container;

  private readonly base: Phaser.GameObjects.Graphics;
  private readonly artGraphics: Phaser.GameObjects.Graphics;
  private readonly artImage: Phaser.GameObjects.Image;
  private readonly countBadge: Phaser.GameObjects.Graphics;
  private readonly countText: Phaser.GameObjects.Text;
  private readonly labelText: Phaser.GameObjects.Text;

  private readonly kind: PileKind;
  private width = 100;
  private height = 140;
  private count = 0;
  private topCard: DeckCard | null = null;

  constructor(scene: Phaser.Scene, kind: PileKind) {
    this.kind = kind;
    this.base = scene.add.graphics();
    this.artGraphics = scene.add.graphics();
    this.artImage = scene.add.image(0, 0, '__DEFAULT').setVisible(false);
    this.countBadge = scene.add.graphics();

    this.countText = crispText(scene, 0, 0, '0', {
      fontFamily: FONT,
      fontSize: `${COUNT_FONT}px`,
      color: COUNT_COLOR,
      fontStyle: 'bold',
    })
      .setOrigin(0.5)
      .setPadding(1);

    this.labelText = crispText(
      scene,
      0,
      0,
      text(kind === 'draw' ? 'battle.drawPile' : 'battle.discardPile'),
      {
        fontFamily: FONT,
        fontSize: `${LABEL_FONT}px`,
        color: LABEL_COLOR,
        align: 'center',
      },
    )
      .setOrigin(0.5, 0)
      .setPadding(1);

    this.root = scene.add.container(0, 0, [
      this.base,
      this.artGraphics,
      this.artImage,
      this.countBadge,
      this.countText,
      this.labelText,
    ]);
    this.refresh();
  }

  /** `width` i `height` to rozmiar samego stosu kart (bez podpisu pod nim). */
  setRect(centerX: number, centerY: number, width: number, height: number): void {
    this.width = Math.max(30, Math.round(width));
    this.height = Math.max(40, Math.round(height));
    this.root.setPosition(Math.round(centerX), Math.round(centerY));
    this.refresh();
  }

  setCount(count: number): void {
    this.count = Math.max(0, Math.round(count));
    this.refresh();
  }

  /** Wierzchnia karta stosu odrzuconych (null = pusty stos). */
  setTopCard(card: DeckCard | null): void {
    this.topCard = card;
    this.refresh();
  }

  setVisible(visible: boolean): void {
    this.root.setVisible(visible);
  }

  private refresh(): void {
    const w = this.width;
    const h = this.height;
    const cardW = w;
    const cardH = h;
    const artScale = Phaser.Math.Clamp(Math.floor((cardW - 8) / 16), 2, 5);
    const style =
      this.kind === 'discard' && this.topCard !== null
        ? FACTION_STYLES[this.topCard.faction]
        : null;
    const accent = style?.accent ?? BACK_EDGE;

    this.base.clear();
    this.artGraphics.clear();
    this.artImage.setVisible(false);
    this.artGraphics.setVisible(false);

    if (this.kind === 'draw') {
      // Dwa rewersy pod spodem i jeden na wierzchu — widać, że to stos.
      const layers = this.count > 1 ? 3 : this.count === 1 ? 1 : 2;
      const step = Math.max(3, Math.round(w * 0.045));
      for (let layer = 0; layer < layers; layer += 1) {
        const offset = layer * step;
        this.drawCardBack(
          this.base,
          -cardW / 2 + offset,
          -cardH / 2 - offset,
          cardW,
          cardH,
          layer === layers - 1 ? 1 : 0.6,
        );
      }
      if (this.count === 0) {
        this.base.fillStyle(0x120f20, 0.7);
        this.base.fillRoundedRect(-cardW / 2, -cardH / 2, cardW, cardH, 4);
      }
    } else {
      this.base.fillStyle(DISCARD_FILL, 1);
      this.base.fillRoundedRect(-cardW / 2, -cardH / 2, cardW, cardH, 4);
      this.base.fillStyle(accent, 0.14);
      this.base.fillRoundedRect(-cardW / 2, -cardH / 2, cardW, cardH, 4);
      this.base.lineStyle(2, accent, 0.8);
      this.base.strokeRoundedRect(-cardW / 2, -cardH / 2, cardW, cardH, 4);

      if (this.topCard !== null) {
        const artY = Math.round(-cardH / 2 + cardH * 0.42);
        if (this.topCard.art !== null) {
          this.artImage
            .setTexture(cardArtTextureKey(this.topCard.art))
            .setScale(artScale)
            .setPosition(0, artY)
            .setAlpha(0.55)
            .setVisible(true);
        } else {
          this.artGraphics.setPosition(0, artY);
          paintDrawnCardArt(this.artGraphics, this.topCard.id, artScale * 16, accent);
          this.artGraphics.setAlpha(0.55).setVisible(true);
        }
      }
    }

    // Liczba kart w kółku (min. 20 px).
    const badgeR = Phaser.Math.Clamp(Math.round(w * 0.19), 16, 20);
    const badgeX = Math.round(cardW / 2 - badgeR / 2);
    const badgeY = Math.round(-cardH / 2 + badgeR / 2);
    this.countBadge.clear();
    this.countBadge.fillStyle(0x120f20, 1);
    this.countBadge.fillCircle(badgeX, badgeY, badgeR);
    this.countBadge.lineStyle(2, accent, 1);
    this.countBadge.strokeCircle(badgeX, badgeY, badgeR);
    this.countText
      .setText(String(this.count))
      .setFontSize(Math.max(COUNT_FONT, Math.round(badgeR * 1.1)))
      .setPosition(badgeX, badgeY);

    const labelWidth = Math.max(w, LABEL_FONT * 7);
    this.labelText
      .setFontSize(LABEL_FONT)
      .setWordWrapWidth(labelWidth)
      .setPosition(0, Math.round(cardH / 2 + 3));
  }

  private drawCardBack(
    graphics: Phaser.GameObjects.Graphics,
    x: number,
    y: number,
    w: number,
    h: number,
    alpha: number,
  ): void {
    graphics.fillStyle(BACK_FILL, alpha);
    graphics.fillRoundedRect(x, y, w, h, 4);
    graphics.lineStyle(2, BACK_EDGE, alpha);
    graphics.strokeRoundedRect(x, y, w, h, 4);
    graphics.lineStyle(1, 0x4a4270, alpha * 0.9);
    graphics.strokeRect(x + w * 0.2, y + h * 0.2, w * 0.6, h * 0.6);
    graphics.fillStyle(0x8b7fd0, alpha * 0.8);
    graphics.fillRect(x + w / 2 - 2, y + h / 2 - 2, 4, 4);
  }
}
