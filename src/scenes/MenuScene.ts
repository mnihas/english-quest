import Phaser from 'phaser';
import { APP_VERSION, BUILD_ID, BUILD_NUMBER, COMMIT_SHA } from '../buildInfo';
import { FORGE_DATA, GAMES, chapterWords } from '../systems/gameData';
import { gameIconTextureKey } from '../systems/assets';
import { chapterName } from '../systems/chapterText';
import { layoutMenu } from '../systems/menuLayout';
import { albumProgress, forgeMedal } from '../systems/forgeAlbum';
import { mineForChapter } from '../systems/mine';
import type { Medal } from '../systems/mine';
import { loadSave } from '../systems/save';
import type { SaveData } from '../systems/save';
import { getChapter } from '../systems/settings';
import { unlockSpeechOnPointerDown, unlockSpeechOnPointerUp } from '../systems/speech';
import { SEA_COLOR } from '../systems/worldMapArt';
import { text } from '../systems/texts';
import type { GameEntry } from '../systems/types';
import { formatVersionLabel } from '../systems/version';
import { countWordStages } from '../systems/wordStages';
import { ChapterPicker } from '../ui/chapterPicker';
import { GameCard, type GameCardMedal } from '../ui/gameCard';
import { paintGearIcon, paintProgressIcon } from '../ui/icons';
import { PixelButton } from '../ui/pixelButton';
import { RealmBar } from '../ui/realmBar';
import { readSafeAreaInsets } from '../ui/safeArea';
import { SettingsOverlay } from '../ui/SettingsOverlay';
import { crispText, updateTextResolution } from '../ui/textResolution';
import { TEXT_COLORS, bodyStyle, fitTileLabel, titleSize, titleStyle } from '../ui/textStyles';
import { WorldMap } from '../ui/worldMap';

const GEAR_SIZE = 56;
const PANEL_FILL = 0x14121f;
const PANEL_ALPHA = 0.88;
const BAR_RADIUS = 10;
const VERSION_RADIUS = 8;
/** Szerokość tła pod napisem wersji — tekst + zapas po obu stronach. */
const VERSION_PAD = 16;

/** Scena Phasera dla gry z `games.json`. */
const GAME_SCENES: Readonly<Record<string, string>> = {
  arena: 'Battle',
  forge: 'Forge',
  mine: 'Mine',
};

/**
 * Ekran główny (W-109): mapa wyspy z tytułem i paskiem krainy na górze,
 * wyborem rozdziału (W-116), wersją na dole, zębatką ustawień i polami gier z `games.json`
 * (Arena, Kuźnia i Kopalnia). Pola wskazują miejsca na mapie (W-104).
 */
export class MenuScene extends Phaser.Scene {
  private worldMap!: WorldMap;
  private topBarPanel!: Phaser.GameObjects.Graphics;
  private title!: Phaser.GameObjects.Text;
  private mastered!: Phaser.GameObjects.Text;
  private realmBar!: RealmBar;
  private versionPanel!: Phaser.GameObjects.Graphics;
  private version!: Phaser.GameObjects.Text;
  private chapterButton!: PixelButton;
  private chapterPicker!: ChapterPicker;
  private progressButton!: PixelButton;
  private gearButton!: PixelButton;
  private settingsOverlay!: SettingsOverlay;
  private cards: GameCard[] = [];
  private save!: SaveData;
  private starting = false;

  constructor() {
    super('Menu');
  }

