import Phaser from 'phaser';
import { layoutMineTutorial, type MineTutorialLayout } from '../systems/mineLayout';
import {
  clampTutorialPage,
  isLastTutorialPage,
  nextTutorialPage,
  prevTutorialPage,
} from '../systems/mineTutorial';
import { text } from '../systems/texts';
import { ModalPanel } from './modalPanel';
import { PixelButton } from './pixelButton';
import type { SafeAreaInsets } from './safeArea';
import { crispText } from './textResolution';
import { TEXT_COLORS, bodySize, bodyStyle, titleSize, titleStyle } from './textStyles';

const BACKDROP_DEPTH = 1600;
const CONTENT_DEPTH = 1602;
const BUTTON_DEPTH = 1603;
const DOT_RADIUS = 6;
const DOT_GAP = 22;

/**
 * Wspólne okienko samouczka „Jak grać?” (W-106, W-131): strony z obrazkiem,
 * jednym zdaniem i kropkami. Każda gra podaje własne zdania i obrazki.
 */
export abstract class TutorialPanel {
  private readonly modal: ModalPanel;
  private readonly title: Phaser.GameObjects.Text;
  private readonly pageText: Phaser.GameObjects.Text;
  private readonly dots: Phaser.GameObjects.Graphics;
  private pages: Phaser.GameObjects.Container[] = [];
  private readonly closeButton: PixelButton;
  private readonly backButton: PixelButton;
  private readonly nextButton: PixelButton;
  /** Dodatkowy przycisk, np. lekcja gramatyki w kopalni (W-122). */
  private readonly extraButton: PixelButton | null;
  private page = 0;
  private openState = false;
  private lastLayout: MineTutorialLayout | null = null;
  private lastWidth = 0;
  private lastHeight = 0;
  private lastInsets: SafeAreaInsets | null = null;

  constructor(
    protected readonly scene: Phaser.Scene,
    private readonly onClose: () => void,
    private readonly pageCount: number,
    extra: { readonly label: string; readonly onClick: () => void } | null = null,
  ) {
    this.modal = new ModalPanel(scene, { backdropDepth: BACKDROP_DEPTH });
    this.title = crispText(scene, 0, 0, text('mine.tutorial.title'), titleStyle(24, TEXT_COLORS.title, {
        align: 'center',
      }))
      .setOrigin(0.5, 0)
      .setPadding(3)
      .setDepth(CONTENT_DEPTH)
      .setVisible(false);
    this.pageText = crispText(scene, 0, 0, '', bodyStyle(30, TEXT_COLORS.body, {
        align: 'center',
      }))
      .setOrigin(0.5, 0)
      .setPadding(4)
      .setDepth(CONTENT_DEPTH)
      .setVisible(false);
    this.dots = scene.add.graphics().setDepth(CONTENT_DEPTH).setVisible(false);

    this.closeButton = new PixelButton(scene, {
      label: text('mine.tutorial.close'),
      onClick: () => this.onClose(),
    });
    this.closeButton.root.setDepth(BUTTON_DEPTH).setVisible(false);

    this.backButton = new PixelButton(scene, {
      label: text('mine.tutorial.back'),
      onClick: () => this.changePage(prevTutorialPage(this.page, this.pageCount)),
    });
    this.backButton.root.setDepth(BUTTON_DEPTH).setVisible(false);

    this.nextButton = new PixelButton(scene, {
      label: text('mine.tutorial.next'),
      onClick: () => {
        if (isLastTutorialPage(this.page, this.pageCount)) {
          this.onClose();
          return;
        }
        this.changePage(nextTutorialPage(this.page, this.pageCount));
      },
    });
    this.nextButton.root.setDepth(BUTTON_DEPTH).setVisible(false);

    this.extraButton = extra === null ? null : new PixelButton(scene, extra);
    this.extraButton?.root.setDepth(BUTTON_DEPTH).setVisible(false);
  }

  /** Zdanie na stronie, w języku gry. */
  protected abstract pageLabel(page: number): string;

  /** Rysuje obrazek strony; (0, 0) to środek pola obrazka (660×170). */
  protected abstract paintPage(page: number, container: Phaser.GameObjects.Container): void;

  isOpen(): boolean {
    return this.openState;
  }

  open(): void {
    if (this.openState) return;
    this.openState = true;
    this.page = 0;
    // Liczby w obrazkach mogą się zmienić po zakupach w warsztacie (W-111).
    this.buildPages();
    this.modal.show();
    this.title.setVisible(true);
    this.pageText.setVisible(true);
    this.dots.setVisible(true);
    this.closeButton.setVisible(true);
    this.closeButton.setEnabled(true);
    this.extraButton?.setVisible(true);
    this.nextButton.setVisible(true);
    this.nextButton.setEnabled(true);
    this.backButton.setEnabled(true);
    this.applyPage();
  }

