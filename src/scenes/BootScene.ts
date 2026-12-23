import Phaser from 'phaser';
import { APP_VERSION, BUILD_ID, BUILD_NUMBER, COMMIT_SHA } from '../buildInfo';
import {
  HERO_SOURCE,
  HERO_TEXTURE,
  ROCK_SOURCES,
  ROCK_TEXTURES,
  assetUrl,
  enemySpriteUrl,
  enemyTextureKey,
  gameIconTextureKey,
} from '../systems/assets';
import { cardArtTextureKey, cardArtUrl, uniqueCardArt } from '../systems/cardArt';
import { DECK_DATA, ENEMIES, GAMES } from '../systems/gameData';
import { unlockSpeech } from '../systems/speech';
import { text } from '../systems/texts';
import { formatVersionLabel } from '../systems/version';
import { paintGearIcon } from '../ui/icons';
import { PixelButton } from '../ui/pixelButton';
import { readSafeAreaInsets } from '../ui/safeArea';
import { SettingsOverlay } from '../ui/SettingsOverlay';
import { SFX_KEYS, SFX_SOURCES } from '../systems/sfx';
import type { SfxName } from '../systems/sfx';
import { crispText, updateTextResolution } from '../ui/textResolution';
import {
  MIN_BODY_SIZE,
  TEXT_COLORS,
  bodySize,
  bodyStyle,
  smallStyle,
  titleSize,
  titleStyle,
} from '../ui/textStyles';

const BACKGROUND = 0x14121f;

/**
 * Pierwszy ekran gry. Na iPadzie/iPhone dźwięk i mowa działają dopiero
 * po dotknięciu ekranu, więc gra zawsze zaczyna się od „Dotknij, aby zacząć”.
 */
export class BootScene extends Phaser.Scene {
  private title!: Phaser.GameObjects.Text;
  private hint!: Phaser.GameObjects.Text;
  private version!: Phaser.GameObjects.Text;
  private gearButton!: PixelButton;
  private settingsOverlay!: SettingsOverlay;
  private readonly gearBounds = new Phaser.Geom.Rectangle(0, 0, 1, 1);
  private starting = false;
  private readonly gearSize = 56;

  constructor() {
    super('Boot');
  }

  /**
   * Grafiki wczytujemy, zanim gracz dotknie ekranu — pliki są malutkie (16×16),
   * a dzięki temu scena walki pojawia się od razu, bez migotania.
   */
  preload(): void {
    this.load.image(HERO_TEXTURE, assetUrl(HERO_SOURCE));

    // Kamienne kafelki kopalni i obrazki mini gier na ekranie wyboru (W-94, W-97).
    for (let index = 0; index < ROCK_TEXTURES.length; index += 1) {
      const source = ROCK_SOURCES[index];
      const key = ROCK_TEXTURES[index];
      if (source !== undefined && key !== undefined) {
        this.load.image(key, assetUrl(source));
      }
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
    this.starting = false;
    this.cameras.main.setBackgroundColor(BACKGROUND);
    updateTextResolution(this);

    this.title = crispText(this, 0, 0, text('app.title'), titleStyle(48, TEXT_COLORS.title, {
        align: 'center',
      }))
      .setOrigin(0.5);

    this.hint = crispText(this, 0, 0, text('boot.tap'), bodyStyle(MIN_BODY_SIZE, TEXT_COLORS.body, {
        align: 'center',
        wordWrap: { width: this.scale.width * 0.9 },
      }))
      .setOrigin(0.5);

    // Mała stopka z wersją builda — pozwala sprawdzić na telefonie,
    // czy działa już nowa wersja po aktualizacji PWA.
    this.version = crispText(
      this,
      0,
      0,
      formatVersionLabel(APP_VERSION, BUILD_NUMBER, COMMIT_SHA, BUILD_ID),
      smallStyle(TEXT_COLORS.version, {
        align: 'center',
      }),
    )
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

    // Okienko ustawień (W-80) i zębatka w prawym górnym rogu.
    this.settingsOverlay = new SettingsOverlay(this, () => this.refreshTexts());
    this.gearButton = new PixelButton(this, {
      icon: paintGearIcon,
      onClick: () => this.openSettings(),
    });
    this.gearButton.root.setDepth(10);

    this.layout();

    this.scale.on(Phaser.Scale.Events.RESIZE, this.layout, this);
    this.input.on(Phaser.Input.Events.POINTER_DOWN, this.onPointerDown, this);

    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.scale.off(Phaser.Scale.Events.RESIZE, this.layout, this);
    });
  }

  /** Układa napisy na środku ekranu w pionie i w poziomie. */
  private layout(): void {
    updateTextResolution(this);
    const width = this.scale.width;
    const height = this.scale.height;
    const unit = Math.min(width, height);

    const titlePx = titleSize(Phaser.Math.Clamp(Math.round(unit * 0.11), 28, 96));
    const hintPx = bodySize(Phaser.Math.Clamp(Math.round(unit * 0.05), 20, 40));
    const versionPx = MIN_BODY_SIZE;
    const safe = readSafeAreaInsets();

    this.title
      .setFontSize(titlePx)
      .setPosition(Math.round(width * 0.5), Math.round(height * 0.4));
    this.hint
      .setFontSize(hintPx)
      .setWordWrapWidth(width * 0.9)
      .setPosition(Math.round(width * 0.5), Math.round(height * 0.6));
    this.version
      .setFontSize(versionPx)
      .setPadding(Math.max(2, Math.round(versionPx * 0.15)))
      .setPosition(
        Math.round(width * 0.5),
        Math.round(height - safe.bottom - Math.max(8, Math.round(unit * 0.02))),
      );

    // Zębatka w prawym górnym rogu, z dala od notcha i krawędzi ekranu.
    const gearX = Math.round(width - safe.right - 12 - this.gearSize / 2);
    const gearY = Math.round(safe.top + 12 + this.gearSize / 2);
    this.gearButton.setRect(gearX, gearY, this.gearSize, this.gearSize, 24);
    this.gearBounds.setTo(
      gearX - this.gearSize / 2,
      gearY - this.gearSize / 2,
      this.gearSize,
      this.gearSize,
    );
    if (this.settingsOverlay.isOpen()) this.settingsOverlay.layout();
  }

  /** Odświeża napisy ekranu startowego po zmianie języka gry w ustawieniach (W-93). */
  private refreshTexts(): void {
    this.title.setText(text('app.title'));
    this.hint.setText(text('boot.tap'));
    this.layout();
  }

  /** Dotknięcie ekranu poza okienkiem i zębatką zaczyna grę. */
  private onPointerDown(pointer: Phaser.Input.Pointer): void {
    if (this.settingsOverlay.isOpen()) return;
    if (this.gearBounds.contains(pointer.x, pointer.y)) return;
    this.startGame();
  }

  private openSettings(): void {
    if (this.starting) return;
    this.settingsOverlay.show();
  }

  private startGame(): void {
    if (this.starting) {
      return;
    }
    this.starting = true;

    // iOS odblokowuje mowę dopiero w obsłudze dotknięcia. Robimy to tutaj,
    // bo późniejsze wypowiedzi wrogów startują już z timera, poza gestem.
    unlockSpeech();

    this.input.off(Phaser.Input.Events.POINTER_DOWN, this.onPointerDown, this);
    this.cameras.main.fadeOut(250, 0, 0, 0);
    this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => {
      this.scene.start('Menu');
    });
  }
}
