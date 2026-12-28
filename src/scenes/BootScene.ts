import Phaser from 'phaser';
import {
  FORGE_ART,
  POTATO_ART,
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
import { SFX_KEYS, SFX_SOURCES } from '../systems/sfx';
import type { SfxName } from '../systems/sfx';
import { SEA_COLOR } from '../systems/worldMapArt';

/**
 * Wczytuje pliki gry i od razu przechodzi do ekranu głównego (`MenuScene`,
 * W-109). Nie pokazuje żadnych napisów: w czasie wczytywania widać tylko kolor
 * morza, taki sam jak tło mapy, więc mapa pojawia się bez mignięcia. Mowę
 * odblokowuje ekran główny przy pierwszym dotknięciu mapy.
 */
export class BootScene extends Phaser.Scene {
  constructor() {
    super('Boot');
  }

  init(): void {
    this.cameras.main.setBackgroundColor(SEA_COLOR);
  }

  /**
   * Grafiki wczytujemy, zanim gracz zobaczy mapę — pliki są malutkie (16×16),
   * a dzięki temu ekran główny i walka pojawiają się od razu, bez migotania.
   */
  preload(): void {
    this.load.image(HERO_TEXTURE, assetUrl(HERO_SOURCE));

    // Kuźnia: tło i budynek na mapie to obrazy, ogień i ulepszenia to arkusze (W-101).
    for (const art of [FORGE_ART.backdrop, FORGE_ART.house]) {
      this.load.image(art.key, assetUrl(art.source));
    }
    for (const art of [FORGE_ART.fire, FORGE_ART.upgrades, ...Object.values(POTATO_ART)]) {
      this.load.spritesheet(art.key, assetUrl(art.source), {
        frameWidth: art.width,
        frameHeight: art.height,
      });
    }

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
    this.scene.start('Menu');
  }
}
