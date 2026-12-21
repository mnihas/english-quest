import Phaser from 'phaser';
import { text } from '../systems/texts';
import type { PlayedCard } from '../systems/table';
import { CardMiniature } from './cardMiniature';
import { crispText } from './textResolution';

const FONT = '"Courier New", "Lucida Console", monospace';
const FRAME_COLOR = 0x6f63a8;
const TITLE_COLOR = '#c9c2ff';
const STATS_COLOR = '#ffd166';
const MAX_MINIATURES = 8;

/**
 * Stół walki: przerywana ramka z podpisem „Zagrane w tej turze”, rząd
 * miniatur z efektami i licznik „Ta tura: obrażenia X, tarcza Y”.
 *
 * Moduł tylko rysuje to, co dostaje z `systems/table.ts`. Animację
 * „karta leci z ręki na stół” robi scena, podając punkt startowy.
 */
export class TableArea {
  private readonly scene: Phaser.Scene;
  private readonly frame: Phaser.GameObjects.Graphics;
  private readonly title: Phaser.GameObjects.Text;
  private readonly stats: Phaser.GameObjects.Text;
  private readonly miniatures: CardMiniature[];

  private items: readonly PlayedCard[] = [];
  private visible = true;
  private centerX = 0;
  private centerY = 0;
  private width = 340;
  private height = 174;
  private rowY = 0;
  private cardHeight = 128;

  constructor(scene: Phaser.Scene, maxMiniatures = MAX_MINIATURES) {
    this.scene = scene;
    this.frame = scene.add.graphics();
    this.title = crispText(scene, 0, 0, text('battle.tableTitle'), {
        fontFamily: FONT,
        fontSize: '12px',
        color: TITLE_COLOR,
        align: 'center',
      })
      .setOrigin(0.5, 0)
      .setPadding(1);
    this.stats = crispText(scene, 0, 0, '', {
        fontFamily: FONT,
        fontSize: '12px',
        color: STATS_COLOR,
        align: 'center',
      })
      .setOrigin(0.5, 1)
      .setPadding(1);
    this.miniatures = Array.from({ length: maxMiniatures }, () => new CardMiniature(scene));
  }

  /** Ustawia środek i rozmiar ramki stołu. */
  setRect(centerX: number, centerY: number, width: number, height: number): void {
    this.centerX = Math.round(centerX);
    this.centerY = Math.round(centerY);
    this.width = Math.max(80, Math.round(width));
    this.height = Math.max(80, Math.round(height));
    this.layoutFrame();
    if (this.visible) this.layoutMiniatures(false, null);
    else this.hideMiniatures();
  }

  setVisible(visible: boolean): void {
    this.visible = visible;
    this.frame.setVisible(visible);
    this.title.setVisible(visible);
    this.stats.setVisible(visible);
    if (!visible) this.hideMiniatures();
    else this.layoutMiniatures(false, null);
  }

  /** Wstawia karty zagrane w tej turze; `from` animuje ostatnią z punktu startu. */
  setItems(
    items: readonly PlayedCard[],
    animateFrom: { x: number; y: number } | null = null,
  ): void {
    this.items = items;
    this.setStats(items);
    this.layoutFrame();
    if (this.visible) this.layoutMiniatures(animateFrom !== null, animateFrom);
    else this.hideMiniatures();
  }

  hide(): void {
    this.setVisible(false);
  }

  /** Środek miniatury o podanym indeksie (dla wylatujących napisów). */
  getMiniPoint(index: number): { x: number; y: number } | null {
    const mini = this.miniatures[index];
    if (mini === undefined || !mini.isVisible()) return null;
    return { x: mini.root.x, y: mini.root.y - this.cardHeight / 2 };
  }

  /** Punkt, w który lecą miniatury na koniec tury (dolna krawędź stołu). */
  getDropPoint(): { x: number; y: number } {
    return { x: this.centerX, y: this.centerY + this.height / 2 };
  }

  /** Zbiera miniatury do jednego punktu (koniec tury → stos odrzuconych). */
  collapseTo(x: number, y: number, duration: number, onComplete: () => void): void {
    const visible = this.miniatures.filter((mini) => mini.isVisible());
    if (visible.length === 0) {
      onComplete();
      return;
    }
    for (const mini of visible) {
      this.scene.tweens.killTweensOf(mini.root);
      this.scene.tweens.add({
        targets: mini.root,
        x,
        y,
        scale: 0.3,
        alpha: 0.2,
        duration,
        ease: 'Quad.easeIn',
      });
    }
    this.scene.time.delayedCall(duration + 20, () => {
      this.hideMiniatures();
      onComplete();
    });
  }

  private setStats(items: readonly PlayedCard[]): void {
    let damage = 0;
    let shield = 0;
    for (const item of items) {
      damage += item.damage;
      shield += item.shield;
    }
    this.stats.setText(text('battle.turnStats', { damage, shield }));
  }

