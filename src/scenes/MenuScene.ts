import Phaser from 'phaser';
import { GAMES, MINE_WORDS } from '../systems/gameData';
import { gameIconTextureKey } from '../systems/assets';
import { layoutMenu } from '../systems/menuLayout';
import { loadSave } from '../systems/save';
import type { SaveData } from '../systems/save';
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

const BACKGROUND = 0x14121f;
const GEAR_SIZE = 56;

/**
 * Ekran wyboru gry (W-97): Arena albo Kopalnia, z paskiem krainy nad polami
 * i zębatką ustawień w prawym górnym rogu. Pola pochodzą z `games.json`,
 * więc dodanie następnej mini gry nie wymaga przebudowy ekranu.
 */
export class MenuScene extends Phaser.Scene {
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
    this.cameras.main.setBackgroundColor(BACKGROUND);
    updateTextResolution(this);
    this.starting = false;
    this.save = loadSave();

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
    this.starting = true;
    if (entry.id === 'mine') {
      this.scene.start('Mine');
    } else if (entry.id === 'arena') {
      this.scene.start('Battle');
    } else {
      // Nieznana gra z danych: wracamy do ekranu, żeby nic nie zablokowało gry.
      this.starting = false;
    }
  }
}
