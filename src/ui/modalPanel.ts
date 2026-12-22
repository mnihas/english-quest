import Phaser from 'phaser';

const BACKDROP_COLOR = 0x0a0913;
const PANEL_FILL = 0x1b1730;
const PANEL_ALPHA = 0.98;
const STROKE_COLOR = 0xffd166;
const STROKE_ALPHA = 0.95;
const STROKE_WIDTH = 3;
const RADIUS = 12;

export interface ModalPanelConfig {
  /** Przyciemnienie tła (0–1). Domyślnie jak w okienku odpowiedzi (UI.md 3.2). */
  backdropAlpha?: number;
  backdropDepth?: number;
  /** Domyślnie o jeden więcej niż tło. */
  panelDepth?: number;
  panelFill?: number;
  panelAlpha?: number;
  strokeColor?: number;
  strokeAlpha?: number;
  radius?: number;
  /** Wołane po dotknięciu przyciemnionego tła, np. żeby zamknąć okienko. */
  onBackdropDown?: () => void;
}

/**
 * Przyciemnione tło blokujące dotyk i panel z ramką — wspólne dla okienek gry
 * (pytanie, wyjście, ustawienia, „Talia”). Domyślne kolory, rozmiary i głębokości
 * odpowiadają okienku odpowiedzi; inne okienka podają tylko to, czym się różnią.
 */
export class ModalPanel {
  readonly backdrop: Phaser.GameObjects.Rectangle;
  readonly panel: Phaser.GameObjects.Graphics;

  private readonly panelFill: number;
  private readonly panelAlpha: number;
  private readonly strokeColor: number;
  private readonly strokeAlpha: number;
  private readonly radius: number;

  constructor(scene: Phaser.Scene, config: ModalPanelConfig = {}) {
    const backdropDepth = config.backdropDepth ?? 1500;
    this.panelFill = config.panelFill ?? PANEL_FILL;
    this.panelAlpha = config.panelAlpha ?? PANEL_ALPHA;
    this.strokeColor = config.strokeColor ?? STROKE_COLOR;
    this.strokeAlpha = config.strokeAlpha ?? STROKE_ALPHA;
    this.radius = config.radius ?? RADIUS;

    this.backdrop = scene.add
      .rectangle(0, 0, 100, 100, BACKDROP_COLOR, config.backdropAlpha ?? 0.72)
      .setOrigin(0, 0)
      .setDepth(backdropDepth)
      .setVisible(false);
    this.backdrop.setInteractive(
      new Phaser.Geom.Rectangle(0, 0, 100, 100),
      Phaser.Geom.Rectangle.Contains,
    );
    if (this.backdrop.input !== null) this.backdrop.input.enabled = false;
    if (config.onBackdropDown !== undefined) {
      this.backdrop.on(Phaser.Input.Events.POINTER_DOWN, config.onBackdropDown);
    }

    this.panel = scene.add
      .graphics()
      .setDepth(config.panelDepth ?? backdropDepth + 1)
      .setVisible(false);
  }

  /** Pokazuje tło (i zaczyna blokować dotyk) oraz panel. */
  show(): void {
    this.backdrop.setVisible(true);
    if (this.backdrop.input !== null) this.backdrop.input.enabled = true;
    this.panel.setVisible(true);
  }

  /** Chowa tło i panel; dotyk znowu przechodzi do gry. */
  hide(): void {
    this.backdrop.setVisible(false);
    if (this.backdrop.input !== null) this.backdrop.input.enabled = false;
    this.panel.setVisible(false).clear();
  }

  /** Rozciąga tło na cały ekran i pole dotyku. */
  setBackdropSize(width: number, height: number): void {
    this.backdrop.setSize(width, height);
    if (this.backdrop.input !== null) {
      const hitArea = this.backdrop.input.hitArea as Phaser.Geom.Rectangle;
      hitArea.width = width;
      hitArea.height = height;
    }
  }

  /** Rysuje panel z zaokrągloną żółtą ramką. */
  drawPanel(x: number, y: number, width: number, height: number): void {
    this.panel.clear();
    this.panel.fillStyle(this.panelFill, this.panelAlpha);
    this.panel.fillRoundedRect(x, y, width, height, this.radius);
    this.panel.lineStyle(STROKE_WIDTH, this.strokeColor, this.strokeAlpha);
    this.panel.strokeRoundedRect(x, y, width, height, this.radius);
  }
}
