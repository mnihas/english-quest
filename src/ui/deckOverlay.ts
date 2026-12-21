import Phaser from 'phaser';
import type { DeckLists } from '../systems/deck';
import { text } from '../systems/texts';

const FONT = '"Courier New", "Lucida Console", monospace';
const PANEL_FILL = 0x14121f;
const STROKE = 0xffd166;
const TITLE_COLOR = '#ffd166';
const LABEL_COLOR = '#c9c2ff';
const NAME_COLOR = '#f7f3ff';
const HINT_COLOR = '#8f88b0';

/**
 * Okienko „Talia”: trzy listy kart — do dobrania, odrzucone i w ręce.
 * Otwiera się przyciskiem w walce i zamyka dotknięciem ekranu.
 */
export class DeckOverlay {
  private readonly scene: Phaser.Scene;
  private readonly backdrop: Phaser.GameObjects.Rectangle;
  private readonly panel: Phaser.GameObjects.Graphics;
  private readonly title: Phaser.GameObjects.Text;
  private readonly closeHint: Phaser.GameObjects.Text;
  private readonly labels: Phaser.GameObjects.Text[];
  private readonly names: Phaser.GameObjects.Text[];

  private open = false;
  constructor(scene: Phaser.Scene) {
    this.scene = scene;

    this.backdrop = scene.add
      .rectangle(0, 0, 100, 100, 0x0a0913, 0.88)
      .setOrigin(0, 0)
      .setDepth(2000)
      .setVisible(false);
    this.backdrop.setInteractive(
      new Phaser.Geom.Rectangle(0, 0, 100, 100),
      Phaser.Geom.Rectangle.Contains,
    );
    if (this.backdrop.input !== null) this.backdrop.input.enabled = false;
    // Zamykamy na dotknięcie (nie na puszczenie), więc otwarcie przyciskiem
    // nie zamyka okienka tym samym gestem.
    this.backdrop.on(Phaser.Input.Events.POINTER_DOWN, () => this.hide());

    this.panel = scene.add.graphics().setDepth(2001).setVisible(false);
    this.title = scene.add
      .text(0, 0, text('battle.deckTitle'), {
        fontFamily: FONT,
        fontSize: '28px',
        color: TITLE_COLOR,
        fontStyle: 'bold',
        align: 'center',
      })
      .setOrigin(0.5, 0)
      .setPadding(3)
      .setDepth(2002)
      .setVisible(false);

    this.closeHint = scene.add
      .text(0, 0, text('battle.deckClose'), {
        fontFamily: FONT,
        fontSize: '14px',
        color: HINT_COLOR,
        align: 'center',
      })
      .setOrigin(0.5, 1)
      .setPadding(2)
      .setDepth(2002)
      .setVisible(false);

    this.labels = [0, 1, 2].map(() =>
      scene.add
        .text(0, 0, '', {
          fontFamily: FONT,
          fontSize: '16px',
          color: LABEL_COLOR,
          fontStyle: 'bold',
        })
        .setOrigin(0, 0)
        .setPadding(2)
        .setDepth(2002)
        .setVisible(false),
    );

    this.names = [0, 1, 2].map(() =>
      scene.add
        .text(0, 0, '', {
          fontFamily: FONT,
          fontSize: '14px',
          color: NAME_COLOR,
          align: 'left',
          lineSpacing: 3,
        })
        .setOrigin(0, 0)
        .setPadding(2)
        .setDepth(2002)
        .setVisible(false),
    );
  }

  isOpen(): boolean {
    return this.open;
  }

  show(lists: DeckLists): void {
    this.open = true;
    this.backdrop.setVisible(true);
    this.panel.setVisible(true).clear();
    this.title.setVisible(true);
    this.closeHint.setVisible(true);
    for (const label of this.labels) label.setVisible(true);
    for (const name of this.names) name.setVisible(true);
    if (this.backdrop.input !== null) this.backdrop.input.enabled = true;

    const sections = [
      text('battle.deckDraw'),
      text('battle.deckDiscard'),
      text('battle.deckHand'),
    ];
    const entries = [lists.draw, lists.discard, lists.hand];

    for (let index = 0; index < 3; index += 1) {
      const entry = entries[index]!;
      this.labels[index]!.setText(
        text('battle.deckSection', {
          label: sections[index]!,
          n: entry.length,
        }),
      );
      this.names[index]!.setText(
        entry.length > 0 ? entry.join(' · ') : text('battle.deckEmpty'),
      );
    }

    this.layout();
  }

