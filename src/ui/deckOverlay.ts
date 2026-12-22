import Phaser from 'phaser';
import { cardArtTextureKey } from '../systems/cardArt';
import { cardName } from '../systems/cardText';
import type { DeckGroup, DeckGroupLists } from '../systems/deck';
import { text } from '../systems/texts';
import { paintDrawnCardArt } from './cardArtGraphics';
import { FACTION_STYLES } from './factions';
import { ModalPanel } from './modalPanel';
import { crispText } from './textResolution';
import {
  MIN_BODY_SIZE,
  TEXT_COLORS,
  bodySize,
  bodyStyle,
  smallStyle,
  titleSize,
  titleStyle,
} from './textStyles';

const TITLE_COLOR = '#ffd166';
const LABEL_COLOR = '#c9c2ff';
const NAME_COLOR = '#f7f3ff';
const HINT_COLOR = TEXT_COLORS.muted;
const ENTRY_FILL = 0x1b1730;

/** Najmniejsza i największa miniatura w oknie „Talia”. */
const ENTRY_MIN_WIDTH = 84;
const ENTRY_MAX_WIDTH = 120;
/** Największa czcionka nazwy karty; poniżej schodzi do `MIN_BODY_SIZE`. */
const NAME_MAX_FONT = 28;

/** Jedna miniatura w oknie „Talia”: obrazek, nazwa i licznik kopii. */
class OverlayEntry {
  readonly root: Phaser.GameObjects.Container;

  private readonly base: Phaser.GameObjects.Graphics;
  private readonly artGraphics: Phaser.GameObjects.Graphics;
  private readonly artImage: Phaser.GameObjects.Image;
  private readonly nameText: Phaser.GameObjects.Text;
  private readonly countText: Phaser.GameObjects.Text;

  private width = 78;
  private height = 104;

  constructor(scene: Phaser.Scene, private readonly group: DeckGroup) {
    this.base = scene.add.graphics();
    this.artGraphics = scene.add.graphics();
    this.artImage = scene.add.image(0, 0, '__DEFAULT').setVisible(false);
    this.nameText = crispText(scene, 0, 0, cardName(group.card), bodyStyle(NAME_MAX_FONT, NAME_COLOR, {
        align: 'center',
      }))
      .setOrigin(0.5, 1);
    this.countText = crispText(scene, 0, 0, `x${String(group.count)}`, smallStyle('#ffd166'))
      .setOrigin(1, 0)
      .setPadding(1);

    this.root = scene.add.container(0, 0, [
      this.base,
      this.artGraphics,
      this.artImage,
      this.nameText,
      this.countText,
    ]);
    this.root.setDepth(2002);
  }

  setRect(x: number, y: number, width: number, height: number): void {
    this.width = Math.max(30, Math.round(width));
    this.height = Math.max(40, Math.round(height));
    this.root.setPosition(Math.round(x), Math.round(y));
    this.refresh();
  }

  destroy(): void {
    this.root.destroy(true);
  }

  private refresh(): void {
    const w = this.width;
    const h = this.height;
    const style = FACTION_STYLES[this.group.card.faction];
    const accent = style.accent;
    const pad = Math.max(2, Math.round(w * 0.05));

    this.base.clear();
    this.base.fillStyle(ENTRY_FILL, 1);
    this.base.fillRoundedRect(-w / 2, -h / 2, w, h, 4);
    this.base.fillStyle(accent, 0.12);
    this.base.fillRoundedRect(-w / 2, -h / 2, w, h, 4);
    this.base.lineStyle(Math.max(2, Math.round(w * 0.025)), accent, 0.9);
    this.base.strokeRoundedRect(-w / 2, -h / 2, w, h, 4);

    const nameWidth = w - pad * 2;
    const longestWord = cardName(this.group.card)
      .split(/\s+/)
      .reduce((max, word) => Math.max(max, word.length), 0);
    let font = Math.min(NAME_MAX_FONT, Math.max(MIN_BODY_SIZE, Math.round(w * 0.25)));
    let textPad = 1;
    const applyName = (): void => {
      textPad = Math.max(1, Math.round(font * 0.08));
      this.nameText
        .setFontSize(font)
        .setPadding(textPad)
        .setWordWrapWidth(nameWidth);
    };
    applyName();
    // VT323 ma stałą szerokość znaku 0,4 em, więc najdłuższe słowo też musi się zmieścić.
    const nameTooWide = (): boolean =>
      longestWord * font * 0.4 > nameWidth ||
      this.nameText.width - textPad * 2 > nameWidth + 0.5;
    while (
      font > MIN_BODY_SIZE &&
      (this.nameText.getWrappedText().length > 2 || nameTooWide())
    ) {
      font -= 1;
      applyName();
    }

    const nameBottom = h / 2 - pad;
    this.nameText.setPosition(0, Math.round(nameBottom));
    const nameTop = nameBottom - this.nameText.height;

    const artTop = -h / 2 + pad;
    const artBottom = Math.max(artTop, nameTop - Math.max(2, Math.round(pad * 0.5)));
    const maxArtSize = Math.min(w - pad * 2, artBottom - artTop);
    const artScale = Phaser.Math.Clamp(Math.floor(maxArtSize / 16), 2, 4);
    const artY = Math.round((artTop + artBottom) / 2);
    this.artImage.setVisible(false);
    this.artGraphics.clear();
    this.artGraphics.setVisible(false);
    this.artGraphics.setPosition(0, artY);
    this.artImage.setPosition(0, artY).setScale(artScale);

    if (this.group.card.art !== null) {
      this.artImage.setTexture(cardArtTextureKey(this.group.card.art)).setVisible(true);
    } else {
      paintDrawnCardArt(this.artGraphics, this.group.card.id, artScale * 16, accent);
      this.artGraphics.setVisible(true);
    }

    this.countText
      .setFontSize(MIN_BODY_SIZE)
      .setPosition(Math.round(w / 2 - pad), Math.round(-h / 2 + pad));
  }
}

