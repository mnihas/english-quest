import Phaser from 'phaser';
import type { SafeAreaInsets } from '../systems/layout';
import { layoutMineWorkshop, type MineWorkshopLayout } from '../systems/mineLayout';
import {
  WORKSHOP_BUY_DELAY_MS,
  inputReadyAt,
  isInputReady,
} from '../systems/timing';
import { text } from '../systems/texts';
import type { LevelOffer } from '../systems/upgrades';
import { placeTopLeftHitArea } from './hitArea';
import { ModalPanel } from './modalPanel';
import { PixelButton } from './pixelButton';
import { playSfx } from './sfxPlayer';
import { crispText } from './textResolution';
import { TEXT_COLORS, bodySize, bodyStyle, titleStyle } from './textStyles';

const BACKDROP_DEPTH = 1700;
const PANEL_DEPTH = 1701;
const CONTENT_DEPTH = 1702;
const CONTENT_TEXT_DEPTH = 1703;
const BUTTON_DEPTH = 1704;

const CARD_FILL = 0x241f3d;
const CARD_STROKE = 0x4a4270;
const ACCENT = 0xffd166;
const DISABLED_TEXT = '#c9c1f0';
const ACTIVE_TEXT = '#241a2c';

/** Rysunek rośnie na chwilę po zakupie do 1.15 rozmiaru (W-111). */
export const WORKSHOP_POP_SCALE = 1.15;
export const WORKSHOP_POP_MS = 200;

/** Co pokazuje jedna karta ulepszenia. */
export interface UpgradeItem {
  readonly name: string;
  readonly desc: string;
  readonly offer: LevelOffer;
  /** Wartość na danym poziomie, np. „+25%”. */
  readonly value: (level: number) => string;
  /** Rysunek dla kupionego poziomu. */
  readonly texture: string;
  readonly frame?: number;
}

export interface UpgradePanelConfig {
  /** Klucz tytułu w texts.json. */
  readonly titleKey: string;
  /** Klucz napisu przy walucie; domyślnie „Ruda:”. */
  readonly currencyKey?: string;
  /** Skala rysunku, który ma zająć 96×96. */
  readonly artScale: number;
  readonly getOre: () => number;
  /** Ile kart stoi obok siebie; domyślnie 3. */
  readonly cardCount?: number;
  /** Karty w kolejności z ekranu, zawsze z bieżącego zapisu. */
  readonly getItems: () => readonly UpgradeItem[];
  /** Kupuje ulepszenie i zapisuje stan; zwraca true, gdy zakup się udał. */
  readonly onBuy: (index: number) => boolean;
  readonly onClose: () => void;
  /** Dodatkowy przycisk obok „Zamknij”, np. wymiana monet na rudę (W-148). */
  readonly extra?: {
    readonly label: () => string;
    readonly enabled: () => boolean;
    readonly onClick: () => void;
  };
}

/** Szerokość dodatkowego przycisku i odstęp od „Zamknij”. */
const EXTRA_WIDTH = 330;
const EXTRA_GAP = 24;
const DEFAULT_CARD_COUNT = 3;
const DEFAULT_CURRENCY = 'mine.workshop.oreLabel';

/** Przycisk ulepszenia w karcie warsztatu (kolory i czcionki z UI.md 5.5). */
class WorkshopButton {
  readonly root: Phaser.GameObjects.Container;

  private readonly graphics: Phaser.GameObjects.Graphics;
  private readonly label: Phaser.GameObjects.Text;
  private enabled = false;
  private pressed = false;

