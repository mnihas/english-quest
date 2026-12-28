import Phaser from 'phaser';
import { layoutChapterPicker } from '../systems/chapterLayout';
import { chapterName } from '../systems/chapterText';
import { CHAPTERS } from '../systems/chapters';
import { chapterWords } from '../systems/gameData';
import { mineForChapter } from '../systems/mine';
import type { SaveData } from '../systems/save';
import { getChapter, setChapter } from '../systems/settings';
import { text } from '../systems/texts';
import { countFinds } from '../systems/visitorFinds';
import { countWordStages } from '../systems/wordStages';
import { MEDAL_COLORS } from './gameCard';
import { placeTopLeftHitArea } from './hitArea';
import { ModalPanel } from './modalPanel';
import { PixelButton } from './pixelButton';
import { RealmBar } from './realmBar';
import { readSafeAreaInsets } from './safeArea';
import { crispText } from './textResolution';
import { TEXT_COLORS, bodyStyle, fitLineSize, titleStyle } from './textStyles';

const DEPTH = 1500;
const TILE_FILL = 0x241f3d;
const TILE_BORDER = 0x4a4270;
const SELECTED_FILL = 0x3a3163;
const SELECTED_BORDER = 0xffd166;
const TILE_RADIUS = 10;

interface ChapterTile {
  readonly chapter: number;
  readonly root: Phaser.GameObjects.Container;
  readonly graphics: Phaser.GameObjects.Graphics;
  readonly name: Phaser.GameObjects.Text;
  readonly mastered: Phaser.GameObjects.Text;
  readonly finds: Phaser.GameObjects.Text;
  readonly bar: RealmBar;
}

/**
 * Okienko „Wybierz zestaw” (W-116): 9 kafli z tematami, paskiem krainy
 * i medalem kopalni. Dotknięcie kafla od razu wybiera zestaw i zamyka okienko.
 */