  private layoutFrame(): void {
    const w = this.width;
    const h = this.height;
    const left = this.centerX - w / 2;
    const top = this.centerY - h / 2;

    this.frame.clear();
    if (this.items.length > 0) {
      this.frame.fillStyle(0x1b1730, 0.55);
      this.frame.fillRoundedRect(left, top, w, h, 10);
    }
    this.drawDashedRect(this.frame, left, top, w, h, 10);

    const titleFont = Phaser.Math.Clamp(Math.round(h * 0.08), 10, 15);
    this.title
      .setFontSize(titleFont)
      .setPosition(this.centerX, top + 4);

    const statsFont = Phaser.Math.Clamp(Math.round(h * 0.075), 9, 14);
    this.stats
      .setFontSize(statsFont)
      .setPosition(this.centerX, top + h - 4);
  }

  private layoutMiniatures(
    animateLast: boolean,
    from: { x: number; y: number } | null,
  ): void {
    if (!this.visible) {
      this.hideMiniatures();
      return;
    }
    const count = this.items.length;
    if (count === 0) {
      this.hideMiniatures();
      return;
    }

    const padTop = Math.round(this.height * 0.18);
    const padBottom = Math.round(this.height * 0.16);
    const gap = Math.max(4, Math.round(this.width * 0.012));
    const availableWidth = this.width - gap * (count + 1);
    const maxCardWidth = Math.max(38, Math.floor(availableWidth / count));
    const baseHeight = Math.min(128, this.height - padTop - padBottom);
    const baseWidth = Math.round(baseHeight * 0.75);
    const cardWidth = Math.min(baseWidth, maxCardWidth);
    const cardHeight = Math.max(48, Math.round(cardWidth / 0.75));

    this.cardHeight = cardHeight;
    this.rowY = this.centerY - Math.round((padTop - padBottom) / 2);

    const totalWidth = count * cardWidth + (count - 1) * gap;
    const startX = this.centerX - totalWidth / 2 + cardWidth / 2;

    for (let index = 0; index < this.miniatures.length; index += 1) {
      const mini = this.miniatures[index]!;
      if (index >= count) {
        mini.setVisible(false);
        continue;
      }

      const played = this.items[index]!;
      const slotX = startX + index * (cardWidth + gap);
      const isLast = index === count - 1;
      const wasVisible = mini.isVisible();

      mini.setPlayed(played);
      mini.setVisible(true);

      if (animateLast && isLast && from !== null) {
        this.scene.tweens.killTweensOf(mini.root);
        mini.setRect(from.x, from.y, cardWidth, cardHeight);
        mini.root.setScale(0.55).setAlpha(1);
        this.scene.tweens.add({
          targets: mini.root,
          x: slotX,
          y: this.rowY,
          scale: 1,
          duration: 250,
          ease: 'Quad.easeOut',
        });
      } else {
        mini.root.setScale(1);
        mini.setRect(slotX, this.rowY, cardWidth, cardHeight);
        if (!wasVisible) mini.root.setAlpha(1);
      }
    }
  }

  private hideMiniatures(): void {
    for (const mini of this.miniatures) {
      this.scene.tweens.killTweensOf(mini.root);
      mini.setVisible(false);
      mini.root.setScale(1).setAlpha(1);
    }
  }

  /** Przerywana ramka rysowana odcinkami — bez tekstur i masek. */
  private drawDashedRect(
    graphics: Phaser.GameObjects.Graphics,
    x: number,
    y: number,
    w: number,
    h: number,
    radius: number,
  ): void {
    const dash = Math.max(6, Math.round(Math.min(w, h) * 0.06));
    const gap = Math.max(4, Math.round(dash * 0.6));
    graphics.lineStyle(2, FRAME_COLOR, 0.95);

    const line = (x1: number, y1: number, x2: number, y2: number): void => {
      const length = Math.hypot(x2 - x1, y2 - y1);
      if (length === 0) return;
      const ux = (x2 - x1) / length;
      const uy = (y2 - y1) / length;
      let offset = 0;
      while (offset < length) {
        const end = Math.min(length, offset + dash);
        graphics.beginPath();
        graphics.moveTo(x1 + ux * offset, y1 + uy * offset);
        graphics.lineTo(x1 + ux * end, y1 + uy * end);
        graphics.strokePath();
        offset = end + gap;
      }
    };

    const r = Math.min(radius, Math.floor(Math.min(w, h) / 2));

    // Proste odcinki między narożnikami.
    line(x + r, y, x + w - r, y);
    line(x + w, y + r, x + w, y + h - r);
    line(x + w - r, y + h, x + r, y + h);
    line(x, y + h - r, x, y + r);

    // Narożniki: krótkie łuki z kilku odcinków.
    for (const [cx, cy, start] of [
      [x + r, y + r, Math.PI],
      [x + w - r, y + r, -Math.PI / 2],
      [x + w - r, y + h - r, 0],
      [x + r, y + h - r, Math.PI / 2],
    ] as const) {
      const steps = 4;
      for (let step = 0; step < steps; step += 1) {
        const a1 = start + (step / steps) * (Math.PI / 2);
        const a2 = start + ((step + 0.62) / steps) * (Math.PI / 2);
        graphics.beginPath();
        graphics.moveTo(cx + Math.cos(a1) * r, cy + Math.sin(a1) * r);
        graphics.lineTo(cx + Math.cos(a2) * r, cy + Math.sin(a2) * r);
        graphics.strokePath();
      }
    }
  }
}
