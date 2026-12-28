import Phaser from 'phaser';
import { chapterName } from '../systems/chapterText';
import { countCards } from '../systems/potatoes';
import { countAchievements } from '../systems/achievements';
import { visitorHat } from '../systems/visitor';
import { countTrophies } from '../systems/visitorTrophies';
import { potatoImage } from '../ui/potatoArt';
import { visitorTexture } from '../ui/visitorArtTextures';
import { TILE_SHEETS } from '../systems/assets';
import { stepChapter } from '../systems/chapters';
import { albumProgress, forgeMedal } from '../systems/forgeAlbum';
import { BAZAAR_DATA, FORGE_DATA, HARBOUR_DATA, chapterWords } from '../systems/gameData';
import { regularsProgress } from '../systems/bazaarSave';
import { fishAlbumProgress } from '../systems/harbourSave';
import { mineForChapter } from '../systems/mine';
import { loadSave } from '../systems/save';
import type { SaveData } from '../systems/save';
import { weekView, wordHintKey } from '../systems/stats';
import type { WeekView } from '../systems/stats';
import {
  layoutStats,
  weekBarHeight,
  HINT_LINE_HEIGHT,
  WEEK_BAR_WIDTH,
  type StatsLayout,
} from '../systems/statsLayout';
import { getChapter } from '../systems/settings';
import { cancelSpeech, speakWord } from '../systems/speech';
import { isMuted } from '../systems/sfx';
import { text } from '../systems/texts';
import type { Word } from '../systems/types';
import {
  countWordStages,
  localDateKey,
  type WordProgressMap,
  type WordStage,
  type WordStageCounts,
} from '../systems/wordStages';
import { placeTopLeftHitArea } from '../ui/hitArea';
import { paintArrowIcon } from '../ui/icons';
import { PixelButton } from '../ui/pixelButton';
import { STAGE_COLORS } from '../ui/realmBar';
import { readSafeAreaInsets } from '../ui/safeArea';
import { crispText, updateTextResolution } from '../ui/textResolution';
import { TEXT_COLORS, bodySize, bodyStyle, fitLineSize, fitTileLabel, titleStyle } from '../ui/textStyles';

const BACKGROUND = '#14121f';
const PANEL_FILL = 0x1b1730;
const PANEL_BORDER = 0xffd166;
const PANEL_RADIUS = 10;
const TILE_BORDER = 0xffd166;
const TILE_RADIUS = 6;
const TILE_TEXT_NEW = '#f2eeff';
const TILE_TEXT_OLD = '#14121f';
const RECORD_LABEL = '#c9c1f0';
const RECORD_VALUE = '#f2eeff';
const BAR_FILL = 0x8b7fd0;
const BAR_EMPTY = 0x4a4270;
/** Kolejność legendy: od najlepszego stopnia do nowych (docs/UI.md 5.4). */
const LEGEND_STAGES: readonly WordStage[] = ['mastered', 'consolidated', 'known', 'new'];

interface TileView {
  readonly word: Word;
  readonly index: number;
  readonly root: Phaser.GameObjects.Container;
  readonly graphics: Phaser.GameObjects.Graphics;
  readonly label: Phaser.GameObjects.Text;
}

/** Moneta z miasteczka na przycisku „Osiągnięcia”. */
const COIN_FRAME = 93;

/**
 * Ekran „Postępy” (W-110): kafelki słówek rozdziału z legendą i podpowiedzią,
 * rekordy areny i kopalni oraz dobre odpowiedzi w tym tygodniu. Dotknięcie
 * słówka czyta je i pokazuje tłumaczenie oraz czego brakuje do następnego stopnia.
 * Strzałki pokazują inne rozdziały bez zmiany rozdziału gry, a długie listy mają strony (W-119).
 */
export class StatsScene extends Phaser.Scene {
  private save!: SaveData;
  private progress!: WordProgressMap;
  private counts!: WordStageCounts;
  private week!: WeekView;
  /** Oglądany rozdział; rozdział gry zostaje bez zmian. */
  private chapter = 0;
  private page = 0;
  private currentLayout: StatsLayout | null = null;
  private selectedIndex: number | null = null;
  private starting = false;

