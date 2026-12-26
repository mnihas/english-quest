import Phaser from 'phaser';
import { text } from '../systems/texts';
import type { WordStageCounts } from '../systems/wordStages';
import { crispText } from './textResolution';
import { TEXT_COLORS, bodySize, bodyStyle } from './textStyles';

/** Kolory czterech stopni znajomości słówka (W-96). */
export const STAGE_COLORS = {
  new: 0x4a4270,
  known: 0x8b7fd0,
  consolidated: 0x5aa9e6,
  mastered: 0x8ef0b0,
} as const;

/**
 * Pasek krainy (W-96): „Opanowane X z Y” i cztery odcienie stopni
 * (nowe, poznane, utrwalone, opanowane). Używany na ekranie wyboru i w podsumowaniu.
 */
export interface RealmBarOptions {
  /** Czy rysować swój napis „Opanowane X z Y” (ekran główny ma go osobno po prawej). */
  showLabel?: boolean;
  /** Stała wysokość samego paska; domyślnie liczona z wysokości pola. */
  barHeight?: number;
}

export class RealmBar {
  private readonly graphics: Phaser.GameObjects.Graphics;
  private readonly label: Phaser.GameObjects.Text;
  private readonly showLabel: boolean;
  private readonly fixedBarHeight: number | null;
  private width = 300;
  private height = 64;
  private counts: WordStageCounts | null = null;

  constructor(scene: Phaser.Scene, depth = 10, options: RealmBarOptions = {}) {
    this.showLabel = options.showLabel ?? true;
    this.fixedBarHeight = options.barHeight ?? null;
    this.graphics = scene.add.graphics().setDepth(depth);
    this.label = crispText(scene, 0, 0, '', bodyStyle(24, TEXT_COLORS.body, { align: 'left' }))
      .setOrigin(0, 0)
      .setPadding(2)
      .setDepth(depth)
      .setVisible(this.showLabel);
  }

  setRect(x: number, y: number, width: number, height: number): void {
    this.width = Math.max(1, Math.round(width));
    this.height = Math.max(1, Math.round(height));
    this.graphics.setPosition(Math.round(x), Math.round(y));
    this.label.setPosition(Math.round(x), Math.round(y));
    if (this.counts !== null) this.draw();
  }

  setDepth(depth: number): void {
    this.graphics.setDepth(depth);
    this.label.setDepth(depth);
  }

  setVisible(visible: boolean): void {
    this.graphics.setVisible(visible);
    this.label.setVisible(visible && this.showLabel);
  }

  update(counts: WordStageCounts): void {
    this.counts = counts;
    this.draw();
  }

  private draw(): void {
    const counts = this.counts;
    if (counts === null) return;
    if (this.showLabel) {
      this.label
        .setText(text('realm.label', { n: counts.mastered, total: counts.total }))
        .setFontSize(bodySize(24));
    }

    const g = this.graphics;
    g.clear();
    const barHeight =
      this.fixedBarHeight ??
      Math.max(12, Math.min(18, Math.round(this.height * 0.28)));
    const radius = Math.min(8, Math.floor(barHeight / 2));
    const barTop = this.fixedBarHeight !== null ? 0 : Math.max(0, this.height - barHeight);
    const barWidth = this.width;
    const total = Math.max(1, counts.total);

    g.fillStyle(0x1b1730, 1);
    g.fillRoundedRect(0, barTop, barWidth, barHeight, radius);

    const segments: Array<[number, number]> = [
      [counts.new, STAGE_COLORS.new],
      [counts.known, STAGE_COLORS.known],
      [counts.consolidated, STAGE_COLORS.consolidated],
      [counts.mastered, STAGE_COLORS.mastered],
    ];
    let cursor = 0;
    for (const [count, color] of segments) {
      if (count <= 0) continue;
      const segmentWidth = (barWidth * count) / total;
      g.fillStyle(color, 1);
      g.fillRect(
        Math.round(cursor),
        barTop + 1,
        Math.max(1, Math.round(segmentWidth)),
        barHeight - 2,
      );
      cursor += segmentWidth;
    }
    g.lineStyle(2, 0x8b7fd0, 0.8);
    g.strokeRoundedRect(0, barTop, barWidth, barHeight, radius);
  }
}
