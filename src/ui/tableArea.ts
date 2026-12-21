import Phaser from 'phaser';
import { text } from '../systems/texts';
import type { PlayedCard } from '../systems/table';
import { CardMiniature } from './cardMiniature';
import { crispText } from './textResolution';
import { bodyStyle, smallStyle } from './textStyles';

const FRAME_COLOR = 0x6f63a8;
const TITLE_COLOR = '#c9c2ff';
const STATS_COLOR = '#ffd166';
const MAX_MINIATURES = 8;

/** Docelowa szerokość miniatury i jej proporcje (120×160). */
const MINI_WIDTH = 120;
const MINI_ASPECT = 4 / 3;
/** Minimalna szerokość miniatury, zanim karty zaczną na siebie zachodzić. */
const MIN_MINI_WIDTH = 72;
/** Odstęp podpisu od bloku miniatur. */
const TITLE_GAP = 12;
/** Minimalna wysokość wiersza na efekt nad miniaturą. */
const EFFECT_ROW = 28;
/** Odstęp między kartą a dolnym licznikiem. */
const CARD_STATS_GAP = 8;
const FRAME_PAD_Y = 6;

/**
 * Stół walki: przerywana ramka z podpisem „Zagrane w tej turze” przy górnej
 * krawędzi, wierszem efektów (min. 28 px) nad każdą miniaturą i licznikiem
 * „Ta tura: obrażenia X, tarcza Y” przy dolnej krawędzi.
 *
 * Wysokość ramki liczy się z zawartości: rośnie wraz z miniaturami, a przy
 * 5 kartach miniatury zwężają się i lekko zachodzą na siebie.
 * Moduł tylko rysuje to, co dostaje z `systems/table.ts`.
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
  private maxHeight = 174;
  private frameHeight = 120;
  private cardHeight = Math.round(MINI_WIDTH * MINI_ASPECT);
  private rowY = 0;

  constructor(scene: Phaser.Scene, maxMiniatures = MAX_MINIATURES) {
    this.scene = scene;
    this.frame = scene.add.graphics();
    this.title = crispText(scene, 0, 0, text('battle.tableTitle'), bodyStyle(24, TITLE_COLOR, {
        align: 'center',
      }))
      .setOrigin(0.5, 0)
      .setPadding(1);
    this.stats = crispText(scene, 0, 0, '', smallStyle(STATS_COLOR, {
        align: 'center',
      }))
      .setOrigin(0.5, 1)
      .setPadding(1);
    this.miniatures = Array.from({ length: maxMiniatures }, () => new CardMiniature(scene));
  }

  /** Ustawia środek i maksymalny rozmiar ramki stołu. */
  setRect(centerX: number, centerY: number, width: number, height: number): void {
    this.centerX = Math.round(centerX);
    this.centerY = Math.round(centerY);
    this.width = Math.max(80, Math.round(width));
    this.maxHeight = Math.max(80, Math.round(height));
    this.layout(false, null);
  }

  setVisible(visible: boolean): void {
    this.visible = visible;
    this.frame.setVisible(visible);
    this.title.setVisible(visible);
    this.stats.setVisible(visible);
    if (!visible) this.hideMiniatures();
    else this.layout(false, null);
  }

  /** Wstawia karty zagrane w tej turze; `from` animuje ostatnią z punktu startu. */
  setItems(
    items: readonly PlayedCard[],
    animateFrom: { x: number; y: number } | null = null,
  ): void {
    this.items = items;
    this.setStats(items);
    this.layout(animateFrom !== null, animateFrom);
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
    return { x: this.centerX, y: this.centerY + this.frameHeight / 2 };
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

  /**
   * Jeden przebieg układu: wysokość ramki z zawartości, podpis u góry,
   * wiersz efektów, miniatury i licznik u dołu.
   */
  private layout(animateLast: boolean, from: { x: number; y: number } | null): void {
    const w = this.width;
    const count = this.items.length;
    const padX = Math.max(10, Math.round(w * 0.025));

    // Najpierw ustaw teksty efektów, żeby znać wysokość wiersza nad kartami.
    let maxEffectHeight = 0;
    for (let index = 0; index < count; index += 1) {
      const mini = this.miniatures[index];
      if (mini === undefined) break;
      mini.setPlayed(this.items[index]!);
      maxEffectHeight = Math.max(maxEffectHeight, mini.getEffectHeight());
    }
    const effectRow = Math.max(EFFECT_ROW, Math.round(maxEffectHeight) + 2);

    const titleHeight = this.title.height;
    const statsHeight = this.stats.height;
    const fixedHeight =
      FRAME_PAD_Y + titleHeight + TITLE_GAP + effectRow + CARD_STATS_GAP + statsHeight + FRAME_PAD_Y;
    const availableCardHeight = Math.max(48, this.maxHeight - fixedHeight);

    let cardWidth = 0;
    let cardHeight = 0;
    let spacing = 0;
    if (count > 0) {
      const gap = count > 1 ? Math.max(6, Math.round(w * 0.015)) : 0;
      const innerWidth = Math.max(40, w - padX * 2);
      const fitWidth = Math.floor((innerWidth - gap * (count - 1)) / count);
      cardWidth = Math.min(MINI_WIDTH, fitWidth);
      if (cardWidth < MIN_MINI_WIDTH) cardWidth = MIN_MINI_WIDTH;

      cardHeight = Math.round(cardWidth * MINI_ASPECT);
      if (cardHeight > availableCardHeight) {
        cardHeight = availableCardHeight;
        cardWidth = Math.max(32, Math.round(cardHeight / MINI_ASPECT));
        cardHeight = Math.round(cardWidth * MINI_ASPECT);
      }

      if (count > 1) {
        const naturalTotal = count * cardWidth + (count - 1) * gap;
        spacing = naturalTotal <= innerWidth
          ? cardWidth + gap
          : Math.max(cardWidth * 0.45, (innerWidth - cardWidth) / (count - 1));
      }
    }

    const neededHeight = fixedHeight + cardHeight;
    const frameHeight = Math.max(96, Math.min(this.maxHeight, neededHeight));
    const frameTop = this.centerY - Math.round(frameHeight / 2);
    const frameBottom = frameTop + frameHeight;
    const left = this.centerX - w / 2;

    this.frameHeight = frameHeight;
    this.cardHeight = cardHeight;

    this.frame.clear();
    if (count > 0) {
      this.frame.fillStyle(0x1b1730, 0.55);
      this.frame.fillRoundedRect(left, frameTop, w, frameHeight, 10);
    }
    this.drawDashedRect(this.frame, left, frameTop, w, frameHeight, 10);

    this.title.setPosition(this.centerX, frameTop + FRAME_PAD_Y);
    this.stats.setPosition(this.centerX, frameBottom - FRAME_PAD_Y);

    if (!this.visible) {
      this.hideMiniatures();
      return;
    }
    if (count === 0) {
      this.hideMiniatures();
      return;
    }

    // Podpis → 12 px → wiersz efektu → miniatura.
    const effectRowTop = frameTop + FRAME_PAD_Y + titleHeight + TITLE_GAP;
    const cardTop = effectRowTop + effectRow;
    this.rowY = Math.round(cardTop + cardHeight / 2);

    const totalWidth = cardWidth + spacing * (count - 1);
    const startX = this.centerX - totalWidth / 2 + cardWidth / 2;

    for (let index = 0; index < this.miniatures.length; index += 1) {
      const mini = this.miniatures[index]!;
      if (index >= count) {
        mini.setVisible(false);
        continue;
      }

      const played = this.items[index]!;
      const slotX = Math.round(startX + index * spacing);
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
