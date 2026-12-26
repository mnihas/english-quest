import type Phaser from 'phaser';
import { ModalPanel } from './modalPanel';
import { panelText } from './panelParts';
import { TEXT_COLORS, bodySize, bodyStyle, titleStyle } from './textStyles';

const PADDING = 20;
const GAP = 8;

/** Okienko po pudle albo zgaszonej lampie: dobra para słów lub zdanie z tłumaczeniem. */
export class MineRevealPanel {
  private readonly modal: ModalPanel;
  private readonly title: Phaser.GameObjects.Text;
  private readonly main: Phaser.GameObjects.Text;
  private readonly sub: Phaser.GameObjects.Text;
  private opened = false;

  constructor(scene: Phaser.Scene) {
    const center = { align: 'center' };
    this.modal = new ModalPanel(scene);
    this.title = panelText(scene, titleStyle(16, TEXT_COLORS.title, center));
    this.main = panelText(scene, bodyStyle(34, TEXT_COLORS.question, center), '', 4);
    this.sub = panelText(scene, bodyStyle(24, TEXT_COLORS.version, center));
  }

  /** Pusty tytuł albo tłumaczenie nie zajmują miejsca. */
  open(title: string, main: string, sub: string): void {
    this.opened = true;
    this.title.setText(title).setVisible(title !== '');
    this.main.setText(main).setVisible(true);
    this.sub.setText(sub).setVisible(sub !== '');
    this.modal.show();
  }

  close(): void {
    this.opened = false;
    this.modal.hide();
    for (const label of [this.title, this.main, this.sub]) label.setVisible(false);
  }

  layout(width: number, height: number): void {
    if (!this.opened) return;
    const panelWidth = Math.min(width - 48, 760);
    const panelHeight = Math.min(Math.round(height * 0.52), 270);
    const top = Math.round((height - panelHeight) / 2);
    this.modal.setBackdropSize(width, height);
    this.modal.drawPanel(Math.round((width - panelWidth) / 2), top, panelWidth, panelHeight);

    let y = top + PADDING;
    for (const [label, size] of [
      [this.title, 16],
      [this.main, bodySize(34)],
      [this.sub, bodySize(24)],
    ] as const) {
      if (!label.visible) continue;
      label
        .setFontSize(size)
        .setWordWrapWidth(panelWidth - PADDING * 2)
        .setPosition(width / 2, y);
      y += Math.round(label.getBounds().height) + GAP;
    }
  }
}