  private panels!: Phaser.GameObjects.Graphics;
  private backButton!: PixelButton;
  private previousButton!: PixelButton;
  private nextButton!: PixelButton;
  private pagerButton!: PixelButton;
  private trophiesButton!: PixelButton;
  private trophiesIcon!: Phaser.GameObjects.Image;
  private trophiesLabel!: Phaser.GameObjects.Text;
  private potatoesButton!: PixelButton;
  private potatoesIcon!: Phaser.GameObjects.Image;
  private potatoesLabel!: Phaser.GameObjects.Text;
  private achievementsButton!: PixelButton;
  private achievementsIcon!: Phaser.GameObjects.Image;
  private achievementsLabel!: Phaser.GameObjects.Text;
  private titleText!: Phaser.GameObjects.Text;
  private headerLeft!: Phaser.GameObjects.Text;
  private headerRight!: Phaser.GameObjects.Text;
  private legendTexts: Phaser.GameObjects.Text[] = [];
  private tiles: TileView[] = [];
  private hintEn!: Phaser.GameObjects.Text;
  private hintRest!: Phaser.GameObjects.Text;
  private hintSentence!: Phaser.GameObjects.Text;
  private recordsTitle!: Phaser.GameObjects.Text;
  private recordLabels: Phaser.GameObjects.Text[] = [];
  private recordValues: Phaser.GameObjects.Text[] = [];
  private weekTitle!: Phaser.GameObjects.Text;
  private weekTotal!: Phaser.GameObjects.Text;
  private weekCounts: Phaser.GameObjects.Text[] = [];
  private weekDays: Phaser.GameObjects.Text[] = [];

  constructor() {
    super('Stats');
  }