  constructor(
    scene: Phaser.Scene,
    private readonly onClick: () => void,
  ) {
    this.graphics = scene.add.graphics();
    this.label = crispText(scene, 0, 0, '', bodyStyle(22, DISABLED_TEXT, { align: 'center' }))
      .setOrigin(0.5)
      .setPadding(2);
    this.root = scene.add.container(0, 0, [this.graphics, this.label]);
    this.root.setDepth(BUTTON_DEPTH);
    placeTopLeftHitArea(this.root, 1, 1);
    this.root.on(Phaser.Input.Events.POINTER_DOWN, () => {
      if (!this.enabled) return;
      this.pressed = true;
      this.root.setAlpha(0.75);
    });
    this.root.on(Phaser.Input.Events.POINTER_UP, () => {
      if (!this.pressed) return;
      this.pressed = false;
      this.root.setAlpha(1);
      if (this.enabled) this.onClick();
    });
    this.root.on(Phaser.Input.Events.POINTER_OUT, () => {
      if (!this.pressed) return;
      this.pressed = false;
      this.root.setAlpha(1);
    });
  }

  setRect(
    x: number,
    y: number,
    width: number,
    height: number,
    label: string,
    enabled: boolean,
    fontSize: number,
  ): void {
    const w = Math.max(1, Math.round(width));
    const h = Math.max(1, Math.round(height));
    this.enabled = enabled;
    this.pressed = false;
    this.root.setPosition(Math.round(x), Math.round(y));
    this.root.setAlpha(1);
    if (this.root.input !== null) this.root.input.enabled = enabled;
    placeTopLeftHitArea(this.root, w, h);
    this.label
      .setText(label)
      .setFontSize(bodySize(fontSize))
      .setColor(enabled ? ACTIVE_TEXT : DISABLED_TEXT)
      .setWordWrapWidth(Math.max(24, w - 12))
      .setPosition(Math.round(w / 2), Math.round(h / 2));

    const g = this.graphics;
    g.clear();
    const edge = Math.max(2, Math.round(h * 0.08));
    g.fillStyle(enabled ? ACCENT : 0x2a2545, 1);
    g.fillRect(0, 0, w, h);
    g.fillStyle(enabled ? 0xffe6a3 : 0x3a3558, 0.6);
    g.fillRect(0, 0, w, edge);
    g.fillStyle(0x000000, 0.25);
    g.fillRect(0, h - edge, w, edge);
    g.lineStyle(Math.max(2, Math.round(h * 0.05)), enabled ? ACCENT : CARD_STROKE, 1);
    g.strokeRect(0, 0, w, h);
  }
}

/**
 * Okienko ulepszeń: warsztat kopalni (W-111), rozbudowa kuźni (W-130) i szopa
 * rybacka (W-140). Trzy karty, licznik rudy albo monet i zakup za jedno dotknięcie; zapisem zajmuje się scena.
 */
export class UpgradePanel {
  private readonly modal: ModalPanel;
  private readonly title: Phaser.GameObjects.Text;
  private readonly oreLabel: Phaser.GameObjects.Text;
  private readonly oreValue: Phaser.GameObjects.Text;
  private readonly cardsGraphics: Phaser.GameObjects.Graphics;
  private readonly artImages: Phaser.GameObjects.Image[] = [];
  private readonly nameTexts: Phaser.GameObjects.Text[] = [];
  private readonly descTexts: Phaser.GameObjects.Text[] = [];
  private readonly valueTexts: Phaser.GameObjects.Text[] = [];
  private readonly nextValueTexts: Phaser.GameObjects.Text[] = [];
  private readonly buttons: WorkshopButton[] = [];
  private readonly closeButton: PixelButton;
  private readonly extraButton: PixelButton | null;

  private readonly cardCount: number;