  create(): void {
    this.cameras.main.setBackgroundColor(SEA_COLOR);
    updateTextResolution(this);
    this.starting = false;
    this.save = loadSave();

    this.worldMap = new WorldMap(this);
    this.topBarPanel = this.add.graphics().setDepth(9);
    this.title = crispText(this, 0, 0, text('app.title'), titleStyle(24, TEXT_COLORS.title, {
        align: 'left',
      }))
      .setOrigin(0, 0)
      .setPadding(3)
      .setDepth(10);
    this.mastered = crispText(this, 0, 0, '', bodyStyle(24, TEXT_COLORS.body, {
        align: 'right',
      }))
      .setOrigin(1, 0)
      .setPadding(2)
      .setDepth(10);
    this.realmBar = new RealmBar(this, 10, { showLabel: false, barHeight: 18 });

    this.versionPanel = this.add.graphics().setDepth(9);
    this.version = crispText(
      this,
      0,
      0,
      formatVersionLabel(APP_VERSION, BUILD_NUMBER, COMMIT_SHA, BUILD_ID),
      bodyStyle(20, TEXT_COLORS.version, { align: 'center' }),
    )
      .setOrigin(0.5)
      .setPadding(2)
      .setDepth(10);

    this.settingsOverlay = new SettingsOverlay(this, () => this.refreshTexts());
    this.chapterPicker = new ChapterPicker(this, () => this.refreshTexts());
    this.chapterButton = new PixelButton(this, { onClick: () => this.openChapterPicker() });
    this.chapterButton.setTone('accent');
    this.chapterButton.root.setDepth(20);
    this.progressButton = new PixelButton(this, {
      icon: paintProgressIcon,
      label: text('stats.title'),
      onClick: () => this.openProgress(),
    });
    this.progressButton.root.setDepth(20);
    this.gearButton = new PixelButton(this, {
      icon: paintGearIcon,
      onClick: () => this.openSettings(),
    });
    this.gearButton.root.setDepth(20);

    this.cards = GAMES.map(
      (entry) =>
        new GameCard(this, {
          entry,
          iconTexture: gameIconTextureKey(entry.id),
          onClick: () => this.chooseGame(entry),
        }),
    );
    for (const card of this.cards) card.setDepth(10);

    this.refreshTexts();

    // iOS odblokowuje mowę dopiero po dotknięciu. Robimy to raz po wczytaniu
    // strony: przy pierwszym POINTER_DOWN i jeszcze raz przy pierwszym POINTER_UP
    // (dotknięcie od razu pola gry też się liczy).
    this.input.on(Phaser.Input.Events.POINTER_DOWN, this.onPointerDown, this);
    this.input.on(Phaser.Input.Events.POINTER_UP, this.onPointerUp, this);

    this.scale.on(Phaser.Scale.Events.RESIZE, this.layout, this);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.scale.off(Phaser.Scale.Events.RESIZE, this.layout, this);
      this.input.off(Phaser.Input.Events.POINTER_DOWN, this.onPointerDown, this);
      this.input.off(Phaser.Input.Events.POINTER_UP, this.onPointerUp, this);
    });
  }

  private layout(): void {
    updateTextResolution(this);
    const width = this.scale.width;
    const height = this.scale.height;
    for (const game of GAMES) {
      const key = gameIconTextureKey(game.id);
      if (this.textures.exists(key)) {
        this.textures.get(key).setFilter(Phaser.Textures.FilterMode.NEAREST);
      }
    }
    const l = layoutMenu(width, height, readSafeAreaInsets(), GAMES.length);

    this.worldMap.layout(width, l.cards[0]?.y ?? height / 2);

    this.topBarPanel.clear();
    this.topBarPanel.fillStyle(PANEL_FILL, PANEL_ALPHA);
    this.topBarPanel.fillRoundedRect(
      l.topBar.x,
      l.topBar.y,
      l.topBar.width,
      l.topBar.height,
      BAR_RADIUS,
    );
    this.title
      .setFontSize(titleSize(l.titleSize))
      .setPosition(l.title.x, l.title.y + Math.round((24 - l.titleSize) / 2));
    this.mastered.setPosition(l.mastered.x + l.mastered.width, l.mastered.y);
    this.realmBar.setRect(l.realm.x, l.realm.y, l.realm.width, l.realm.height);

    const versionBgWidth = Math.min(l.version.width, Math.ceil(this.version.width) + VERSION_PAD);
    const versionCenterX = Math.round(l.version.x + l.version.width / 2);
    this.versionPanel.clear();
    this.versionPanel.fillStyle(PANEL_FILL, PANEL_ALPHA);
    this.versionPanel.fillRoundedRect(
      Math.round(versionCenterX - versionBgWidth / 2),
      l.version.y,
      versionBgWidth,
      l.version.height,
      VERSION_RADIUS,
    );
    this.version.setPosition(versionCenterX, l.version.y + l.version.height / 2);

    const chapterLabel = fitTileLabel(chapterName(getChapter()), l.chapter.width - 16, 26);
    this.chapterButton.setLabel(chapterLabel.text);
    this.chapterButton.setRect(
      l.chapter.x + l.chapter.width / 2,
      l.chapter.y + l.chapter.height / 2,
      l.chapter.width,
      l.chapter.height,
      chapterLabel.size,
    );
    this.progressButton.setRect(
      l.progress.x + l.progress.width / 2,
      l.progress.y + l.progress.height / 2,
      l.progress.width,
      l.progress.height,
      26,
    );
    this.gearButton.setRect(
      l.gear.x + GEAR_SIZE / 2,
      l.gear.y + GEAR_SIZE / 2,
      GEAR_SIZE,
      GEAR_SIZE,
      24,
    );
    for (let index = 0; index < this.cards.length; index += 1) {
      const card = l.cards[index];
      if (card === undefined) continue;
      this.cards[index]!.setRect(card.x, card.y, card.width, card.height);
    }
    if (this.settingsOverlay.isOpen()) this.settingsOverlay.layout();
    this.chapterPicker.layout();
  }

  /** Odświeża napisy, rekordy i pasek krainy po zmianie języka gry (W-93). */
  private refreshTexts(): void {
    this.save = loadSave();
    const counts = countWordStages(this.save.words, chapterWords(getChapter()));
    this.title.setText(text('app.title'));
    this.progressButton.setLabel(text('stats.title'));
    this.mastered.setText(text('realm.label', { n: counts.mastered, total: counts.total }));
    this.realmBar.update(counts);
    for (let index = 0; index < this.cards.length; index += 1) {
      const entry = GAMES[index];
      if (entry === undefined) continue;
      this.cards[index]!.refresh(this.detailFor(entry), this.medalFor(entry));
    }
    this.layout();
  }

  private detailFor(entry: GameEntry): string {
    if (entry.id === 'forge') {
      return text(entry.detailKey, albumProgress(this.save.forge, FORGE_DATA));
    }
    if (entry.id === 'mine') {
      const deepest = mineForChapter(this.save.mine, getChapter()).deepestLevel;
      return deepest > 0
        ? text('menu.mineDetail', { n: deepest })
        : text('menu.mineNoRecord');
    }
    return text(entry.detailKey, { n: this.save.records.longestCombo });
  }

  private medalFor(entry: GameEntry): GameCardMedal | null {
    let id: Medal;
    if (entry.id === 'forge') id = forgeMedal(this.save.forge, FORGE_DATA);
    else if (entry.id === 'mine') id = mineForChapter(this.save.mine, getChapter()).bestMedal;
    else return null;
    return { id, label: text(`menu.medal.${id}`) };
  }

  private onPointerDown(): void {
    unlockSpeechOnPointerDown();
  }

  private onPointerUp(): void {
    unlockSpeechOnPointerUp();
  }

  private openSettings(): void {
    if (this.isBusy()) return;
    this.settingsOverlay.show();
  }

  private openChapterPicker(): void {
    if (this.isBusy()) return;
    this.chapterPicker.show(this.save);
  }

  /** Trwa przejście do gry albo otwarte jest okienko: reszta ekranu nie reaguje. */
  private isBusy(): boolean {
    return this.starting || this.settingsOverlay.isOpen() || this.chapterPicker.isOpen();
  }

  /** Otwiera ekran „Postępy” (W-110). */
  private openProgress(): void {
    if (this.isBusy()) return;
    this.starting = true;
    this.scene.start('Stats');
  }

  private chooseGame(entry: GameEntry): void {
    if (this.isBusy()) return;
    const scene = GAME_SCENES[entry.id];
    // Nieznana gra z danych: zostajemy na ekranie, żeby nic nie zablokowało gry.
    if (scene === undefined) return;
    this.starting = true;
    this.worldMap.walkTo(entry.id, () => this.scene.start(scene));
  }
}
