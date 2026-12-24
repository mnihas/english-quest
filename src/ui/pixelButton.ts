import Phaser from 'phaser';
import { crispText } from './textResolution';
import { bodySize, bodyStyle } from './textStyles';

export type ButtonTone = 'normal' | 'accent' | 'correct' | 'wrong';

interface ToneStyle {
  /** Kolor tła przycisku. */
  fill: number;
  /** Jaśniejszy pasek u góry — lekki efekt wypukłości. */
  highlight: number;
  /** Kolor ramki. */
  stroke: number;
  /** Kolor tekstu. */
  text: string;
}

const TONES: Record<ButtonTone, ToneStyle> = {
  normal: { fill: 0x2a2545, highlight: 0x4a4270, stroke: 0x8b7fd0, text: '#f2eeff' },
  accent: { fill: 0x2a2545, highlight: 0x4a4270, stroke: 0xffd166, text: '#f2eeff' },
  correct: { fill: 0x1f6b3d, highlight: 0x3fc47a, stroke: 0x9cf7c0, text: '#e6fff0' },
  wrong: { fill: 0x7a2437, highlight: 0xd4536c, stroke: 0xffb0bf, text: '#ffe6eb' },
};

/** Rysuje ikonę w środku przycisku; współrzędne zaczynają się w środku (0, 0). */
export type IconPainter = (
  graphics: Phaser.GameObjects.Graphics,
  width: number,
  height: number,
) => void;

export interface PixelButtonConfig {
  /** Tekst na przycisku. Pusty, gdy przycisk jest tylko ikoną. */
  label?: string;
  /** Ikona rysowana zamiast tekstu. */
  icon?: IconPainter;
  onClick: () => void;
}

/**
 * Duży, dotykowy przycisk w stylu pixel-art.
 *
 * Rysowany z prostokątów (bez plików graficznych), więc jest ostry na każdym
 * ekranie. Cały przycisk jest obszarem dotyku — także margines wokół tekstu.
 * Minimalny rozsądny rozmiar to 56×56 px, czyli więcej niż zalecane 44 pt.
 */
export class PixelButton {
  readonly root: Phaser.GameObjects.Container;

  private readonly graphics: Phaser.GameObjects.Graphics;
  private readonly iconGraphics: Phaser.GameObjects.Graphics;
  private readonly text: Phaser.GameObjects.Text;
  private icon: IconPainter | null;
  private readonly handleClick: () => void;

  private width = 160;
  private height = 64;
  private tone: ButtonTone = 'normal';
  private enabled = true;

  constructor(scene: Phaser.Scene, config: PixelButtonConfig) {
    this.icon = config.icon ?? null;
    this.handleClick = config.onClick;

    this.graphics = scene.add.graphics();
    this.iconGraphics = scene.add.graphics();
    // Etykieta jest zawsze widoczna: pusty napis i tak nic nie rysuje, a dzięki temu
    // `setLabel` nie musi (i nie może) zapomnieć o pokazaniu tekstu.
    // Margines wewnętrzny (`setPadding`) chroni znaki przed przycięciem przez krawędź
    // płótna tekstu — Phaser liczy jego wysokość tylko z metryk liter.
    this.text = crispText(scene, 0, 0, config.label ?? '', bodyStyle(24, TONES.normal.text, {
        align: 'center',
      }))
      .setOrigin(0.5)
      .setPadding(2);

    this.root = scene.add.container(0, 0, [this.graphics, this.iconGraphics, this.text]);
    this.root.setSize(this.width, this.height);
    this.applyHitArea(this.width, this.height);

    this.root.on(Phaser.Input.Events.POINTER_DOWN, () => {
      if (this.enabled) this.root.setAlpha(0.7);
    });
    this.root.on(Phaser.Input.Events.POINTER_UP, () => {
      if (!this.enabled) return;
      this.root.setAlpha(1);
      this.handleClick();
    });
    this.root.on(Phaser.Input.Events.POINTER_OUT, () => {
      this.root.setAlpha(this.enabled ? 1 : 0.85);
    });

    this.applyStyle();
  }

