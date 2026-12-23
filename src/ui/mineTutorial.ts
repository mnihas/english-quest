import Phaser from 'phaser';
import rawMineRooms from '../data/mineRooms.json';
import { TILE_SHEETS } from '../systems/assets';
import { mineBiome, type MineBiome } from '../systems/mineArt';
import {
  MINE_TUTORIAL_PAGE_COUNT,
  MINE_TUTORIAL_PAGES,
  clampTutorialPage,
  isLastTutorialPage,
  mineTutorialPageText,
  nextTutorialPage,
  prevTutorialPage,
  type MineTutorialImage,
} from '../systems/mineTutorial';
import { layoutMineTutorial, type MineTutorialLayout } from '../systems/mineLayout';
import { ART_SCALE, PixelBuffer } from '../systems/pixelBuffer';
import { text } from '../systems/texts';
import type { SafeAreaInsets } from './safeArea';
import { ensureArtTexture } from './artTextures';
import { ModalPanel } from './modalPanel';
import { PixelButton } from './pixelButton';
import { rockTexture } from './mineBackdrop';
import { crispText } from './textResolution';
import { TEXT_COLORS, bodySize, bodyStyle, titleSize, titleStyle } from './textStyles';

const BACKDROP_DEPTH = 1600;
const CONTENT_DEPTH = 1602;
const BUTTON_DEPTH = 1603;
const DOT_RADIUS = 6;
const DOT_GAP = 22;
const CART_TEXTURE = 'mine-tutorial-cart';

interface TutorialPageEntry {
  id: string;
  rows: string[];
}

interface MineRoomsData {
  palette: Record<string, string>;
  rooms: TutorialPageEntry[];
}

/** Rysuje komórę z `mineRooms.json` jako małą teksturę (W-106, strona 4). */
function paintRoomTexture(
  scene: Phaser.Scene,
  roomId: string,
  biome: MineBiome,
  next: MineBiome,
): string {
  return ensureArtTexture(scene, CART_TEXTURE, () => {
    const data = rawMineRooms as unknown as MineRoomsData;
    const room = data.rooms.find((item) => item.id === roomId);
    const rows = room?.rows ?? [];
    const width = rows[0]?.length ?? 1;
    const buffer = new PixelBuffer(width, Math.max(1, rows.length));
    const hex = (value: number): string => `#${value.toString(16).padStart(6, '0')}`;
    const palette: Record<string, string> = {
      ...data.palette,
      L: hex(biome.rock[0]),
      M: hex(biome.rock[1]),
      D: hex(biome.rock[2]),
      A: hex(biome.ore[0]),
      B: hex(biome.ore[1]),
      n: hex(next.ore[0]),
      N: hex(next.ore[1]),
    };
    for (let y = 0; y < rows.length; y += 1) {
      const row = rows[y] ?? '';
      for (let x = 0; x < row.length; x += 1) {
        const char = row[x] ?? '.';
        if (char === '.') continue;
        const color = palette[char];
        if (color === undefined) continue;
        buffer.set(x, y, Number.parseInt(color.slice(1), 16));
      }
    }
    return buffer;
  });
}

/**
 * Okienko samouczka kopalni „Jak grać?” (W-106): pięć stron z obrazkiem,
 * jednym zdaniem i kropkami stron. Obrazki składamy z rzeczy znanych
 * z gry (skały, bohater, kilof, komora z wagonikiem), bez nowych plików.
 */
export class MineTutorial {
  private readonly modal: ModalPanel;
  private readonly title: Phaser.GameObjects.Text;
  private readonly pageText: Phaser.GameObjects.Text;
  private readonly dots: Phaser.GameObjects.Graphics;
  private readonly pages: Phaser.GameObjects.Container[];
  private readonly closeButton: PixelButton;
  private readonly backButton: PixelButton;
  private readonly nextButton: PixelButton;
  private page = 0;
  private openState = false;
  private lastLayout: MineTutorialLayout | null = null;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly onClose: () => void,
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
    this.pages = MINE_TUTORIAL_PAGES.map((page) => this.buildPage(page.image));

