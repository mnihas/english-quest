import Phaser from 'phaser';

const FULL_COLOR = 0xe0576a;
const FULL_HIGHLIGHT = 0xff9fb0;
const EMPTY_COLOR = 0x342c4a;

/** Kształt serca w siatce 7×6 pikseli („#” = piksel). */
const HEART_SHAPE = [
  '.##.##.',
  '#######',
  '#######',
  '.#####.',
  '..###..',
  '...#...',
];

const HEART_WIDTH = HEART_SHAPE[0]!.length;
const HEART_HEIGHT = HEART_SHAPE.length;

/**
 * Rząd serc gracza — rysowany pikselami, bez plików graficznych.
 * Puste serca zostają na ekranie (ciemne), żeby dziecko widziało, ile mu zostało.
 */
export class Hearts {
  private readonly graphics: Phaser.GameObjects.Graphics;
  private readonly max: number;

  private value: number;
  private left = 0;
  private top = 0;
  private pixel = 4;

  constructor(scene: Phaser.Scene, max: number) {
    this.max = Math.max(1, max);
    this.value = this.max;
    this.graphics = scene.add.graphics();
  }

  /** Szerokość całego rzędu serc w pikselach ekranu. */
  get width(): number {
    return this.widthFor(this.pixel);
  }

  /** Wysokość serca w pikselach ekranu. */
  get height(): number {
    return this.heightFor(this.pixel);
  }

  /** Szerokość rzędu serc dla podanej wielkości piksela (przed ustawieniem `setRect`). */
  widthFor(pixel: number): number {
    const px = Math.max(2, Math.round(pixel));
    return this.max * HEART_WIDTH * px + (this.max - 1) * Math.max(2, Math.round(px * 1.5));
  }

  /** Wysokość serca dla podanej wielkości piksela. */
  heightFor(pixel: number): number {
    return HEART_HEIGHT * Math.max(2, Math.round(pixel));
  }

  private get gap(): number {
    return Math.max(2, Math.round(this.pixel * 1.5));
  }

  /** Ustawia lewy górny róg rzędu serc i wielkość jednego piksela serca. */
  setRect(x: number, y: number, pixel: number): void {
    this.left = Math.round(x);
    this.top = Math.round(y);
    this.pixel = Math.max(2, Math.round(pixel));
    this.redraw();
  }

  /** Ile serc zostało (0 = przegrana). */
  setValue(value: number): void {
    this.value = Phaser.Math.Clamp(Math.round(value), 0, this.max);
    this.redraw();
  }

  /** Pokazuje lub ukrywa cały rząd serc (np. na ekranie końca runy). */
  setVisible(visible: boolean): void {
    this.graphics.setVisible(visible);
  }

  private redraw(): void {
    this.graphics.clear();

    for (let index = 0; index < this.max; index += 1) {
      const full = index < this.value;
      const originX = this.left + index * (HEART_WIDTH * this.pixel + this.gap);

      for (let row = 0; row < HEART_HEIGHT; row += 1) {
        const line = HEART_SHAPE[row]!;
        for (let column = 0; column < HEART_WIDTH; column += 1) {
          if (line[column] !== '#') continue;

          // Jaśniejsze piksele w lewym górnym rogu serca — lekki połysk.
          const highlight = full && row === 1 && (column === 1 || column === 2);
          this.graphics.fillStyle(
            full ? (highlight ? FULL_HIGHLIGHT : FULL_COLOR) : EMPTY_COLOR,
            1,
          );
          this.graphics.fillRect(
            originX + column * this.pixel,
            this.top + row * this.pixel,
            this.pixel,
            this.pixel,
          );
        }
      }
    }
  }
}