  /** Ustawia pozycję (środek przycisku), rozmiar i wielkość tekstu. */
  setRect(x: number, y: number, width: number, height: number, fontSize = 24): void {
    this.width = Math.max(1, Math.round(width));
    this.height = Math.max(1, Math.round(height));
    this.root.setPosition(Math.round(x), Math.round(y));
    this.applyHitArea(this.width, this.height);
    this.text
      .setFontSize(bodySize(fontSize))
      .setWordWrapWidth(Math.max(24, this.width - Math.round(this.width * 0.1)));
    this.applyStyle();
  }

  setLabel(label: string): void {
    this.text.setText(label);
    this.text.setVisible(true);
  }

  /** Zmienia ikonę przycisku (np. głośnik ↔ przekreślony głośnik). */
  setIcon(icon: IconPainter | null): void {
    this.icon = icon;
    this.applyStyle();
  }

  setTone(tone: ButtonTone): void {
    this.tone = tone;
    this.applyStyle();
  }

  setEnabled(enabled: boolean): void {
    this.enabled = enabled;
    if (this.root.input !== null) {
      this.root.input.enabled = enabled;
    }
    this.root.setAlpha(enabled ? 1 : 0.85);
  }

  /** Ukrywa przycisk i wyłącza jego dotyk (np. gdy pytanie nie ma wymowy). */
  setVisible(visible: boolean): void {
    this.root.setVisible(visible);
    if (this.root.input !== null) {
      this.root.input.enabled = visible && this.enabled;
    }
  }

  /**
   * Obszar dotyku przycisku — poprawiany po obróceniu ekranu.
   *
   * Uwaga: Phaser liczy trafienie w kontener od jego lewego górnego rogu
   * (`displayOrigin` kontenera to zawsze pół szerokości i wysokości),
   * dlatego prostokąt zaczyna się w (0, 0), a nie w środku.
   */
  private applyHitArea(width: number, height: number): void {
    this.root.setSize(width, height);

    if (this.root.input === null) {
      this.root.setInteractive(
        new Phaser.Geom.Rectangle(0, 0, width, height),
        Phaser.Geom.Rectangle.Contains,
      );
      return;
    }

    const hitArea = this.root.input.hitArea as Phaser.Geom.Rectangle;
    hitArea.x = 0;
    hitArea.y = 0;
    hitArea.width = width;
    hitArea.height = height;
  }

  private applyStyle(): void {
    const style = TONES[this.tone];
    const halfWidth = this.width / 2;
    const halfHeight = this.height / 2;
    const edge = Math.max(2, Math.round(this.height * 0.08));

    this.graphics.clear();
    this.graphics.fillStyle(style.fill, 1);
    this.graphics.fillRect(-halfWidth, -halfHeight, this.width, this.height);
    this.graphics.fillStyle(style.highlight, 0.6);
    this.graphics.fillRect(-halfWidth, -halfHeight, this.width, edge);
    this.graphics.fillStyle(0x000000, 0.25);
    this.graphics.fillRect(-halfWidth, halfHeight - edge, this.width, edge);
    this.graphics.lineStyle(Math.max(2, Math.round(this.height * 0.05)), style.stroke, 1);
    this.graphics.strokeRect(-halfWidth, -halfHeight, this.width, this.height);

    this.text.setColor(style.text);

    this.iconGraphics.clear();
    this.iconGraphics.setX(0);
    this.text.setX(0);
    if (this.icon !== null) {
      this.icon(this.iconGraphics, this.width, this.height);
    }

    // Przycisk z ikoną i napisem (np. „Słuchaj”): głośnik po lewej, tekst po prawej.
    // Przyciski tylko z ikoną albo tylko z napisem zostają wyśrodkowane.
    if (this.icon !== null && this.text.text.trim() !== '') {
      const pad = Math.max(8, Math.round(this.height * 0.22));
      const iconSize = Math.min(this.width, this.height);
      const iconCenterX = -this.width / 2 + pad + iconSize / 2;
      const textLeft = iconCenterX + iconSize * 0.25;
      this.iconGraphics.setX(iconCenterX);
      this.text
        .setX((textLeft + this.width / 2) / 2)
        .setWordWrapWidth(Math.max(24, this.width / 2 - textLeft - pad));
    }
  }
}
