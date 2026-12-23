import Phaser from 'phaser';
import {
  HERO_SOURCE,
  HERO_TEXTURE,
  TILE_SHEETS,
  TILE_SIZE,
  assetUrl,
  enemySpriteUrl,
  enemyTextureKey,
  gameIconTextureKey,
} from '../systems/assets';
import { cardArtTextureKey, cardArtUrl, uniqueCardArt } from '../systems/cardArt';
import { DECK_DATA, ENEMIES, GAMES } from '../systems/gameData';
import { text } from '../systems/texts';
import { SFX_KEYS, SFX_SOURCES } from '../systems/sfx';
import type { SfxName } from '../systems/sfx';
import { crispText, updateTextResolution } from '../ui/textResolution';
import { TEXT_COLORS, titleStyle } from '../ui/textStyles';

const BACKGROUND = 0x14121f;
/** Ile ms widać tytuł na ciemnym tle, zanim pojawi się ekran główny. */
const SPLASH_MS = 300;

/**
 * Wczytuje pliki gry (na ciemnym tle widać tytuł) i sama przechodzi do ekranu
 * głównego (`MenuScene`, W-109). Nie ma tu już „Dotknij, aby zacząć”, ustawień
 * ani zębatki — mowę odblokowuje ekran główny przy pierwszym dotknięciu mapy.
 */
export class BootScene extends Phaser.Scene {
  private title!: Phaser.GameObjects.Text;

  constructor() {
    super('Boot');
  }

  /**
   * Grafiki wczytujemy, zanim gracz zobaczy mapę — pliki są malutkie (16×16),
   * a dzięki temu ekran główny i walka pojawiają się od razu, bez migotania.
   */
  preload(): void {
    this.load.image(HERO_TEXTURE, assetUrl(HERO_SOURCE));

    // Arkusze kafelków na mapę wyspy i do kopalni oraz obrazki mini gier (W-97, W-104, W-105).
    for (const sheet of Object.values(TILE_SHEETS)) {
      this.load.spritesheet(sheet.key, assetUrl(sheet.source), {
        frameWidth: TILE_SIZE,
        frameHeight: TILE_SIZE,
      });
    }
    for (const game of GAMES) {
      this.load.image(gameIconTextureKey(game.id), assetUrl(game.icon));
    }

    // Wszyscy wrogowie z enemies.json — pliki są malutkie (16×16), więc ładujemy od razu.
    for (const enemy of ENEMIES) {
      this.load.image(enemyTextureKey(enemy.id), enemySpriteUrl(enemy.sprite));
    }

    // Grafiki kart: tylko kafelki użyte w deck.json (Tiny Dungeon i Tiny Town).
    for (const art of uniqueCardArt(DECK_DATA.cards)) {
      this.load.image(cardArtTextureKey(art), cardArtUrl(art));
    }

    // Efekty dźwiękowe (własne WAV z tools/make-sfx.mjs).
    for (const name of Object.keys(SFX_KEYS) as SfxName[]) {
      this.load.audio(SFX_KEYS[name], assetUrl(SFX_SOURCES[name]));
    }
  }

  create(): void {
    this.cameras.main.setBackgroundColor(BACKGROUND);
    updateTextResolution(this);

    this.title = crispText(this, 0, 0, text('app.title'), titleStyle(48, TEXT_COLORS.title, {
        align: 'center',
      }))
      .setOrigin(0.5)
      .setPadding(6);

    this.layout();
    this.scale.on(Phaser.Scale.Events.RESIZE, this.layout, this);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.scale.off(Phaser.Scale.Events.RESIZE, this.layout, this);
    });

    this.time.delayedCall(SPLASH_MS, () => this.scene.start('Menu'));
  }

  /** Tytuł na środku ekranu. */
  private layout(): void {
    updateTextResolution(this);
    this.title.setPosition(
      Math.round(this.scale.width * 0.5),
      Math.round(this.scale.height * 0.5),
    );
  }
}