/**
 * Okienko „Talia”: trzy listy kart — do dobrania, odrzucone i w ręce.
 * Karty są pogrupowane („Uderzenie x4”) i pokazane jako miniatury
 * z obrazkiem. Otwiera się przyciskiem w walce i zamyka dotknięciem ekranu.
 */
export class DeckOverlay {
  private readonly scene: Phaser.Scene;
  private readonly modal: ModalPanel;
  private readonly title: Phaser.GameObjects.Text;
  private readonly closeHint: Phaser.GameObjects.Text;
  private readonly labels: Phaser.GameObjects.Text[];

  private open = false;
  private groups: DeckGroupLists | null = null;
  private entries: OverlayEntry[] = [];

  constructor(scene: Phaser.Scene) {
    this.scene = scene;

    // Zamykamy na dotknięcie (nie na puszczenie), więc otwarcie przyciskiem
    // nie zamyka okienka tym samym gestem.
    this.modal = new ModalPanel(scene, {
      backdropAlpha: 0.88,
      backdropDepth: 2000,
      panelDepth: 2001,
      panelFill: 0x14121f,
      strokeAlpha: 1,
      radius: 10,
      onBackdropDown: () => this.hide(),
    });
    this.title = crispText(scene, 0, 0, text('battle.deckTitle'), titleStyle(32, TITLE_COLOR, {
        align: 'center',
      }))
      .setOrigin(0.5, 0)
      .setPadding(3)
      .setDepth(2002)
      .setVisible(false);

    this.closeHint = crispText(scene, 0, 0, text('battle.deckClose'), smallStyle(HINT_COLOR, {
        align: 'center',
      }))
      .setOrigin(0.5, 1)
      .setPadding(2)
      .setDepth(2002)
      .setVisible(false);

    this.labels = [0, 1, 2].map(() =>
      crispText(scene, 0, 0, '', bodyStyle(24, LABEL_COLOR))
        .setOrigin(0, 0)
        .setPadding(2)
        .setDepth(2002)
        .setVisible(false),
    );
  }

  isOpen(): boolean {
    return this.open;
  }

  show(lists: DeckGroupLists): void {
    this.open = true;
    this.groups = lists;
    this.modal.show();
    this.title.setVisible(true);
    this.closeHint.setVisible(true);
    for (const label of this.labels) label.setVisible(true);

    this.destroyEntries();
    const sections = [lists.draw, lists.discard, lists.hand];
    const names = [
      text('battle.deckDraw'),
      text('battle.deckDiscard'),
      text('battle.deckHand'),
    ];

    for (let index = 0; index < 3; index += 1) {
      const groups = sections[index]!;
      const total = groups.reduce((sum, group) => sum + group.count, 0);
      this.labels[index]!.setText(
        text('battle.deckSection', { label: names[index]!, n: total }),
      );
      for (const group of groups) {
        this.entries.push(new OverlayEntry(this.scene, group));
      }
    }

    this.layout();
  }

  hide(): void {
    if (!this.open) return;
    this.open = false;
    this.modal.hide();
    this.title.setVisible(false);
    this.closeHint.setVisible(false);
    for (const label of this.labels) label.setVisible(false);
    this.destroyEntries();
  }