    this.closeButton = new PixelButton(scene, {
      label: text('mine.tutorial.close'),
      onClick: () => this.onClose(),
    });
    this.closeButton.root.setDepth(BUTTON_DEPTH).setVisible(false);

    this.backButton = new PixelButton(scene, {
      label: text('mine.tutorial.back'),
      onClick: () => this.changePage(prevTutorialPage(this.page)),
    });
    this.backButton.root.setDepth(BUTTON_DEPTH).setVisible(false);

    this.nextButton = new PixelButton(scene, {
      label: text('mine.tutorial.next'),
      onClick: () => {
        if (isLastTutorialPage(this.page)) {
          this.onClose();
          return;
        }
        this.changePage(nextTutorialPage(this.page));
      },
    });
    this.nextButton.root.setDepth(BUTTON_DEPTH).setVisible(false);
  }

  isOpen(): boolean {
    return this.openState;
  }

  open(): void {
    if (this.openState) return;
    this.openState = true;
    this.page = 0;
    this.modal.show();
    this.title.setVisible(true);
    this.pageText.setVisible(true);
    this.dots.setVisible(true);
    this.closeButton.setVisible(true);
    this.closeButton.setEnabled(true);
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
  }

  layout(width: number, height: number, insets: SafeAreaInsets): void {
    if (!this.openState) return;
    const l = layoutMineTutorial(width, height, insets, this.page, MINE_TUTORIAL_PAGE_COUNT);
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
    const page = clampTutorialPage(next, MINE_TUTORIAL_PAGE_COUNT);
    if (page === this.page) return;
    this.page = page;
    this.applyPage();
    this.positionPage();
    this.drawDots();
  }

  private applyPage(): void {
    this.pageText.setText(mineTutorialPageText(this.page));
    this.pages.forEach((container, index) => container.setVisible(index === this.page));
    this.backButton.setVisible(this.page > 0);
    this.nextButton.setLabel(
      text(isLastTutorialPage(this.page) ? 'mine.tutorial.done' : 'mine.tutorial.next'),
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

  private buildPage(kind: MineTutorialImage): Phaser.GameObjects.Container {
    const container = this.scene.add.container(0, 0).setDepth(CONTENT_DEPTH).setVisible(false);
    if (kind === 'read') this.buildReadPage(container);
    else if (kind === 'deeper') this.buildDeeperPage(container);
    else if (kind === 'cracks') this.buildCracksPage(container);
    else if (kind === 'lift') this.buildLiftPage(container);
    else this.buildGoldPage(container);
    return container;
  }

  /** Strona 1: tablica „skarpetki”, skała „socks” i kilof. */
  private buildReadPage(container: Phaser.GameObjects.Container): void {
    const g = this.scene.add.graphics();
    g.fillStyle(0x1a1220, 1).fillRect(-119, -74, 108, 48);
    g.fillStyle(0x6b4029, 1).fillRect(-115, -70, 100, 40);
    g.fillStyle(0x9a5f3a, 1).fillRect(-115, -70, 100, 4);
    container.add(g);
    container.add(
      crispText(this.scene, -65, -50, 'skarpetki', bodyStyle(24, TEXT_COLORS.body, {
          align: 'center',
        }))
        .setOrigin(0.5, 0.5)
        .setPadding(2),
    );
    container.add(
      this.scene.add
        .image(38, -8, rockTexture(this.scene, 156, 114, 1, false, 0))
        .setScale(ART_SCALE),
    );
    container.add(
      crispText(this.scene, 38, -8, 'socks', bodyStyle(26, TEXT_COLORS.question, {
          align: 'center',
        }))
        .setOrigin(0.5, 0.5)
        .setPadding(2),
    );
    container.add(
      this.scene.add
        .image(-78, 48, TILE_SHEETS.town.key, 115)
        .setScale(4)
        .setAngle(18),
    );
  }

  /** Strona 2: rozbita skała, strzałka w dół i ruda. */
  private buildDeeperPage(container: Phaser.GameObjects.Container): void {
    container.add(
      this.scene.add
        .image(-44, -18, rockTexture(this.scene, 144, 102, 1, false, 1))
        .setScale(ART_SCALE)
        .setAngle(-8),
    );
    const chips = this.scene.add.graphics();
    chips.fillStyle(0x7b8496, 1);
    chips.fillRect(-112, 32, 9, 9);
    chips.fillRect(-98, 46, 7, 7);
    chips.fillStyle(0xffd166, 1);
    chips.fillRect(46, 40, 16, 12);
    chips.fillRect(66, 28, 12, 12);
    chips.fillRect(30, 24, 10, 10);
    chips.fillRect(80, 46, 9, 9);
    container.add(chips);
    const arrow = this.scene.add.graphics();
    arrow.fillStyle(0xffd166, 1);
    arrow.fillRect(26, -66, 16, 52);
    arrow.fillTriangle(8, -14, 60, -14, 34, 20);
    container.add(arrow);
  }

  /** Strona 3: 3 rysy na stropie. */
  private buildCracksPage(container: Phaser.GameObjects.Container): void {
    const g = this.scene.add.graphics();
    g.fillStyle(0x7d4d33, 1).fillRect(-118, -80, 236, 16);
    g.fillStyle(0xb9764a, 1).fillRect(-118, -80, 236, 3);
    g.lineStyle(4, 0xffb3c0, 0.95);
    for (const offset of [-76, -18, 44]) {
      const x = offset;
      const y = -64;
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + 12, y + 20);
      g.lineTo(x - 4, y + 42);
      g.lineTo(x + 10, y + 66);
      g.lineTo(x, y + 92);
      g.moveTo(x - 4, y + 42);
      g.lineTo(x - 20, y + 54);
      g.moveTo(x + 10, y + 66);
      g.lineTo(x + 28, y + 78);
      g.strokePath();
    }
    container.add(g);
  }

  /** Strona 4: winda i wagonik z rudą z `mineRooms.json`. */
  private buildLiftPage(container: Phaser.GameObjects.Container): void {
    const g = this.scene.add.graphics();
    g.fillStyle(0x14121f, 1).fillRect(-118, -66, 74, 118);
    g.lineStyle(4, 0xffd166, 1).strokeRect(-118, -66, 74, 118);
    g.lineStyle(3, 0xb9c2d3, 1);
    g.beginPath();
    g.moveTo(-81, -84);
    g.lineTo(-81, -60);
    g.strokePath();
    g.fillStyle(0x8b7fd0, 1).fillRect(-112, -22, 62, 6);
    g.lineStyle(3, 0xffd166, 1);
    g.beginPath();
    g.moveTo(-81, -4);
    g.lineTo(-81, 26);
    g.moveTo(-96, 12);
    g.lineTo(-81, 28);
    g.lineTo(-66, 12);
    g.strokePath();
    container.add(g);
    const biome = mineBiome(1);
    const next = mineBiome(11);
    const key = paintRoomTexture(this.scene, 'cart', biome, next);
    container.add(this.scene.add.image(48, -2, key).setScale(2));
  }

  /** Strona 5: złota skała i lampa. */
  private buildGoldPage(container: Phaser.GameObjects.Container): void {
    container.add(
      this.scene.add
        .image(-42, 10, rockTexture(this.scene, 150, 110, 1, true, 2))
        .setScale(ART_SCALE),
    );
    const g = this.scene.add.graphics();
    g.fillStyle(0x1b1730, 1).fillRoundedRect(26, -50, 88, 20, 6);
    g.fillStyle(0xffd166, 1).fillRoundedRect(30, -46, 56, 12, 4);
    g.lineStyle(3, 0x8b7fd0, 0.9).strokeRoundedRect(26, -50, 88, 20, 6);
    g.fillStyle(0xffd166, 0.35).fillCircle(58, -40, 26);
    container.add(g);
  }
}
