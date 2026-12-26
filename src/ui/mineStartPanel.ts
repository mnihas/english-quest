import type Phaser from 'phaser';
import type { SafeAreaInsets } from '../systems/layout';
import { layoutMineStart } from '../systems/mineLayout';
import { text } from '../systems/texts';
import { ModalPanel } from './modalPanel';
import { panelButton, panelText, placeButton, placeText } from './panelParts';
import type { PixelButton } from './pixelButton';
import { TEXT_COLORS, bodySize, bodyStyle, titleStyle } from './textStyles';

export interface MineStartCallbacks {
  readonly onStart: (level: number) => void;
  readonly onCancel: () => void;
  readonly onHelp: () => void;
  readonly onWorkshop: () => void;
}

/** Okienko wyboru przystanku windy przed wyprawą (W-95). */
export class MineStartPanel {
  private readonly modal: ModalPanel;
  private readonly title: Phaser.GameObjects.Text;
  private readonly hint: Phaser.GameObjects.Text;
  private readonly stops: PixelButton[];
  private readonly cancel: PixelButton;
  private readonly help: PixelButton;
  private readonly workshop: PixelButton;
  private opened = false;

  constructor(scene: Phaser.Scene, levels: readonly number[], callbacks: MineStartCallbacks) {
    this.modal = new ModalPanel(scene);
    const center = { align: 'center' };
    this.title = panelText(
      scene,
      titleStyle(24, TEXT_COLORS.title, center),
      text('mine.start.title'),
      3,
    );
    this.hint = panelText(scene, bodyStyle(24, TEXT_COLORS.body, center), text('mine.start.hint'));
    this.stops = levels.map((level) =>
      panelButton(scene, text('mine.start.level', { n: level }), () => callbacks.onStart(level)),
    );
    this.cancel = panelButton(scene, text('mine.start.cancel'), callbacks.onCancel);
    this.help = panelButton(scene, text('mine.tutorial.button'), callbacks.onHelp);
    this.workshop = panelButton(scene, text('mine.workshop.title'), callbacks.onWorkshop);
  }

  isOpen(): boolean {
    return this.opened;
  }

  open(): void {
    this.opened = true;
    this.modal.show();
    this.showContent(true);
  }

  close(): void {
    if (!this.opened) return;
    this.opened = false;
    this.modal.hide();
    this.showContent(false);
  }

  /** Zielony przycisk „Warsztat”, gdy coś można kupić (W-111). */
  setCanBuy(canBuy: boolean): void {
    this.workshop.setTone(canBuy ? 'correct' : 'normal');
  }

  layout(width: number, height: number, insets: SafeAreaInsets): void {
    if (!this.opened) return;
    const l = layoutMineStart(width, height, insets, this.stops.length);
    this.modal.setBackdropSize(width, height);
    this.modal.drawPanel(l.panel.x, l.panel.y, l.panel.width, l.panel.height);
    placeText(this.title, l.title, 24);
    placeText(this.hint, l.hint, bodySize(24));
    this.stops.forEach((button, index) => {
      const place = l.stops[index];
      if (place !== undefined) placeButton(button, place);
    });
    placeButton(this.cancel, l.cancel);
    placeButton(this.help, l.help);
    placeButton(this.workshop, l.workshop);
  }

  private showContent(visible: boolean): void {
    this.title.setVisible(visible);
    this.hint.setVisible(visible);
    for (const button of [...this.stops, this.cancel, this.help, this.workshop]) {
      button.setVisible(visible);
    }
  }
}