  /** Układa okienko po otwarciu i po obróceniu ekranu. */
  layout(): void {
    if (!this.open || this.groups === null) return;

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

    this.modal.setBackdropSize(width, height);
    this.modal.drawPanel(margin, margin, panelWidth, panelHeight);

    const titleFont = titleSize(Phaser.Math.Clamp(Math.round(unit * 0.055), 24, 40));
    this.title.setFontSize(titleFont).setPosition(Math.round(width / 2), top);

    const hintFont = MIN_BODY_SIZE;
    this.closeHint.setFontSize(hintFont).setPosition(Math.round(width / 2), bottom);
    const hintHeight = Math.round(hintFont * 1.5);
    const titleHeight = Math.round(titleFont * 1.5);

    const contentTop = top + titleHeight;
    const contentBottom = bottom - hintHeight;
    const contentHeight = Math.max(40, contentBottom - contentTop);
    const labelFont = bodySize(Phaser.Math.Clamp(Math.round(unit * 0.026), 20, 24));
    const labelHeight = Math.round(labelFont * 1.5);
    const gap = Math.max(8, Math.round(unit * 0.018));

    if (landscape) {
      const columnGap = Math.max(12, Math.round(unit * 0.03));
      const columnWidth = Math.floor((right - left - columnGap * 2) / 3);
      for (let index = 0; index < 3; index += 1) {
        const columnLeft = left + index * (columnWidth + columnGap);
        this.labels[index]!
          .setFontSize(labelFont)
          .setWordWrapWidth(columnWidth)
          .setPosition(Math.round(columnLeft), contentTop);
        this.layoutSection(
          index,
          columnLeft,
          contentTop + labelHeight,
          columnWidth,
          contentHeight - labelHeight,
          gap,
        );
      }
    } else {
      const rowGap = Math.max(8, Math.round(unit * 0.02));
      const rowHeight = Math.floor((contentHeight - rowGap * 2) / 3);
      for (let index = 0; index < 3; index += 1) {
        const rowTop = contentTop + index * (rowHeight + rowGap);
        this.labels[index]!
          .setFontSize(labelFont)
          .setWordWrapWidth(right - left)
          .setPosition(left, rowTop);
        this.layoutSection(
          index,
          left,
          rowTop + labelHeight,
          right - left,
          rowHeight - labelHeight,
          gap,
        );
      }
    }
  }

  private layoutSection(
    section: number,
    x: number,
    y: number,
    width: number,
    height: number,
    gap: number,
  ): void {
    const all = this.entries.filter((_entry, index) => this.sectionOf(index) === section);
    const count = all.length;
    if (count === 0 || height < 30) return;

    // Największa miniatura, która mieści się w swojej sekcji (nie mniejsza niż
    // ENTRY_MIN_WIDTH, żeby najdłuższe słowo nazwy zmieściło się przy VT323 20 px).
    let entryWidth = ENTRY_MAX_WIDTH;
    let columns = 1;
    let rows = count;
    for (; entryWidth >= ENTRY_MIN_WIDTH; entryWidth -= 2) {
      columns = Math.max(1, Math.floor((width + gap) / (entryWidth + gap)));
      rows = Math.ceil(count / columns);
      const entryHeight = Math.round(entryWidth * 1.33);
      if (rows * entryHeight + (rows - 1) * gap <= height) break;
    }
    if (entryWidth < ENTRY_MIN_WIDTH) {
      entryWidth = ENTRY_MIN_WIDTH;
      columns = Math.max(1, Math.floor((width + gap) / (entryWidth + gap)));
      rows = Math.ceil(count / columns);
    }

    const entryHeight = Math.round(entryWidth * 1.33);
    const columnsUsed = Math.min(columns, count);
    const rowsUsed = Math.ceil(count / columnsUsed);
    const gridWidth = columnsUsed * entryWidth + (columnsUsed - 1) * gap;
    const gridHeight = rowsUsed * entryHeight + (rowsUsed - 1) * gap;
    const startX = Math.round(x + Math.max(0, (width - gridWidth) / 2) + entryWidth / 2);
    const startY = Math.round(y + Math.max(0, (height - gridHeight) / 2) + entryHeight / 2);

    all.forEach((entry, index) => {
      const column = index % columnsUsed;
      const row = Math.floor(index / columnsUsed);
      entry.setRect(
        startX + column * (entryWidth + gap),
        startY + row * (entryHeight + gap),
        entryWidth,
        entryHeight,
      );
    });
  }

  /** Której sekcji (0–2) dotyczy wpis o podanym indeksie. */
  private sectionOf(index: number): number {
    if (this.groups === null) return 0;
    if (index < this.groups.draw.length) return 0;
    if (index < this.groups.draw.length + this.groups.discard.length) return 1;
    return 2;
  }

  private destroyEntries(): void {
    for (const entry of this.entries) entry.destroy();
    this.entries = [];
  }
}
