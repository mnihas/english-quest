import Phaser from 'phaser';
import { text } from '../systems/texts';
import type { GameEntry } from '../systems/types';
import { crispText } from './textResolution';
import { TEXT_COLORS, bodySize, bodyStyle, titleSize, titleStyle } from './textStyles';

const CARD_FILL = 0x1b1730;
const CARD_ACTIVE_FILL = 0x252044;
const CARD_BORDER = 0xffd166;
const MEDAL_COLORS: Record<string, number> = {
  bronze: 0xcd7f32,
  silver: 0xc0c0c8,
  gold: 0xffd166,
};

export interface GameCardConfig {
  entry: GameEntry;
  onClick: () => void;
}

/**
 * Duże pole mini gry na ekranie wyboru (W-97): tytuł, rekord i medal.
 * Wygląd i zachowanie są wspólne dla wszystkich gier z `games.json`,
 * więc dodanie następnej gry nie wymaga nowego ekranu.
 */
export class GameCard {
  readonly root: Phaser.GameObjects.Container;

  private readonly graphics: Phaser.GameObjects.Graphics;
  private readonly title: Phaser.GameObjects.Text;
  private readonly detail: Phaser.GameObjects.Text;
  private readonly medalLabel: Phaser.GameObjects.Text;
  private readonly medalGraphics: Phaser.GameObjects.Graphics;
  private width = 280;
  private height = 200;
  private pressed = false;
  private medal: string | null = null;

  constructor(scene: Phaser.Scene, private readonly config: GameCardConfig) {
    this.graphics = scene.add.graphics();
    this.title = crispText(scene, 0, 0, text(config.entry.titleKey), titleStyle(24, TEXT_COLORS.title, {
        align: 'center',
      }))
      .setOrigin(0.5, 0)
      .setPadding(3);
    this.detail = crispText(scene, 0, 0, '', bodyStyle(24, TEXT_COLORS.body, { align: 'center' }))
      .setOrigin(0.5, 0)
      .setPadding(2);
    this.medalGraphics = scene.add.graphics();
    this.medalLabel = crispText(scene, 0, 0, '', bodyStyle(22, TEXT_COLORS.version, { align: 'center' }))
      .setOrigin(0.5, 0)
      .setPadding(2);

    this.root = scene.add.container(0, 0, [
      this.graphics,
      this.title,
      this.detail,
      this.medalGraphics,
      this.medalLabel,
    ]);
    this.root.setSize(this.width, this.height);
    this.root.setInteractive(
      new Phaser.Geom.Rectangle(0, 0, this.width, this.height),
      Phaser.Geom.Rectangle.Contains,
    );
    this.root.on(Phaser.Input.Events.POINTER_DOWN, () => {
      this.pressed = true;
      this.root.setAlpha(0.8);
    });
    this.root.on(Phaser.Input.Events.POINTER_UP, () => {
      if (!this.pressed) return;
      this.pressed = false;
      this.root.setAlpha(1);
      this.config.onClick();
    });
    this.root.on(Phaser.Input.Events.POINTER_OUT, () => {
      this.pressed = false;
      this.root.setAlpha(1);
    });
  }

  setDepth(depth: number): void {
    this.root.setDepth(depth);
  }

  setRect(x: number, y: number, width: number, height: number): void {
    this.width = Math.max(1, Math.round(width));
    this.height = Math.max(1, Math.round(height));
    this.root.setPosition(Math.round(x), Math.round(y));
    const hitArea = this.root.input?.hitArea as Phaser.Geom.Rectangle | undefined;
    if (hitArea !== undefined) {
      hitArea.width = this.width;
      hitArea.height = this.height;
    }
    this.draw();
  }

  /** Odświeża teksty po zmianie języka gry (W-93). */
  refresh(detail: string, medal: string | null): void {
    this.title.setText(text(this.config.entry.titleKey));
    this.detail.setText(detail);
    this.medalLabel.setText(medal ?? '');
    this.medal = medal;

    this.title.setFontSize(titleSize(24));
    this.detail.setFontSize(bodySize(24));
    this.medalLabel.setFontSize(bodySize(22));
    this.title.setWordWrapWidth(this.width - 24);
    this.detail.setWordWrapWidth(this.width - 24);
    this.medalLabel.setWordWrapWidth(this.width - 24);

    this.draw();
  }

  private draw(): void {
    const w = this.width;
    const h = this.height;
    this.graphics.clear();
    this.graphics.fillStyle(CARD_FILL, 1);
    this.graphics.fillRoundedRect(0, 0, w, h, 14);
    this.graphics.fillStyle(CARD_ACTIVE_FILL, 0.35);
    this.graphics.fillRoundedRect(0, 0, w, h, 14);
    this.graphics.lineStyle(4, CARD_BORDER, 0.95);
    this.graphics.strokeRoundedRect(0, 0, w, h, 14);

    const titleY = Math.round(h * 0.12);
    this.title.setPosition(w / 2, titleY);
    const titleBottom = Math.round(this.title.getBounds().bottom);

    const detailY = titleBottom + Math.round(h * 0.04);
    this.detail.setPosition(w / 2, detailY);
    const detailBottom = Math.round(this.detail.getBounds().bottom);

    const medal = this.medal;
    const medalColor = medal === null ? null : MEDAL_COLORS[medal] ?? null;
    this.medalGraphics.clear();
    const medalTop = detailBottom + Math.round(h * 0.05);
    if (medalColor !== null && medalColor !== undefined) {
      const cx = w / 2;
      const cy = medalTop + 18;
      this.medalGraphics.fillStyle(medalColor, 1);
      this.medalGraphics.fillCircle(cx, cy, 14);
      this.medalGraphics.lineStyle(2, 0x14121f, 1);
      this.medalGraphics.strokeCircle(cx, cy, 14);
      this.medalLabel.setPosition(cx, cy + 18);
    } else {
      this.medalLabel.setPosition(w / 2, medalTop);
    }
  }
}
