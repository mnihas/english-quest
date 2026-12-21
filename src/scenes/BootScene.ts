import Phaser from 'phaser';
import { APP_VERSION, BUILD_ID, BUILD_NUMBER, COMMIT_SHA } from '../buildInfo';
import rawDeck from '../data/deck.json';
import rawEnemies from '../data/enemies.json';
import { HERO_SOURCE, HERO_TEXTURE, assetUrl, enemySpriteUrl, enemyTextureKey } from '../systems/assets';
import { cardArtTextureKey, cardArtUrl, uniqueCardArt } from '../systems/cardArt';
import { parseEnemies } from '../systems/enemies';
import { unlockSpeech } from '../systems/speech';
import { text } from '../systems/texts';
import { formatVersionLabel } from '../systems/version';
import { readSafeAreaInsets } from '../ui/safeArea';
import { SFX_KEYS, SFX_SOURCES } from '../systems/sfx';
import type { SfxName } from '../systems/sfx';
import type { DeckData, EnemiesData } from '../systems/types';
import { crispText } from '../ui/textResolution';

const enemiesData = rawEnemies as unknown as EnemiesData;
const ENEMIES = parseEnemies(enemiesData);
const DECK_DATA = rawDeck as unknown as DeckData;

const BACKGROUND = 0x14121f;
const TITLE_COLOR = '#ffd166';
const HINT_COLOR = '#e8e3ff';
const VERSION_COLOR = '#7f7a99';
const FONT = '"Courier New", "Lucida Console", monospace';

/**
 * Pierwszy ekran gry. Na iPadzie/iPhone dźwięk i mowa działają dopiero
 * po dotknięciu ekranu, więc gra zawsze zaczyna się od „Dotknij, aby zacząć”.
 */
export class BootScene extends Phaser.Scene {
  private title!: Phaser.GameObjects.Text;
  private hint!: Phaser.GameObjects.Text;
  private version!: Phaser.GameObjects.Text;
  private starting = false;

  constructor() {
    super('Boot');
  }

  /**
   * Grafiki wczytujemy, zanim gracz dotknie ekranu — pliki są malutkie (16×16),
   * a dzięki temu scena walki pojawia się od razu, bez migotania.
   */
  preload(): void {
    this.load.image(HERO_TEXTURE, assetUrl(HERO_SOURCE));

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
    this.starting = false;
    this.cameras.main.setBackgroundColor(BACKGROUND);

    this.title = crispText(this, 0, 0, text('app.title'), {
        fontFamily: FONT,
        fontSize: '48px',
        color: TITLE_COLOR,
        fontStyle: 'bold',
        align: 'center',
      })
      .setOrigin(0.5);

    this.hint = crispText(this, 0, 0, text('boot.tap'), {
        fontFamily: FONT,
        fontSize: '24px',
        color: HINT_COLOR,
        align: 'center',
        wordWrap: { width: this.scale.width * 0.9 },
      })
      .setOrigin(0.5);

    // Mała stopka z wersją builda — pozwala sprawdzić na telefonie,
    // czy działa już nowa wersja po aktualizacji PWA.
    this.version = crispText(this, 0, 0, formatVersionLabel(APP_VERSION, BUILD_NUMBER, COMMIT_SHA, BUILD_ID), {
        fontFamily: FONT,
        fontSize: '14px',
        color: VERSION_COLOR,
        align: 'center',
      })
      .setOrigin(0.5, 1);

    // Delikatne mruganie zachęty — widoczne bez wskazywania myszką.
    this.tweens.add({
      targets: this.hint,
      alpha: 0.35,
      duration: 900,
      ease: 'Sine.easeInOut',
      yoyo: true,
      repeat: -1,
    });

    this.layout();

    this.scale.on(Phaser.Scale.Events.RESIZE, this.layout, this);
    this.input.once(Phaser.Input.Events.POINTER_DOWN, this.startGame, this);

    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.scale.off(Phaser.Scale.Events.RESIZE, this.layout, this);
    });
  }

  /** Układa napisy na środku ekranu w pionie i w poziomie. */
  private layout(): void {
    const width = this.scale.width;
    const height = this.scale.height;
    const unit = Math.min(width, height);

    const titleSize = Phaser.Math.Clamp(Math.round(unit * 0.11), 28, 96);
    const hintSize = Phaser.Math.Clamp(Math.round(unit * 0.05), 16, 40);
    const versionSize = Phaser.Math.Clamp(Math.round(unit * 0.024), 11, 18);
    const safe = readSafeAreaInsets();

    this.title
      .setFontSize(titleSize)
      .setPosition(Math.round(width * 0.5), Math.round(height * 0.4));
    this.hint
      .setFontSize(hintSize)
      .setWordWrapWidth(width * 0.9)
      .setPosition(Math.round(width * 0.5), Math.round(height * 0.6));
    this.version
      .setFontSize(versionSize)
      .setPadding(Math.max(2, Math.round(versionSize * 0.15)))
      .setPosition(
        Math.round(width * 0.5),
        Math.round(height - safe.bottom - Math.max(8, Math.round(unit * 0.02))),
      );
  }

  private startGame(): void {
    if (this.starting) {
      return;
    }
    this.starting = true;

    // iOS odblokowuje mowę dopiero w obsłudze dotknięcia. Robimy to tutaj,
    // bo późniejsze wypowiedzi wrogów startują już z timera, poza gestem.
    unlockSpeech();

    this.input.off(Phaser.Input.Events.POINTER_DOWN, this.startGame, this);
    this.cameras.main.fadeOut(250, 0, 0, 0);
    this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => {
      this.scene.start('Battle');
    });
  }
}