export class ChapterPicker {
  private readonly modal: ModalPanel;
  private readonly title: Phaser.GameObjects.Text;
  private readonly hint: Phaser.GameObjects.Text;
  private readonly closeButton: PixelButton;
  private readonly tiles: ChapterTile[];
  private save: SaveData | null = null;
  private open = false;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly onChange: () => void,
  ) {
    this.modal = new ModalPanel(scene, { backdropDepth: DEPTH });
    this.title = crispText(scene, 0, 0, '', titleStyle(24, TEXT_COLORS.title))
      .setOrigin(0, 0)
      .setPadding(3)
      .setDepth(DEPTH + 2);
    this.hint = crispText(scene, 0, 0, '', bodyStyle(24, TEXT_COLORS.version, { align: 'right' }))
      .setOrigin(1, 0)
      .setPadding(2)
      .setDepth(DEPTH + 2);
    this.closeButton = new PixelButton(scene, { onClick: () => this.hide() });
    this.closeButton.root.setDepth(DEPTH + 2);
    this.tiles = CHAPTERS.map((chapter) => this.makeTile(chapter));
    this.hide();
  }

  isOpen(): boolean {
    return this.open;
  }

  show(save: SaveData): void {
    this.save = save;
    this.open = true;
    this.modal.show();
    this.setContentVisible(true);
    this.title.setText(text('chapter.choose'));
    this.hint.setText(text('chapter.hint'));
    this.closeButton.setLabel(text('chapter.close'));
    this.layout();
  }

  hide(): void {
    this.open = false;
    this.modal.hide();
    this.setContentVisible(false);
  }

  layout(): void {
    const save = this.save;
    if (!this.open || save === null) return;
    const { width, height } = this.scene.scale;
    const l = layoutChapterPicker(width, height, readSafeAreaInsets(), this.tiles.length);
    this.modal.setBackdropSize(width, height);
    this.modal.drawPanel(l.panel.x, l.panel.y, l.panel.width, l.panel.height);
    this.title.setPosition(l.title.x, l.title.y);
    this.hint.setPosition(l.hint.x + l.hint.width, l.hint.y);
    this.closeButton.setRect(
      l.close.x + l.close.width / 2,
      l.close.y + l.close.height / 2,
      l.close.width,
      l.close.height,
      28,
    );

    for (let index = 0; index < this.tiles.length; index += 1) {
      const tile = this.tiles[index]!;
      const r = l.tiles[index]!;
      const counts = countWordStages(save.words, chapterWords(tile.chapter));
      const selected = tile.chapter === getChapter();
      const name = chapterName(tile.chapter);

      tile.root.setPosition(r.x, r.y);
      placeTopLeftHitArea(tile.root, r.width, r.height);
      tile.name
        .setText(name)
        .setFontSize(fitLineSize(name, l.tileName.width - 4, 25))
        .setPosition(l.tileName.x, l.tileName.y);
      tile.bar.setRect(r.x + l.tileBar.x, r.y + l.tileBar.y, l.tileBar.width, l.tileBar.height);
      tile.bar.update(counts);
      tile.mastered
        .setText(text('realm.label', { n: counts.mastered, total: counts.total }))
        .setPosition(l.tileMastered.x, l.tileMastered.y);
      tile.finds
        .setText(text('chapter.finds', countFinds(save.visitor, tile.chapter)))
        .setPosition(l.tileFinds.x, l.tileFinds.y);

      const g = tile.graphics;
      g.clear();
      g.fillStyle(selected ? SELECTED_FILL : TILE_FILL, 1);
      g.fillRoundedRect(0, 0, r.width, r.height, TILE_RADIUS);
      g.lineStyle(selected ? 4 : 2, selected ? SELECTED_BORDER : TILE_BORDER, 1);
      g.strokeRoundedRect(0, 0, r.width, r.height, TILE_RADIUS);

      const medal = MEDAL_COLORS[mineForChapter(save.mine, tile.chapter).bestMedal];
      if (medal !== undefined) {
        const radius = l.tileMedal.width / 2;
        g.fillStyle(medal, 1);
        g.fillCircle(l.tileMedal.x + radius, l.tileMedal.y + radius, radius);
        g.lineStyle(2, 0x14121f, 1);
        g.strokeCircle(l.tileMedal.x + radius, l.tileMedal.y + radius, radius);
      }
    }
  }

  private makeTile(chapter: number): ChapterTile {
    const graphics = this.scene.add.graphics();
    const name = crispText(this.scene, 0, 0, '', bodyStyle(25)).setOrigin(0, 0).setPadding(2);
    const mastered = crispText(this.scene, 0, 0, '', bodyStyle(22, TEXT_COLORS.version))
      .setOrigin(0, 0)
      .setPadding(2);
    const finds = crispText(this.scene, 0, 0, '', bodyStyle(22, TEXT_COLORS.title))
      .setOrigin(0, 0)
      .setPadding(2);
    const root = this.scene.add
      .container(0, 0, [graphics, name, mastered, finds])
      .setDepth(DEPTH + 2);
    placeTopLeftHitArea(root, 1, 1);
    root.on(Phaser.Input.Events.POINTER_UP, () => this.choose(chapter));
    const bar = new RealmBar(this.scene, DEPTH + 3, { showLabel: false, barHeight: 14 });
    return { chapter, root, graphics, name, mastered, finds, bar };
  }

  private choose(chapter: number): void {
    if (!this.open) return;
    setChapter(chapter);
    this.hide();
    this.onChange();
  }

  private setContentVisible(visible: boolean): void {
    this.title.setVisible(visible);
    this.hint.setVisible(visible);
    this.closeButton.setVisible(visible);
    for (const tile of this.tiles) {
      tile.root.setVisible(visible);
      if (tile.root.input !== null) tile.root.input.enabled = visible;
      tile.bar.setVisible(visible);
    }
  }
}