  create(): void {
    this.cameras.main.setBackgroundColor(BACKGROUND);
    updateTextResolution(this);
    this.starting = false;
    this.selectedIndex = null;
    this.currentLayout = null;
    this.save = loadSave();
    this.progress = this.save.words;
    this.chapter = getChapter();
    this.page = 0;
    this.counts = countWordStages(this.progress, chapterWords(this.chapter));
    this.week = weekView(this.save.days, localDateKey(new Date()));

    this.panels = this.add.graphics().setDepth(4);

    this.backButton = new PixelButton(this, {
      label: text('stats.back'),
      onClick: () => this.backToMenu(),
    });
    this.backButton.root.setDepth(30);

    this.previousButton = new PixelButton(this, {
      icon: paintArrowIcon(-1),
      onClick: () => this.showChapter(stepChapter(this.chapter, -1)),
    });
    this.previousButton.root.setDepth(20);
    this.nextButton = new PixelButton(this, {
      icon: paintArrowIcon(1),
      onClick: () => this.showChapter(stepChapter(this.chapter, 1)),
    });
    this.nextButton.root.setDepth(20);
    this.pagerButton = new PixelButton(this, { onClick: () => this.showNextPage() });
    this.pagerButton.root.setDepth(20);

    this.trophiesButton = new PixelButton(this, { onClick: () => this.openScene('Trophies') });
    this.trophiesButton.root.setDepth(30);
    this.trophiesIcon = this.add
      .image(0, 0, visitorTexture(this, visitorHat(this.save.visitor)))
      .setScale(2)
      .setDepth(31);
    this.trophiesLabel = crispText(this, 0, 0, '', bodyStyle(23, TEXT_COLORS.body, { align: 'center' }))
      .setOrigin(0.5)
      .setPadding(2)
      .setDepth(31);

    this.potatoesButton = new PixelButton(this, { onClick: () => this.openScene('Potatoes') });
    this.potatoesButton.root.setDepth(30);
    this.potatoesIcon = potatoImage(this, 'plural', 1).setDepth(31);
    this.potatoesLabel = crispText(this, 0, 0, '', bodyStyle(23, TEXT_COLORS.body, { align: 'center' }))
      .setOrigin(0.5)
      .setPadding(2)
      .setDepth(31);

    this.achievementsButton = new PixelButton(this, { onClick: () => this.openScene('Achievements') });
    this.achievementsButton.root.setDepth(30);
    this.achievementsIcon = this.add
      .image(0, 0, TILE_SHEETS.town.key, COIN_FRAME)
      .setScale(3)
      .setDepth(31);
    this.achievementsLabel = crispText(this, 0, 0, '', bodyStyle(23, TEXT_COLORS.body, { align: 'center' }))
      .setOrigin(0.5)
      .setPadding(2)
      .setDepth(31);

    this.titleText = crispText(this, 0, 0, text('stats.title'), titleStyle(24, TEXT_COLORS.title, {
        align: 'center',
      }))
      .setOrigin(0.5)
      .setPadding(3)
      .setDepth(10);

    this.headerLeft = crispText(this, 0, 0, '', bodyStyle(26, TEXT_COLORS.body, { align: 'center' }))
      .setOrigin(0.5)
      .setPadding(2)
      .setDepth(10);
    this.headerRight = crispText(this, 0, 0, '', bodyStyle(26, TEXT_COLORS.body, { align: 'right' }))
      .setOrigin(1, 0.5)
      .setPadding(2)
      .setDepth(10);

    this.legendTexts = LEGEND_STAGES.map(() =>
      crispText(this, 0, 0, '', bodyStyle(21, TEXT_COLORS.body, { align: 'left' }))
        .setOrigin(0, 0)
        .setPadding(2)
        .setDepth(10),
    );

    this.tiles = this.makeTiles();

    this.hintEn = crispText(this, 0, 0, '', bodyStyle(23, TEXT_COLORS.title, { align: 'left' }))
      .setOrigin(0, 0)
      .setPadding(2)
      .setDepth(10);
    this.hintRest = crispText(this, 0, 0, '', bodyStyle(23, RECORD_VALUE, { align: 'left' }))
      .setOrigin(0, 0)
      .setPadding(2)
      .setDepth(10);
    this.hintSentence = crispText(this, 0, 0, '', bodyStyle(23, TEXT_COLORS.body, {
        align: 'center',
      }))
      .setOrigin(0.5, 0)
      .setPadding(2)
      .setDepth(10);

    this.recordsTitle = crispText(this, 0, 0, text('stats.records'), bodyStyle(24, TEXT_COLORS.title, {
        align: 'left',
      }))
      .setOrigin(0, 0)
      .setPadding(2)
      .setDepth(10);
    const recordKeys = [
      'stats.arenaStreak',
      'stats.mineLevel',
      'stats.mineMedal',
      'stats.ore',
      'stats.forgeAlbum',
      'stats.forgeMedal',
      'stats.harbourAlbum',
      'stats.bazaarRegulars',
    ];
    this.recordLabels = recordKeys.map((key) =>
      crispText(this, 0, 0, text(key), bodyStyle(20, RECORD_LABEL, { align: 'left' }))
        .setOrigin(0, 0.5)
        .setPadding(2)
        .setDepth(10),
    );
    this.recordValues = recordKeys.map(() =>
      crispText(this, 0, 0, '', bodyStyle(20, RECORD_VALUE, { align: 'right' }))
        .setOrigin(1, 0.5)
        .setPadding(2)
        .setDepth(10),
    );

    this.weekTitle = crispText(this, 0, 0, text('stats.week'), bodyStyle(24, TEXT_COLORS.title, {
        align: 'left',
      }))
      .setOrigin(0, 0)
      .setPadding(2)
      .setDepth(10);
    this.weekTotal = crispText(this, 0, 0, '', bodyStyle(22, TEXT_COLORS.body, { align: 'left' }))
      .setOrigin(0, 0)
      .setPadding(2)
      .setDepth(10);
    this.weekCounts = Array.from({ length: 7 }, () =>
      crispText(this, 0, 0, '0', bodyStyle(21, TEXT_COLORS.body, { align: 'center' }))
        .setOrigin(0.5, 1)
        .setPadding(2)
        .setDepth(10),
    );
    this.weekDays = Array.from({ length: 7 }, () =>
      crispText(this, 0, 0, '', bodyStyle(21, RECORD_LABEL, { align: 'center' }))
        .setOrigin(0.5, 0)
        .setPadding(2)
        .setDepth(10),
    );

    this.refreshTexts();
    this.layout();

    this.scale.on(Phaser.Scale.Events.RESIZE, this.layout, this);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.scale.off(Phaser.Scale.Events.RESIZE, this.layout, this);
      cancelSpeech();
    });
  }

  private makeTiles(): TileView[] {
    return chapterWords(this.chapter).map((word, index) => {
      const graphics = this.add.graphics();
      const label = crispText(this, 0, 0, word.en, bodyStyle(25, TILE_TEXT_NEW, {
          align: 'center',
        }))
        .setOrigin(0.5)
        .setPadding(2);
      const root = this.add.container(0, 0, [graphics, label]);
      root.setDepth(10);
      placeTopLeftHitArea(root, 1, 1);
      root.on(Phaser.Input.Events.POINTER_UP, () => this.selectWord(index));
      return { word, index, root, graphics, label };
    });
  }

  /** Pokazuje inny rozdział: od pierwszej strony i bez podpowiedzi (W-119). */
  private showChapter(chapter: number): void {
    if (this.starting) return;
    this.chapter = chapter;
    this.page = 0;
    this.selectedIndex = null;
    cancelSpeech();
    this.counts = countWordStages(this.progress, chapterWords(chapter));
    for (const tile of this.tiles) tile.root.destroy();
    this.tiles = this.makeTiles();
    this.refreshTexts();
    this.layout();
  }

  private showNextPage(): void {
    if (this.starting || this.currentLayout === null) return;
    this.page = (this.page + 1) % this.currentLayout.pageCount;
    this.layout();
  }

  /** Ustawia napisy zależne od języka gry, zapisu i tygodnia (W-92, W-110). */
  private refreshTexts(): void {
    this.titleText.setText(text('stats.title'));
    this.achievementsLabel.setText(text('achievements.button', countAchievements(this.save)));
    this.potatoesLabel.setText(text('potatoes.button', countCards(this.save.school)));
    this.trophiesLabel.setText(text('trophies.button', countTrophies(this.save.visitor)));
    this.backButton.setLabel(text('stats.back'));
    this.headerRight.setText(
      text('realm.label', { n: this.counts.mastered, total: this.counts.total }),
    );

    for (let index = 0; index < LEGEND_STAGES.length; index += 1) {
      const stage = LEGEND_STAGES[index]!;
      this.legendTexts[index]!
        .setText(`${text(`stats.legend.${stage}`)} ${this.counts[stage]}`)
        .setFontSize(bodySize(21));
    }

    const mine = mineForChapter(this.save.mine, this.chapter);
    const values = [
      String(this.save.records.longestCombo),
      String(mine.deepestLevel),
      text(`stats.medal.${mine.bestMedal}`),
      String(mine.ore),
      text('stats.albumValue', albumProgress(this.save.forge, FORGE_DATA)),
      text(`stats.medal.${forgeMedal(this.save.forge, FORGE_DATA)}`),
      text('stats.albumValue', fishAlbumProgress(this.save.harbour, HARBOUR_DATA)),
      text('stats.albumValue', regularsProgress(this.save.bazaar, BAZAAR_DATA)),
    ];
    for (let index = 0; index < this.recordValues.length; index += 1) {
      this.recordValues[index]!.setText(values[index] ?? '');
    }

    this.weekTitle.setText(text('stats.week'));
    this.weekTotal.setText(text('stats.rightAnswers', { n: this.week.total }));
    const dayLabels = text('stats.days').split(' ').filter((label) => label !== '');
    for (let index = 0; index < 7; index += 1) {
      this.weekDays[index]!.setText(dayLabels[index] ?? '');
      this.weekCounts[index]!.setText(String(this.week.days[index]?.count ?? 0));
    }
  }

  private layout(): void {
    updateTextResolution(this);
    const l = layoutStats(
      this.scale.width,
      this.scale.height,
      readSafeAreaInsets(),
      this.tiles.length,
      this.page,
    );
    this.currentLayout = l;
    this.page = l.page;

    this.drawPanels(l);
    this.drawLegend(l);

    this.backButton.setRect(
      Math.round(l.back.x + l.back.width / 2),
      Math.round(l.back.y + l.back.height / 2),
      l.back.width,
      l.back.height,
      26,
    );
    const { trophies } = l;
    const trophiesY = Math.round(trophies.y + trophies.height / 2);
    this.trophiesButton.setRect(
      trophies.x + trophies.width / 2,
      trophiesY,
      trophies.width,
      trophies.height,
    );
    this.trophiesIcon.setPosition(trophies.x + 32, trophiesY);
    this.trophiesLabel.setPosition(
      Math.round(trophies.x + 56 + (trophies.width - 62) / 2),
      trophiesY,
    );
    const { potatoes } = l;
    const potatoesY = Math.round(potatoes.y + potatoes.height / 2);
    this.potatoesButton.setRect(
      potatoes.x + potatoes.width / 2,
      potatoesY,
      potatoes.width,
      potatoes.height,
    );
    this.potatoesIcon.setPosition(potatoes.x + 28, potatoesY);
    this.potatoesLabel.setPosition(Math.round(potatoes.x + 50 + (potatoes.width - 56) / 2), potatoesY);
    const awards = l.achievements;
    const awardsY = Math.round(awards.y + awards.height / 2);
    this.achievementsButton.setRect(
      awards.x + awards.width / 2,
      awardsY,
      awards.width,
      awards.height,
    );
    this.achievementsIcon.setPosition(awards.x + 26, awardsY);
    this.achievementsLabel.setPosition(Math.round(awards.x + 48 + (awards.width - 52) / 2), awardsY);
    this.titleText.setPosition(
      Math.round(l.width / 2),
      Math.round(l.title.y + l.title.height / 2),
    );

    const headerCenterY = l.wordsHeader.y + l.wordsHeader.height / 2;
    for (const [button, r] of [
      [this.previousButton, l.previousChapter],
      [this.nextButton, l.nextChapter],
    ] as const) {
      button.setRect(r.x + r.width / 2, r.y + r.height / 2, r.width, r.height);
    }
    const chapterLabel = fitTileLabel(chapterName(this.chapter), l.chapterTitle.width - 4, 26);
    this.headerLeft
      .setText(chapterLabel.text)
      .setFontSize(chapterLabel.size)
      .setPosition(l.chapterTitle.x + l.chapterTitle.width / 2, headerCenterY);
    this.headerRight.setPosition(l.wordsHeader.x + l.wordsHeader.width, headerCenterY);
    this.pagerButton.setVisible(l.pager !== null);
    if (l.pager !== null) {
      this.pagerButton.setLabel(`${String(l.page + 1)}/${String(l.pageCount)}`);
      this.pagerButton.setRect(
        l.pager.x + l.pager.width / 2,
        l.pager.y + l.pager.height / 2,
        l.pager.width,
        l.pager.height,
        26,
      );
    }

    this.drawTiles(l);
    this.refreshHint();

    this.recordsTitle.setPosition(l.recordsTitle.x, l.recordsTitle.y);
    for (let index = 0; index < l.recordRows.length; index += 1) {
      const row = l.recordRows[index]!;
      const centerY = Math.round(row.y + row.height / 2);
      this.recordLabels[index]?.setPosition(row.x, centerY);
      this.recordValues[index]?.setPosition(row.x + row.width, centerY);
    }

    this.weekTitle.setPosition(l.weekTitle.x, l.weekTitle.y);
    this.weekTotal.setPosition(l.weekTotal.x, l.weekTotal.y);
    this.drawWeek(l);
  }

  private drawPanels(l: StatsLayout): void {
    const g = this.panels;
    g.clear();
    for (const panel of [l.wordsPanel, l.recordsPanel, l.weekPanel]) {
      g.fillStyle(PANEL_FILL, 1);
      g.fillRoundedRect(panel.x, panel.y, panel.width, panel.height, PANEL_RADIUS);
      g.lineStyle(3, PANEL_BORDER, 1);
      g.strokeRoundedRect(panel.x, panel.y, panel.width, panel.height, PANEL_RADIUS);
    }
  }

  private drawLegend(l: StatsLayout): void {
    const widths = this.legendTexts.map((label) => 16 + Math.ceil(label.width));
    const total = widths.reduce((sum, width) => sum + width, 0);
    const gap =
      widths.length > 1
        ? Math.max(4, Math.floor((l.legend.width - total) / (widths.length - 1)))
        : 0;
    const swatchY = l.legend.y + Math.round((l.legend.height - 12) / 2);
    let x = l.legend.x;
    for (let index = 0; index < LEGEND_STAGES.length; index += 1) {
      const stage = LEGEND_STAGES[index]!;
      this.panels.fillStyle(STAGE_COLORS[stage], 1);
      this.panels.fillRoundedRect(x, swatchY, 12, 12, 3);
      this.legendTexts[index]!.setPosition(Math.round(x + 16), l.legend.y);
      x += widths[index]! + gap;
    }
  }

  private drawTiles(l: StatsLayout): void {
    for (const tile of this.tiles) {
      const r = l.tiles[tile.index - l.firstTile];
      tile.root.setVisible(r !== undefined);
      if (r === undefined) continue;
      tile.root.setPosition(Math.round(r.x), Math.round(r.y));
      placeTopLeftHitArea(tile.root, r.width, r.height);
      const label = fitTileLabel(tile.word.en, r.width - 6, 25);
      tile.label
        .setText(label.text)
        .setFontSize(bodySize(label.size))
        .setPosition(Math.round(r.width / 2), Math.round(r.height / 2));
      this.drawTile(tile, r.width, r.height);
    }
  }

  private drawTile(tile: TileView, width: number, height: number): void {
    const stage = this.progress[tile.word.id]?.stage ?? 'new';
    tile.label.setColor(stage === 'new' ? TILE_TEXT_NEW : TILE_TEXT_OLD);
    const g = tile.graphics;
    g.clear();
    g.fillStyle(STAGE_COLORS[stage], 1);
    g.fillRoundedRect(0, 0, width, height, TILE_RADIUS);
    if (this.selectedIndex === tile.index) {
      g.lineStyle(3, TILE_BORDER, 1);
      g.strokeRoundedRect(2, 2, Math.max(1, width - 4), Math.max(1, height - 4), TILE_RADIUS);
    }
  }

  private refreshHint(): void {
    const l = this.currentLayout;
    if (l === null) return;
    const tile = this.selectedIndex === null ? undefined : this.tiles[this.selectedIndex];
    if (tile === undefined) {
      this.hintEn.setText('');
      this.hintRest.setText(text('stats.tapHint'));
      this.hintSentence.setText('');
    } else {
      const word = tile.word;
      this.hintEn.setText(word.en);
      this.hintRest.setText(text('stats.wordPairRest', { pl: word.pl }));
      this.hintSentence.setText(
        text(wordHintKey(this.progress[word.id], localDateKey(new Date()))),
      );
    }
    // Zdanie ma zmieścić się w jednej linii, także obok przycisku strony.
    this.hintSentence
      .setFontSize(fitLineSize(this.hintSentence.text, l.hint.width - 4, 23))
      .setWordWrapWidth(l.hint.width);

    const total = Math.ceil(this.hintEn.width) + Math.ceil(this.hintRest.width);
    const startX = l.hint.x + Math.max(0, Math.round((l.hint.width - total) / 2));
    this.hintEn.setPosition(startX, l.hint.y);
    this.hintRest.setPosition(Math.round(startX + this.hintEn.width), l.hint.y);
    this.hintSentence.setPosition(
      Math.round(l.hint.x + l.hint.width / 2),
      l.hint.y + HINT_LINE_HEIGHT,
    );
  }

  private drawWeek(l: StatsLayout): void {
    const maxCount = Math.max(0, ...this.week.days.map((day) => day.count));
    for (let index = 0; index < 7; index += 1) {
      const slot = l.weekSlots[index];
      const day = this.week.days[index];
      if (slot === undefined || day === undefined) continue;
      const barHeight = weekBarHeight(day.count, maxCount);
      const barX = Math.round(slot.x + (slot.width - WEEK_BAR_WIDTH) / 2);
      this.panels.fillStyle(day.count > 0 ? BAR_FILL : BAR_EMPTY, 1);
      this.panels.fillRect(barX, Math.round(l.weekBarBaseY - barHeight), WEEK_BAR_WIDTH, barHeight);

      const centerX = Math.round(slot.x + slot.width / 2);
      this.weekCounts[index]!.setPosition(centerX, l.weekBarBaseY - barHeight - 2);
      this.weekDays[index]!.setPosition(centerX, l.weekDayLabelY);
    }
  }

  private selectWord(index: number): void {
    const tile = this.tiles[index];
    if (tile === undefined) return;
    this.selectedIndex = index;
    if (isMuted()) {
      cancelSpeech();
    } else {
      speakWord(tile.word.en);
    }
    this.refreshHint();
    const l = this.currentLayout;
    if (l !== null) {
      for (const view of this.tiles) {
        const r = l.tiles[view.index - l.firstTile];
        if (r !== undefined) this.drawTile(view, r.width, r.height);
      }
    }
  }

  private openScene(key: 'Achievements' | 'Trophies' | 'Potatoes'): void {
    if (this.starting) return;
    this.starting = true;
    cancelSpeech();
    this.scene.start(key);
  }

  private backToMenu(): void {
    if (this.starting) return;
    this.starting = true;
    cancelSpeech();
    this.scene.start('Menu');
  }
}
