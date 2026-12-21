import Phaser from 'phaser';
import type { DeckCard } from '../systems/types';
import { FACTION_STYLES } from './factions';

const FONT = '"Courier New", "Lucida Console", monospace';
const CARD_FILL = 0x161226;
const NAME_COLOR = '#f7f3ff';

/**
 * Miniatura karty zagranej w tej turze.
 *
 * Pokazuje tylko nazwę i kolor drużyny. Jeśli zadziałał bonus sojuszu,
 * mała ikonka drużyny w rogu świeci i pulsuje.
 */
export class CardMiniature {
  readonly root: Phaser.GameObjects.Container;

  private readonly scene: Phaser.Scene;
  private readonly base: Phaser.GameObjects.Graphics;
  private readonly badge: Phaser.GameObjects.Graphics;
  private readonly allyGlow: Phaser.GameObjects.Graphics;
  private readonly allyIcon: Phaser.GameObjects.Graphics;
  private readonly nameText: Phaser.GameObjects.Text;

  private card: DeckCard | null = null;
  private allyBonus = false;
  private width = 90;
  private height = 64;
  private pulses: Phaser.Tweens.Tween[] = [];

  constructor(scene: Phaser.Scene) {
    this.scene = scene;
    this.base = scene.add.graphics();
    this.badge = scene.add.graphics();
    this.allyGlow = scene.add.graphics();
    this.allyIcon = scene.add.graphics();
    this.nameText = scene.add
      .text(0, 0, '', {
        fontFamily: FONT,
        fontSize: '12px',
        color: NAME_COLOR,
        fontStyle: 'bold',
        align: 'center',
      })
      .setOrigin(0.5)
      .setPadding(2);

    this.root = scene.add.container(0, 0, [
      this.base,
      this.badge,
      this.allyGlow,
      this.allyIcon,
      this.nameText,
    ]);
    this.root.setVisible(false);
    this.refresh();
  }

  /** Ustawia kartę i informację, czy przy niej zadziałał sojusz. */
  setCard(card: DeckCard, allyBonus: boolean): void {
    if (this.card?.id === card.id && this.allyBonus === allyBonus) {
      this.refresh();
      return;
    }

    this.card = card;
    this.nameText.setText(card.name);

    if (this.allyBonus !== allyBonus) {
      this.allyBonus = allyBonus;
      if (allyBonus) this.startPulse();
      else this.stopPulse();
    }

    this.refresh();
  }

  setRect(x: number, y: number, width: number, height: number): void {
    this.width = Math.max(1, Math.round(width));
    this.height = Math.max(1, Math.round(height));
    this.root.setPosition(Math.round(x), Math.round(y));
    this.refresh();
  }

  setVisible(visible: boolean): void {
    this.root.setVisible(visible);
  }

  isVisible(): boolean {
    return this.root.visible;
  }

  private refresh(): void {
    const w = this.width;
    const h = this.height;
    const minDim = Math.min(w, h);
    const pad = Math.max(3, Math.round(minDim * 0.07));
    const badgeSize = Phaser.Math.Clamp(Math.round(minDim * 0.28), 12, 22);
    const allySize = Phaser.Math.Clamp(Math.round(minDim * 0.2), 9, 16);
    const card = this.card;
    const style = card === null ? null : FACTION_STYLES[card.faction];
    const accent = style?.accent ?? 0x8b7fd0;

    this.base.clear();
    this.base.fillStyle(CARD_FILL, 1);
    this.base.fillRoundedRect(-w / 2, -h / 2, w, h, 6);
    this.base.fillStyle(accent, 0.12);
    this.base.fillRoundedRect(-w / 2, -h / 2, w, h, 6);
    this.base.lineStyle(Math.max(2, Math.round(minDim * 0.06)), accent, 1);
    this.base.strokeRoundedRect(-w / 2, -h / 2, w, h, 6);

    // Ikona drużyny w prawym górnym rogu.
    this.badge.setVisible(card !== null);
    this.badge.setPosition(w / 2 - pad - badgeSize / 2, -h / 2 + pad + badgeSize / 2);
    this.badge.clear();
    if (style !== null) {
      this.badge.fillStyle(accent, 1);
      this.badge.fillCircle(0, 0, badgeSize / 2);
      this.badge.lineStyle(1.5, 0x161226, 1);
      this.badge.strokeCircle(0, 0, badgeSize / 2);
      style.icon(this.badge, badgeSize * 0.6, 0xfff6e8);
    }

    // Nazwa karty — jedyny tekst na miniaturze.
    let font = Phaser.Math.Clamp(Math.round(h * 0.22), 9, 14);
    const nameWidth = Math.max(24, w - badgeSize - pad * 3);
    const applyFont = (): void => {
      this.nameText
        .setFontSize(font)
        .setWordWrapWidth(nameWidth)
        .setPosition(0, h * 0.06);
    };
    applyFont();
    while (font > 8 && this.nameText.getWrappedText().length > 3) {
      font -= 1;
      applyFont();
    }

    // Ikonka sojuszu w lewym dolnym rogu: przy bonusie świeci i pulsuje.
    const allyX = -w / 2 + pad + allySize / 2;
    const allyY = h / 2 - pad - allySize / 2;

    this.allyGlow.setVisible(this.allyBonus && card !== null);
    this.allyGlow.setPosition(allyX, allyY);
    this.allyGlow.clear();
    if (this.allyBonus && style !== null) {
      this.allyGlow.fillStyle(accent, 0.65);
      this.allyGlow.fillCircle(0, 0, allySize * 0.8);
    }

    this.allyIcon.setVisible(card !== null);
    this.allyIcon.setPosition(allyX, allyY);
    this.allyIcon.clear();
    if (style !== null) {
      this.allyIcon.fillStyle(style.badge, 1);
      this.allyIcon.fillCircle(0, 0, allySize / 2);
      style.icon(this.allyIcon, allySize * 0.6, 0xfff6e8);
    }
    this.allyIcon.setAlpha(this.allyBonus ? 1 : 0.55);
  }

  private startPulse(): void {
    this.stopPulse();
    this.pulses.push(
      this.scene.tweens.add({
        targets: [this.allyGlow, this.allyIcon],
        alpha: { from: 0.45, to: 1 },
        scale: { from: 0.9, to: 1.12 },
        duration: 600,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut',
      }),
    );
  }

  private stopPulse(): void {
    for (const pulse of this.pulses) pulse.stop();
    this.pulses = [];
    this.allyGlow.setScale(1).setAlpha(1);
    this.allyIcon.setScale(1);
  }
}
