import type Phaser from 'phaser';
import type { Rect } from '../systems/layout';
import { text } from '../systems/texts';
import { UPGRADE_IDS, type UpgradeBadge } from '../systems/workshop';
import { crispText } from './textResolution';
import { TEXT_COLORS, bodyStyle } from './textStyles';
import { workshopArtTexture } from './workshopArtTextures';

/** Rysunek 16×16 z warsztatu w skali 2 (32×32). */
const ICON_SCALE = 2;
const ICON_SIZE = 16 * ICON_SCALE;

/**
 * Kupione ulepszenia w czasie wyprawy (W-120): rysunek w kolorze poziomu
 * i zysk pod nim, np. „+25%”. Bez zakupów nic nie widać.
 */
export class MineUpgradeBadges {
  private readonly panel: Phaser.GameObjects.Graphics;
  private readonly icons: Phaser.GameObjects.Image[];
  private readonly labels: Phaser.GameObjects.Text[];

  constructor(private readonly scene: Phaser.Scene) {
    this.panel = scene.add.graphics().setDepth(9);
    this.icons = UPGRADE_IDS.map(() =>
      scene.add.image(0, 0, '__DEFAULT').setOrigin(0.5, 0).setScale(ICON_SCALE).setDepth(10),
    );
    this.labels = UPGRADE_IDS.map(() =>
      crispText(scene, 0, 0, '', bodyStyle(20, TEXT_COLORS.body, { align: 'center' }))
        .setOrigin(0.5, 0)
        .setPadding(2)
        .setDepth(10),
    );
  }

  layout(slots: readonly Rect[], badges: readonly UpgradeBadge[]): void {
    this.panel.clear();
    const first = slots[0];
    const last = slots[badges.length - 1];
    if (first !== undefined && last !== undefined) {
      this.panel.fillStyle(0x14121f, 0.82);
      this.panel.fillRoundedRect(first.x - 4, first.y, last.x + last.width - first.x + 8, first.height, 8);
    }
    for (let index = 0; index < this.icons.length; index += 1) {
      const icon = this.icons[index]!;
      const label = this.labels[index]!;
      const slot = slots[index];
      const badge = badges[index];
      const visible = slot !== undefined && badge !== undefined;
      icon.setVisible(visible);
      label.setVisible(visible);
      if (!visible) continue;
      const centerX = slot.x + Math.round(slot.width / 2);
      icon
        .setTexture(workshopArtTexture(this.scene, badge.id, badge.level))
        .setPosition(centerX, slot.y + 4);
      label
        .setText(text(`mine.upgrade.${badge.id}`, { n: badge.gain }))
        .setPosition(centerX, slot.y + ICON_SIZE + 4);
    }
  }
}