  close(): void {
    if (!this.openState) return;
    this.openState = false;
    this.lastLayout = null;
    this.modal.hide();
    this.title.setVisible(false);
    this.pageText.setVisible(false);
    this.dots.setVisible(false);
    for (const page of this.pages) page.setVisible(false);
    this.closeButton.setVisible(false);
    this.backButton.setVisible(false);
    this.nextButton.setVisible(false);
    this.extraButton?.setVisible(false);
  }

  layout(width: number, height: number, insets: SafeAreaInsets): void {
    if (!this.openState) return;
    this.lastWidth = width;
    this.lastHeight = height;
    this.lastInsets = insets;
    const l = layoutMineTutorial(width, height, insets, this.page, this.pageCount);
    this.lastLayout = l;
    this.modal.setBackdropSize(width, height);
    this.modal.drawPanel(l.panel.x, l.panel.y, l.panel.width, l.panel.height);

    this.title
      .setFontSize(titleSize(24))
      .setWordWrapWidth(l.title.width)
      .setPosition(l.title.x + l.title.width / 2, l.title.y);
    this.pageText
      .setFontSize(bodySize(30))
      .setWordWrapWidth(l.text.width)
      .setPosition(l.text.x + l.text.width / 2, l.text.y);
    this.positionPage();

    this.closeButton.setRect(
      l.close.x + l.close.width / 2,
      l.close.y + l.close.height / 2,
      l.close.width,
      l.close.height,
      24,
    );
    this.extraButton?.setRect(
      l.lesson.x + l.lesson.width / 2,
      l.lesson.y + l.lesson.height / 2,
      l.lesson.width,
      l.lesson.height,
      24,
    );
    this.nextButton.setRect(
      l.next.x + l.next.width / 2,
      l.next.y + l.next.height / 2,
      l.next.width,
      l.next.height,
      24,
    );
    if (l.back !== null) {
      this.backButton.setRect(
        l.back.x + l.back.width / 2,
        l.back.y + l.back.height / 2,
        l.back.width,
        l.back.height,
        24,
      );
    }
    this.drawDots();
  }

  private changePage(next: number): void {
    if (!this.openState) return;
    const page = clampTutorialPage(next, this.pageCount);
    if (page === this.page) return;
    this.page = page;
    this.applyPage();
    if (this.lastInsets !== null) this.layout(this.lastWidth, this.lastHeight, this.lastInsets);
  }

  private buildPages(): void {
    for (const page of this.pages) page.destroy(true);
    this.pages = Array.from({ length: this.pageCount }, (_, index) => {
      const container = this.scene.add.container(0, 0).setDepth(CONTENT_DEPTH).setVisible(false);
      this.paintPage(index, container);
      return container;
    });
  }

  private applyPage(): void {
    this.pageText.setText(this.pageLabel(this.page));
    this.pages.forEach((container, index) => container.setVisible(index === this.page));
    this.backButton.setVisible(this.page > 0);
    this.nextButton.setLabel(
      text(isLastTutorialPage(this.page, this.pageCount) ? 'mine.tutorial.done' : 'mine.tutorial.next'),
    );
  }

  private positionPage(): void {
    if (this.lastLayout === null) return;
    const l = this.lastLayout;
    const x = l.image.x + l.image.width / 2;
    const y = l.image.y + l.image.height / 2;
    for (const page of this.pages) page.setPosition(x, y);
  }

  private drawDots(): void {
    const l = this.lastLayout;
    this.dots.clear();
    if (l === null) return;
    const centerX = l.dots.x + l.dots.width / 2;
    const centerY = l.dots.y + l.dots.height / 2;
    const startX = centerX - ((l.pageCount - 1) * DOT_GAP) / 2;
    for (let index = 0; index < l.pageCount; index += 1) {
      this.dots.fillStyle(index === this.page ? 0xffd166 : 0x5a5180, 1);
      this.dots.fillCircle(startX + index * DOT_GAP, centerY, DOT_RADIUS);
    }
  }

  protected addLabel(
    container: Phaser.GameObjects.Container,
    x: number,
    y: number,
    label: string,
    color: string = TEXT_COLORS.body,
    size = 24,
  ): void {
    container.add(
      crispText(this.scene, x, y, label, bodyStyle(size, color, { align: 'center' }))
        .setOrigin(0.5, 0.5)
        .setPadding(2),
    );
  }

  protected addArrow(
    container: Phaser.GameObjects.Container,
    direction: 'right' | 'down' | 'up',
    x: number,
    y: number,
    length: number,
  ): void {
    const g = this.scene.add.graphics();
    g.fillStyle(0xffd166, 1);
    const shaft = 8;
    const head = 12;
    if (direction === 'right') {
      g.fillRect(x, y - shaft / 2, length - head, shaft);
      g.fillTriangle(x + length - head, y - head, x + length - head, y + head, x + length, y);
    } else if (direction === 'down') {
      g.fillRect(x - shaft / 2, y, shaft, length - head);
      g.fillTriangle(x - head, y + length - head, x + head, y + length - head, x, y + length);
    } else {
      g.fillRect(x - shaft / 2, y + head, shaft, length - head);
      g.fillTriangle(x - head, y + head, x + head, y + head, x, y);
    }
    container.add(g);
  }
}
