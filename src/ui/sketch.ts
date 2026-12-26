import Phaser from 'phaser';
import { PixelButton, type IconPainter } from './pixelButton';
import { crispText } from './textResolution';
import { TEXT_COLORS, bodyStyle, fitBodySize, fitLineSize, titleStyle } from './textStyles';

export interface BoxStyle {
  readonly fill?: number;
  readonly alpha?: number;
  readonly stroke?: number;
  readonly strokeWidth?: number;
  readonly radius?: number;
}

export interface TextOptions {
  readonly size?: number;
  readonly color?: string;
  readonly align?: 'left' | 'center' | 'right';
  /** Napis może się zawinąć (domyślnie jedna linia, w razie potrzeby mniejsza). */
  readonly wrap?: boolean;
  readonly title?: boolean;
}

/**
 * Rysuje ekran z prostych klocków we wskazanym kontenerze. Ekran zmienia się
 * tylko po dotknięciu, więc scena czyści kontener i rysuje go od nowa.
 * Współrzędne wszędzie liczą się od lewego górnego rogu.
 */
export class Sketch {
  private graphics: Phaser.GameObjects.Graphics | null = null;

  constructor(
    readonly scene: Phaser.Scene,
    readonly root: Phaser.GameObjects.Container,
  ) {}

  box(x: number, y: number, width: number, height: number, style: BoxStyle): this {
    const g = this.paint();
    const radius = style.radius ?? 0;
    if (style.fill !== undefined) {
      g.fillStyle(style.fill, style.alpha ?? 1);
      if (radius > 0) g.fillRoundedRect(x, y, width, height, radius);
      else g.fillRect(x, y, width, height);
    }
    if (style.stroke !== undefined) {
      const line = style.strokeWidth ?? 3;
      g.lineStyle(line, style.stroke, 1);
      const half = line / 2;
      if (radius > 0) g.strokeRoundedRect(x + half, y + half, width - line, height - line, radius);
      else g.strokeRect(x + half, y + half, width - line, height - line);
    }
    return this;
  }

  /** Wspólna warstwa kształtów; po napisie albo obrazku powstaje nowa, nad nimi. */
  paint(): Phaser.GameObjects.Graphics {
    if (this.graphics === null) {
      this.graphics = this.scene.add.graphics();
      this.root.add(this.graphics);
    }
    return this.graphics;
  }

  add<T extends Phaser.GameObjects.GameObject>(object: T): T {
    this.root.add(object);
    this.graphics = null;
    return object;
  }

  text(
    x: number,
    y: number,
    width: number,
    height: number,
    content: string,
    options: TextOptions = {},
  ): Phaser.GameObjects.Text {
    const { align = 'left', wrap = false, color = TEXT_COLORS.body, title = false } = options;
    const wanted = options.size ?? 24;
    const fit = wrap ? fitBodySize : fitLineSize;
    const style = title
      ? titleStyle(wanted, color, { align })
      : bodyStyle(fit(content, width, wanted), color, { align });
    const originX = align === 'left' ? 0 : align === 'right' ? 1 : 0.5;
    const label = crispText(this.scene, x + width * originX, y + height / 2, content, style)
      .setOrigin(originX, 0.5)
      .setPadding(2);
    if (wrap) label.setWordWrapWidth(width);
    return this.add(label);
  }

  /** Kolorowe kawałki jednej linii, np. „Srebro: ” i zielone „3”. */
  line(
    x: number,
    y: number,
    size: number,
    parts: ReadonlyArray<readonly [string, string]>,
  ): this {
    let left = x;
    for (const [content, color] of parts) {
      const label = crispText(this.scene, left, y, content, bodyStyle(size, color)).setOrigin(0, 0);
      this.add(label);
      left += label.width;
    }
    return this;
  }

  image(
    key: string,
    x: number,
    y: number,
    scale: number,
    frame?: number,
  ): Phaser.GameObjects.Image {
    return this.add(this.scene.add.image(x, y, key, frame).setOrigin(0, 0).setScale(scale));
  }

  /** Niewidzialne pole dotyku nad tym, co narysowano. */
  tap(
    x: number,
    y: number,
    width: number,
    height: number,
    onTap: () => void,
    event: 'down' | 'up' = 'up',
  ): void {
    const zone = this.scene.add.zone(x, y, width, height).setOrigin(0, 0).setInteractive();
    zone.on(
      event === 'down' ? Phaser.Input.Events.POINTER_DOWN : Phaser.Input.Events.POINTER_UP,
      onTap,
    );
    this.add(zone);
  }

  button(
    x: number,
    y: number,
    width: number,
    height: number,
    label: string,
    onClick: () => void,
    options: { readonly size?: number; readonly icon?: IconPainter } = {},
  ): PixelButton {
    const button = new PixelButton(this.scene, {
      label,
      onClick,
      ...(options.icon === undefined ? {} : { icon: options.icon }),
    });
    button.setRect(x + width / 2, y + height / 2, width, height, options.size ?? 26);
    this.add(button.root);
    return button;
  }

  /** Żółty przycisk głównej akcji. */
  gold(x: number, y: number, width: number, height: number, label: string, onClick: () => void): void {
    this.box(x, y, width, height, { fill: 0xffd166, radius: 10 });
    this.box(x, y + height - 6, width, 6, { fill: 0xc8962e, radius: 3 });
    this.text(x + 6, y - 2, width - 12, height, label, { size: 30, color: '#241a2c', align: 'center' });
    this.tap(x, y, width, height, onClick);
  }

  panel(x: number, y: number, width: number, height: number): this {
    return this.box(x, y, width, height, {
      fill: 0x1c1830,
      alpha: 0.96,
      stroke: 0x4a4270,
      radius: 14,
    });
  }
}
