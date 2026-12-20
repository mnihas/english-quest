import Phaser from 'phaser';
import { ENEMY_SOURCE, ENEMY_TEXTURE, HERO_SOURCE, HERO_TEXTURE, assetUrl } from '../systems/assets';

const BACKGROUND = 0x14121f;
const TITLE_COLOR = '#ffd166';
const HINT_COLOR = '#e8e3ff';
const FONT = '"Courier New", "Lucida Console", monospace';

/**
 * Pierwszy ekran gry. Na iPadzie/iPhone dźwięk i mowa działają dopiero
 * po dotknięciu ekranu, więc gra zawsze zaczyna się od „Dotknij, aby zacząć”.
 */
export class BootScene extends Phaser.Scene {
  private title!: Phaser.GameObjects.Text;
  private hint!: Phaser.GameObjects.Text;
  private starting = false;

  constructor() {
    super('Boot');
  }

  /**
   * Grafiki wczytujemy, zanim gracz dotknie ekranu — pliki są malutkie (16×16),
   * a dzięki temu ekran testowy pojawia się od razu, bez migotania.
   */
  preload(): void {
    this.load.image(HERO_TEXTURE, assetUrl(HERO_SOURCE));
    this.load.image(ENEMY_TEXTURE, assetUrl(ENEMY_SOURCE));
  }

  create(): void {
    this.starting = false;
    this.cameras.main.setBackgroundColor(BACKGROUND);

    this.title = this.add
      .text(0, 0, 'English Quest', {
        fontFamily: FONT,
        fontSize: '48px',
        color: TITLE_COLOR,
        fontStyle: 'bold',
        align: 'center',
      })
      .setOrigin(0.5);

    this.hint = this.add
      .text(0, 0, 'Dotknij, aby zacząć', {
        fontFamily: FONT,
        fontSize: '24px',
        color: HINT_COLOR,
        align: 'center',
        wordWrap: { width: this.scale.width * 0.9 },
      })
      .setOrigin(0.5);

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

    this.title.setFontSize(titleSize).setPosition(width * 0.5, height * 0.4);
    this.hint
      .setFontSize(hintSize)
      .setWordWrapWidth(width * 0.9)
      .setPosition(width * 0.5, height * 0.6);
  }

  private startGame(): void {
    if (this.starting) {
      return;
    }
    this.starting = true;

    this.input.off(Phaser.Input.Events.POINTER_DOWN, this.startGame, this);
    this.cameras.main.fadeOut(250, 0, 0, 0);
    this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => {
      this.scene.start('Test');
    });
  }
}