  hide(): void {
    if (!this.open) return;
    this.open = false;
    this.backdrop.setVisible(false);
    if (this.backdrop.input !== null) this.backdrop.input.enabled = false;
    this.panel.setVisible(false).clear();
    this.title.setVisible(false);
    this.closeHint.setVisible(false);
    for (const label of this.labels) label.setVisible(false);
    for (const name of this.names) name.setVisible(false);
  }

  /** Układa okienko po otwarciu i po obróceniu ekranu. */
  layout(): void {
    if (!this.open) return;

    const width = this.scene.scale.width;
    const height = this.scene.scale.height;
    const unit = Math.min(width, height);
    const landscape = width >= height;
    const margin = Math.max(10, Math.round(unit * 0.025));
    const pad = Math.max(14, Math.round(unit * 0.035));
    const panelWidth = width - margin * 2;
    const panelHeight = height - margin * 2;
    const left = margin + pad;
    const right = width - margin - pad;
    const top = margin + pad;
    const bottom = height - margin - pad;

    this.backdrop.setSize(width, height);
    if (this.backdrop.input !== null) {
      const hitArea = this.backdrop.input.hitArea as Phaser.Geom.Rectangle;
      hitArea.width = width;
      hitArea.height = height;
    }

    this.panel.clear();
    this.panel.fillStyle(PANEL_FILL, 0.98);
    this.panel.fillRoundedRect(margin, margin, panelWidth, panelHeight, 10);
    this.panel.lineStyle(3, STROKE, 1);
    this.panel.strokeRoundedRect(margin, margin, panelWidth, panelHeight, 10);

    const titleFont = Phaser.Math.Clamp(Math.round(unit * 0.055), 22, 40);
    this.title
      .setFontSize(titleFont)
      .setPosition(Math.round(width / 2), top);

    const hintFont = Phaser.Math.Clamp(Math.round(unit * 0.026), 12, 18);
    this.closeHint
      .setFontSize(hintFont)
      .setPosition(Math.round(width / 2), bottom);
    const hintHeight = Math.round(hintFont * 1.5);
    const titleHeight = Math.round(titleFont * 1.5);

    const contentTop = top + titleHeight;
    const contentBottom = bottom - hintHeight;
    const contentHeight = Math.max(40, contentBottom - contentTop);
    const labelFont = Phaser.Math.Clamp(Math.round(unit * 0.026), 13, 19);
    const nameFont = Phaser.Math.Clamp(Math.round(unit * 0.022), 11, 17);
    const labelHeight = Math.round(labelFont * 1.5);

    if (landscape) {
      const gap = Math.max(12, Math.round(unit * 0.03));
      const columnWidth = Math.floor((right - left - gap * 2) / 3);
      for (let index = 0; index < 3; index += 1) {
        const columnLeft = left + index * (columnWidth + gap);
        this.labels[index]!
          .setFontSize(labelFont)
          .setWordWrapWidth(columnWidth)
          .setPosition(Math.round(columnLeft), contentTop);
        this.names[index]!
          .setFontSize(nameFont)
          .setWordWrapWidth(columnWidth)
          .setPosition(Math.round(columnLeft), contentTop + labelHeight);
      }
    } else {
      const gap = Math.max(10, Math.round(unit * 0.022));
      const rowHeight = Math.floor((contentHeight - gap * 2) / 3);
      for (let index = 0; index < 3; index += 1) {
        const rowTop = contentTop + index * (rowHeight + gap);
        this.labels[index]!
          .setFontSize(labelFont)
          .setWordWrapWidth(right - left)
          .setPosition(left, rowTop);
        this.names[index]!
          .setFontSize(nameFont)
          .setWordWrapWidth(right - left)
          .setPosition(left, rowTop + labelHeight);
      }
    }
  }
}
