import Phaser from 'phaser';
import { GAMES, MINE_WORDS } from '../systems/gameData';
import { gameIconTextureKey } from '../systems/assets';
import { layoutMenu } from '../systems/menuLayout';
import { loadSave } from '../systems/save';
import type { SaveData } from '../systems/save';
import { SEA_COLOR } from '../systems/worldMapArt';
import { text } from '../systems/texts';
import type { GameEntry } from '../systems/types';
import { countWordStages } from '../systems/wordStages';
import { GameCard, type GameCardMedal } from '../ui/gameCard';
import { paintGearIcon } from '../ui/icons';
import { PixelButton } from '../ui/pixelButton';
import { RealmBar } from '../ui/realmBar';
import { readSafeAreaInsets } from '../ui/safeArea';
import { SettingsOverlay } from '../ui/SettingsOverlay';
import { updateTextResolution } from '../ui/textResolution';
import { WorldMap } from '../ui/worldMap';

const GEAR_SIZE = 56;
/** Scena Phasera dla gry z `games.json`. */
const GAME_SCENES: Readonly<Record<string, string>> = { arena: 'Battle', mine: 'Mine' };

/**
 * Ekran wyboru gry (W-97): Arena albo Kopalnia, z paskiem krainy nad polami
 * i zębatką ustawień w prawym górnym rogu. W tle jest mapa wyspy (W-104),
 * a pola gier wskazują miejsca na niej. Pola pochodzą z `games.json`,
 * więc dodanie następnej mini gry nie wymaga przebudowy ekranu.
 */
export class MenuScene extends Phaser.Scene {
  private worldMap!: WorldMap;
  private realmPanel!: Phaser.GameObjects.Graphics;
  private realmBar!: RealmBar;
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
    this.realmPanel = this.add.graphics().setDepth(9);
    this.realmBar = new RealmBar(this, 10);

    this.settingsOverlay = new SettingsOverlay(this, () => this.refreshTexts());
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

    this.scale.on(Phaser.Scale.Events.RESIZE, this.layout, this);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.scale.off(Phaser.Scale.Events.RESIZE, this.layout, this);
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
    this.realmPanel.clear();
    this.realmPanel.fillStyle(0x14121f, 0.88);
    this.realmPanel.fillRoundedRect(
      l.realm.x - 8,
      l.realm.y - 6,
      l.realm.width + 16,
      l.realm.height + 14,
      10,
    );
    this.realmBar.setRect(l.realm.x, l.realm.y, l.realm.width, l.realm.height);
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
  }

  /** Odświeża napisy, rekordy i pasek krainy po zmianie języka gry (W-93). */
  private refreshTexts(): void {
    this.save = loadSave();
    this.realmBar.update(countWordStages(this.save.words, MINE_WORDS));
    for (let index = 0; index < this.cards.length; index += 1) {
      const entry = GAMES[index];
      if (entry === undefined) continue;
      this.cards[index]!.refresh(this.detailFor(entry), this.medalFor(entry));
    }
    this.layout();
  }

  private detailFor(entry: GameEntry): string {
    if (entry.id === 'mine') {
      const deepest = this.save.mine.deepestLevel;
      return deepest > 0
        ? text('menu.mineDetail', { n: deepest })
        : text('menu.mineNoRecord');
    }
    return text(entry.detailKey, { n: this.save.records.longestCombo });
  }

  private medalFor(entry: GameEntry): GameCardMedal | null {
    if (entry.id !== 'mine') return null;
    const id = this.save.mine.bestMedal;
    return { id, label: text(`menu.medal.${id}`) };
  }

  private openSettings(): void {
    if (this.starting) return;
    this.settingsOverlay.show();
  }

  private chooseGame(entry: GameEntry): void {
    if (this.starting || this.settingsOverlay.isOpen()) return;
    const scene = GAME_SCENES[entry.id];
    // Nieznana gra z danych: zostajemy na ekranie, żeby nic nie zablokowało gry.
    if (scene === undefined) return;
    this.starting = true;
    this.worldMap.walkTo(entry.id, () => this.scene.start(scene));
  }
}