  private openState = false;
  private buyReadyAt = 0;
  private unlockTimer: Phaser.Time.TimerEvent | null = null;
  private lastLayout: MineWorkshopLayout | null = null;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly config: UpgradePanelConfig,
  ) {
    this.cardCount = config.cardCount ?? DEFAULT_CARD_COUNT;
    this.modal = new ModalPanel(scene, {
      backdropDepth: BACKDROP_DEPTH,
      panelDepth: PANEL_DEPTH,
    });
    this.title = crispText(scene, 0, 0, text(config.titleKey), titleStyle(24, TEXT_COLORS.title, {
        align: 'left',
      }))
      .setOrigin(0, 0)
      .setPadding(3)
      .setDepth(CONTENT_TEXT_DEPTH)
      .setVisible(false);
    this.oreLabel = crispText(scene, 0, 0, text(config.currencyKey ?? DEFAULT_CURRENCY), bodyStyle(30, TEXT_COLORS.body, {
        align: 'right',
      }))
      .setOrigin(1, 0)
      .setPadding(3)
      .setDepth(CONTENT_TEXT_DEPTH)
      .setVisible(false);
    this.oreValue = crispText(scene, 0, 0, '0', bodyStyle(30, TEXT_COLORS.title, {
        align: 'right',
      }))
      .setOrigin(1, 0)
      .setPadding(3)
      .setDepth(CONTENT_TEXT_DEPTH)
      .setVisible(false);

    this.cardsGraphics = scene.add.graphics().setDepth(CONTENT_DEPTH).setVisible(false);

    for (let index = 0; index < this.cardCount; index += 1) {
      this.artImages.push(
        scene.add
          .image(0, 0, '__DEFAULT')
          .setScale(config.artScale)
          .setDepth(CONTENT_TEXT_DEPTH)
          .setVisible(false),
      );
      this.nameTexts.push(
        crispText(scene, 0, 0, '', bodyStyle(30, TEXT_COLORS.body, {
            align: 'center',
          }))
          .setOrigin(0.5, 0)
          .setPadding(3)
          .setDepth(CONTENT_TEXT_DEPTH)
          .setVisible(false),
      );
      this.descTexts.push(
        crispText(scene, 0, 0, '', bodyStyle(22, TEXT_COLORS.version, {
            align: 'center',
          }))
          .setOrigin(0.5, 0)
          .setPadding(2)
          .setDepth(CONTENT_TEXT_DEPTH)
          .setVisible(false),
      );
      this.valueTexts.push(
        crispText(scene, 0, 0, '', bodyStyle(26, TEXT_COLORS.body, { align: 'center' }))
          .setOrigin(0.5, 0.5)
          .setPadding(2)
          .setDepth(CONTENT_TEXT_DEPTH)
          .setVisible(false),
      );
      this.nextValueTexts.push(
        crispText(scene, 0, 0, '', bodyStyle(26, TEXT_COLORS.title, { align: 'center' }))
          .setOrigin(0, 0.5)
          .setPadding(2)
          .setDepth(CONTENT_TEXT_DEPTH)
          .setVisible(false),
      );
      const button = new WorkshopButton(scene, () => this.tryBuy(index));
      button.root.setVisible(false);
      this.buttons.push(button);
    }

    this.closeButton = new PixelButton(scene, {
      label: text('mine.workshop.close'),
      onClick: () => this.config.onClose(),
    });
    this.closeButton.root.setDepth(BUTTON_DEPTH).setVisible(false);
    const { extra } = config;
    this.extraButton =
      extra === undefined
        ? null
        : new PixelButton(scene, {
            label: extra.label(),
            onClick: () => {
              if (!isInputReady(this.scene.time.now, this.buyReadyAt)) return;
              extra.onClick();
              this.buyReadyAt = inputReadyAt(this.scene.time.now, WORKSHOP_BUY_DELAY_MS);
              this.rebuild();
              this.unlockLater();
            },
          });
    this.extraButton?.root.setDepth(BUTTON_DEPTH).setVisible(false);
  }

  isOpen(): boolean {
    return this.openState;
  }

  open(): void {
    if (this.openState) return;
    this.openState = true;
    this.buyReadyAt = 0;
    this.modal.show();
    this.title.setVisible(true);
    this.oreLabel.setVisible(true);
    this.oreValue.setVisible(true);
    this.cardsGraphics.setVisible(true);
    for (const image of this.artImages) image.setVisible(true);
    for (const label of this.nameTexts) label.setVisible(true);
    for (const label of this.descTexts) label.setVisible(true);
    for (const label of this.valueTexts) label.setVisible(true);
    for (const label of this.nextValueTexts) label.setVisible(true);
    for (const button of this.buttons) button.root.setVisible(true);
    this.closeButton.setVisible(true);
    this.closeButton.setEnabled(true);
    this.extraButton?.setVisible(true);
    this.rebuild();
  }

  close(): void {
    if (!this.openState) return;
    this.openState = false;
    this.unlockTimer?.remove(false);
    this.unlockTimer = null;
    this.lastLayout = null;
    this.modal.hide();
    this.title.setVisible(false);
    this.oreLabel.setVisible(false);
    this.oreValue.setVisible(false);
    this.cardsGraphics.setVisible(false);
    for (const image of this.artImages) {
      this.scene.tweens.killTweensOf(image);
      image.setScale(this.config.artScale).setVisible(false);
    }
    for (const label of this.nameTexts) label.setVisible(false);
    for (const label of this.descTexts) label.setVisible(false);
    for (const label of this.valueTexts) label.setVisible(false);
    for (const label of this.nextValueTexts) label.setVisible(false);
    for (const button of this.buttons) button.root.setVisible(false);
    this.closeButton.setVisible(false);
    this.extraButton?.setVisible(false);
  }

  layout(width: number, height: number, insets: SafeAreaInsets): void {
    if (!this.openState) return;
    const l = layoutMineWorkshop(width, height, insets, this.cardCount);
    this.lastLayout = l;
    this.modal.setBackdropSize(width, height);
    this.modal.drawPanel(l.panel.x, l.panel.y, l.panel.width, l.panel.height);
    const closeY = l.close.y + l.close.height / 2;
    // Dwa przyciski stoją razem na środku; sam „Zamknij” zostaje tam, gdzie był.
    const shift = this.extraButton === null ? 0 : (EXTRA_WIDTH + EXTRA_GAP) / 2;
    const closeX = l.close.x + l.close.width / 2 + shift;
    this.closeButton.setRect(closeX, closeY, l.close.width, l.close.height, 24);
    this.extraButton?.setRect(
      closeX - l.close.width / 2 - EXTRA_GAP - EXTRA_WIDTH / 2,
      closeY,
      EXTRA_WIDTH,
      l.close.height,
      24,
    );
    this.rebuild();
  }

  private tryBuy(index: number): void {
    if (!this.openState) return;
    if (!isInputReady(this.scene.time.now, this.buyReadyAt)) return;
    const bought = this.config.onBuy(index);
    if (!bought) return;
    this.buyReadyAt = inputReadyAt(this.scene.time.now, WORKSHOP_BUY_DELAY_MS);
    playSfx(this.scene, 'stars');
    // Najpierw nowy kolor i kwadracik, potem chwilowe powiększenie rysunku.
    this.rebuild();
    const image = this.artImages[index];
    if (image !== undefined) {
      this.scene.tweens.killTweensOf(image);
      image.setScale(this.config.artScale);
      this.scene.tweens.add({
        targets: image,
        scale: this.config.artScale * WORKSHOP_POP_SCALE,
        duration: WORKSHOP_POP_MS,
        yoyo: true,
        ease: 'Quad.easeOut',
        onComplete: () => image.setScale(this.config.artScale),
      });
    }
    this.unlockLater();
  }

  /** Po chwili przyciski znów przyjmują dotknięcia. */
  private unlockLater(): void {
    this.unlockTimer?.remove(false);
    const timer = this.scene.time.delayedCall(WORKSHOP_BUY_DELAY_MS, () => {
      if (this.unlockTimer !== timer) return;
      this.unlockTimer = null;
      this.buyReadyAt = 0;
      if (this.openState) this.rebuild();
    });
    this.unlockTimer = timer;
  }

  /** Rysuje teksty, kwadraciki, wartości i przyciski z bieżącego stanu zapisu. */
  private rebuild(): void {
    const l = this.lastLayout;
    if (l === null) return;
    const items = this.config.getItems();
    const g = this.cardsGraphics;
    g.clear();
    this.extraButton?.setEnabled(this.config.extra?.enabled() ?? false);

    this.title.setText(text(this.config.titleKey)).setPosition(l.title.x, l.title.y);
    this.oreValue
      .setText(String(this.config.getOre()))
      .setPosition(l.ore.x + l.ore.width, l.ore.y);
    this.oreLabel
      .setText(text(this.config.currencyKey ?? DEFAULT_CURRENCY))
      .setPosition(
        Math.round(l.ore.x + l.ore.width - this.oreValue.width - 8),
        l.ore.y,
      );

    const ready = isInputReady(this.scene.time.now, this.buyReadyAt);
    for (let index = 0; index < items.length; index += 1) {
      const item = items[index]!;
      const card = l.cards[index]!;
      const { offer } = item;

      g.fillStyle(CARD_FILL, 1);
      g.fillRoundedRect(card.x, card.y, card.width, card.height, 10);
      g.lineStyle(2, CARD_STROKE, 1);
      g.strokeRoundedRect(card.x, card.y, card.width, card.height, 10);

      const art = l.cardArt[index]!;
      const image = this.artImages[index]!;
      image
        .setTexture(item.texture, item.frame)
        .setPosition(art.x + art.width / 2, art.y + art.height / 2);
      if (!this.scene.tweens.isTweening(image)) {
        image.setScale(this.config.artScale);
      }

      const centerX = Math.round(card.x + card.width / 2);
      this.nameTexts[index]!
        .setText(item.name)
        .setPosition(centerX, l.cardName[index]!.y);
      this.descTexts[index]!
        .setText(item.desc)
        .setWordWrapWidth(l.cardDesc[index]!.width)
        .setPosition(centerX, l.cardDesc[index]!.y);

      // Kwadraciki: pełne za kupione poziomy, puste za pozostałe.
      const boxesRect = l.cardBoxes[index]!;
      const boxCount = offer.maxLevel;
      const boxesWidth = boxCount * 16 + Math.max(0, boxCount - 1) * 6;
      const boxesLeft = Math.round(centerX - boxesWidth / 2);
      for (let level = 0; level < boxCount; level += 1) {
        const boxX = boxesLeft + level * 22;
        g.fillStyle(level < offer.level ? ACCENT : 0x1b1730, 1);
        g.fillRect(boxX, boxesRect.y, 16, 16);
        g.lineStyle(2, ACCENT, 1);
        g.strokeRect(boxX + 1, boxesRect.y + 1, 14, 14);
      }

      // Wartość teraz, mały trójkąt w prawo i wartość po zakupie.
      const valuesRect = l.cardValues[index]!;
      const valueY = Math.round(valuesRect.y + valuesRect.height / 2);
      const now = this.valueTexts[index]!;
      const next = this.nextValueTexts[index]!;
      const nowText = item.value(offer.level);
      if (offer.blockedBy === 'max') {
        now.setOrigin(0.5, 0.5).setPosition(centerX, valueY).setText(nowText);
        next.setVisible(false).setText('');
      } else {
        const nextText = item.value(offer.nextLevel);
        now.setOrigin(1, 0.5).setPosition(centerX - 12, valueY).setText(nowText);
        next
          .setOrigin(0, 0.5)
          .setPosition(centerX + 12, valueY)
          .setText(nextText)
          .setVisible(true);
        g.fillStyle(ACCENT, 1);
        g.fillTriangle(centerX - 4, valueY - 7, centerX - 4, valueY + 7, centerX + 5, valueY);
      }

      const buttonRect = l.cardButtons[index]!;
      const label = this.offerLabel(offer);
      const button = this.buttons[index]!;
      button.setRect(
        buttonRect.x,
        buttonRect.y,
        buttonRect.width,
        buttonRect.height,
        label,
        offer.canBuy && ready,
        offer.canBuy && ready ? 28 : 22,
      );
    }
  }

  private offerLabel(offer: LevelOffer): string {
    if (offer.blockedBy === 'max') return text('mine.workshop.max');
    if (offer.blockedBy === 'words') {
      return text('mine.workshop.needWords', {
        need: offer.wordsNeeded,
        n: offer.masteredWords,
      });
    }
    if (offer.blockedBy === 'ore') {
      return text('mine.workshop.needOre', {
        cost: offer.cost ?? 0,
        n: offer.oreMissing,
      });
    }
    return text('mine.workshop.buy', { cost: offer.cost ?? 0 });
  }
}
