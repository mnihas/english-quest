import Phaser from 'phaser';
import rawMineRooms from '../data/mineRooms.json';
import { HERO_TEXTURE, TILE_SHEETS } from '../systems/assets';
import { MINE_DATA } from '../systems/gameData';
import { oreForLevel } from '../systems/mine';
import type { MineConfig } from '../systems/mine';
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
  private pages: Phaser.GameObjects.Container[] = [];
  private readonly closeButton: PixelButton;
  private readonly backButton: PixelButton;
  private readonly nextButton: PixelButton;
  private page = 0;
  private openState = false;
  private lastLayout: MineTutorialLayout | null = null;
  private lastWidth = 0;
  private lastHeight = 0;
  private lastInsets: SafeAreaInsets | null = null;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly onClose: () => void,
    private readonly getConfig: () => MineConfig = () => MINE_DATA,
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
    // Liczby kopalni mogą się zmienić po zakupach w warsztacie (W-111).
    this.buildPages();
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
    this.lastWidth = width;
    this.lastHeight = height;
    this.lastInsets = insets;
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
    if (this.lastInsets !== null) this.layout(this.lastWidth, this.lastHeight, this.lastInsets);
  }

  private buildPages(): void {
    for (const page of this.pages) page.destroy(true);
    const config = this.getConfig();
    this.pages = MINE_TUTORIAL_PAGES.map((page) => this.buildPage(page.image, config));
  }

  private applyPage(): void {
    this.pageText.setText(mineTutorialPageText(this.page, this.getConfig()));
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

  private buildPage(kind: MineTutorialImage, config: MineConfig): Phaser.GameObjects.Container {
    const container = this.scene.add.container(0, 0).setDepth(CONTENT_DEPTH).setVisible(false);
    if (kind === 'read') this.buildReadPage(container, config);
    else if (kind === 'deeper') this.buildDeeperPage(container, config);
    else if (kind === 'cracks') this.buildCracksPage(container, config);
    else if (kind === 'lift') this.buildLiftPage(container);
    else this.buildGoldPage(container, config);
    return container;
  }

  /** Skała o dokładnym rozmiarze; współrzędne liczone od środka pola obrazka. */
  private addRock(
    container: Phaser.GameObjects.Container,
    x: number,
    y: number,
    width: number,
    height: number,
    golden = false,
    variant = 0,
  ): void {
    container.add(
      this.scene.add
        .image(x, y, rockTexture(this.scene, width, height, 1, golden, variant))
        .setScale(ART_SCALE),
    );
  }

  /** Ciemna tabliczka z napisem na skale (jak w grze). */
  private addPlate(
    container: Phaser.GameObjects.Container,
    x: number,
    y: number,
    width: number,
    height: number,
    label: string,
    color: string = TEXT_COLORS.body,
  ): void {
    const g = this.scene.add.graphics();
    g.fillStyle(0x14121f, 0.9);
    g.fillRoundedRect(x - width / 2, y - height / 2, width, height, 6);
    container.add(g);
    this.addLabel(container, x, y, label, color, 24);
  }

  private addLabel(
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

  private addArrow(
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

  /** Strona 1: bohater, kilof, tablica „skarpetki”, skała „socks” i ruda +1. */
  private buildReadPage(container: Phaser.GameObjects.Container, config: MineConfig): void {
    container.add(this.scene.add.image(-230, 10, HERO_TEXTURE).setScale(6));
    container.add(
      this.scene.add.image(-145, 10, TILE_SHEETS.town.key, 115).setScale(5).setAngle(40),
    );
    this.addRock(container, 20, 28, 150, 110, false, 0);
    this.addPlate(container, 20, 28, 92, 38, 'socks');

    const board = this.scene.add.graphics();
    board.fillStyle(0x1a1220, 1).fillRect(20 - 85 - 4, -62 - 19 - 4, 170 + 8, 38 + 8);
    board.fillStyle(0x6b4029, 1).fillRect(20 - 85, -62 - 19, 170, 38);
    board.fillStyle(0x9a5f3a, 1).fillRect(20 - 85, -62 - 19, 170, 4);
    container.add(board);
    this.addLabel(container, 20, -62, 'skarpetki', TEXT_COLORS.body, 24);

    this.addArrow(container, 'right', 115, 28, 40);
    container.add(this.scene.add.image(220, 20, TILE_SHEETS.town.key, 93).setScale(5));
    this.addLabel(container, 220, 70, `+${String(oreForLevel(1, config))}`, TEXT_COLORS.good, 24);
  }

  /** Strona 2: trzy skały jak schody w dół, każda daje więcej rudy. */
  private buildDeeperPage(container: Phaser.GameObjects.Container, config: MineConfig): void {
    const spots: Array<[number, number, number]> = [
      [-210, -50, 1],
      [0, 0, 2],
      [210, 50, 3],
    ];
    for (let index = 0; index < spots.length; index += 1) {
      const [x, y, level] = spots[index]!;
      this.addRock(container, x, y, 96, 66, false, index);
      const amount = oreForLevel(level, config);
      this.addPlate(container, x, y, 64, 30, `+${String(amount)}`);
    }
    this.addArrow(container, 'right', -128, -25, 56);
    this.addArrow(container, 'down', -62, -15, 42);
    this.addArrow(container, 'right', 72, 25, 56);
    this.addArrow(container, 'down', 136, 28, 44);
  }

  /** Strona 3: belka stropu, rysy (tyle, ile w danej chwili) i sypiące się kamienie. */
  private buildCracksPage(container: Phaser.GameObjects.Container, config: MineConfig): void {
    const g = this.scene.add.graphics();
    g.fillStyle(0x1a1220, 1).fillRect(-280, -85, 560, 16);
    g.fillStyle(0x7d4d33, 1).fillRect(-280, -85, 560, 14);
    g.fillStyle(0xb9764a, 1).fillRect(-280, -85, 560, 3);
    g.lineStyle(4, 0xffb3c0, 0.95);
    const crackCount = Math.max(1, Math.min(5, Math.floor(config.cracksToCollapse)));
    const crackXs: number[] = [];
    for (let index = 0; index < crackCount; index += 1) {
      crackXs.push(
        crackCount === 1 ? 0 : Math.round(-220 + (index * 440) / (crackCount - 1)),
      );
    }
    for (const x of crackXs) {
      g.beginPath();
      g.moveTo(x, -67);
      g.lineTo(x + 14, -44);
      g.lineTo(x - 4, -20);
      g.lineTo(x + 12, 6);
      g.lineTo(x, 30);
      g.moveTo(x - 4, -20);
      g.lineTo(x - 22, -8);
      g.moveTo(x + 12, 6);
      g.lineTo(x + 30, 18);
      g.strokePath();
    }
    container.add(g);
    const stones: Array<[number, number, number, number]> = [
      [150, 40, 16, 0x7b8496],
      [178, 60, 20, 0x5c6475],
      [205, 42, 14, 0x969fb0],
      [228, 64, 12, 0x7b8496],
      [190, 72, 12, 0x5c6475],
    ];
    const stoneG = this.scene.add.graphics();
    for (const [x, y, size, color] of stones) {
      stoneG.fillStyle(color, 1).fillRect(x - size / 2, y - size / 2, size, size);
    }
    container.add(stoneG);
  }

  /** Strona 4: winda z wagonikiem z `mineRooms.json` i strzałka w górę. */
  private buildLiftPage(container: Phaser.GameObjects.Container): void {
    const g = this.scene.add.graphics();
    g.fillStyle(0x14121f, 1).fillRect(-88, -68, 176, 136);
    g.lineStyle(4, 0xffd166, 1).strokeRect(-88, -68, 176, 136);
    g.lineStyle(3, 0xb9c2d3, 1);
    g.beginPath();
    g.moveTo(0, -85);
    g.lineTo(0, -68);
    g.strokePath();
    container.add(g);
    const biome = mineBiome(1);
    const next = mineBiome(11);
    const key = paintRoomTexture(this.scene, 'cart', biome, next);
    container.add(this.scene.add.image(0, 0, key).setScale(2));
    this.addArrow(container, 'up', 150, -58, 108);
  }

  /** Strona 5: złota skała +15 i pasek lampy wypełniony w 60%. */
  private buildGoldPage(container: Phaser.GameObjects.Container, config: MineConfig): void {
    this.addRock(container, -170, 0, 150, 110, true, 2);
    const goldAmount = oreForLevel(config.goldEvery, config);
    this.addPlate(container, -170, 0, 92, 38, `+${String(goldAmount)}`, TEXT_COLORS.title);

    const g = this.scene.add.graphics();
    g.fillStyle(0x1b1730, 1).fillRoundedRect(50, -10, 240, 20, 5);
    g.fillStyle(0xffd166, 1).fillRoundedRect(52, -8, Math.round((240 - 4) * 0.6), 16, 4);
    g.lineStyle(3, 0x8b7fd0, 0.9).strokeRoundedRect(50, -10, 240, 20, 5);
    container.add(g);
  }
}
