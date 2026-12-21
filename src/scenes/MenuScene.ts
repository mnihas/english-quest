import Phaser from 'phaser';
import { text } from '../systems/texts';
import { crispText } from '../ui/textResolution';

const BACKGROUND = 0x14121f;
const FONT = '"Courier New", "Lucida Console", monospace';

/**
 * Tymczasowe menu — w kolejnych zadaniach zastąpi je mapa przygody.
 * Na razie pozwala sprawdzić, że ekran startowy poprawnie przekazuje sterowanie.
 */
export class MenuScene extends Phaser.Scene {
  private title!: Phaser.GameObjects.Text;
  private info!: Phaser.GameObjects.Text;

  constructor() {
    super('Menu');
  }

  create(): void {
    this.cameras.main.setBackgroundColor(BACKGROUND);

    this.title = crispText(this, 0, 0, text('app.title'), {
        fontFamily: FONT,
        fontSize: '40px',
        color: '#ffd166',
        fontStyle: 'bold',
        align: 'center',
      })
      .setOrigin(0.5);

    this.info = crispText(this, 0, 0, text('menu.info'), {
        fontFamily: FONT,
        fontSize: '22px',
        color: '#e8e3ff',
        align: 'center',
        lineSpacing: 8,
        wordWrap: { width: this.scale.width * 0.9 },
      })
      .setOrigin(0.5);

    this.layout();

    this.scale.on(Phaser.Scale.Events.RESIZE, this.layout, this);
    this.input.once(Phaser.Input.Events.POINTER_DOWN, () => {
      this.scene.start('Boot');
    });

    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.scale.off(Phaser.Scale.Events.RESIZE, this.layout, this);
    });
  }

  private layout(): void {
    const width = this.scale.width;
    const height = this.scale.height;
    const unit = Math.min(width, height);

    this.title
      .setFontSize(Phaser.Math.Clamp(Math.round(unit * 0.09), 24, 80))
      .setPosition(Math.round(width * 0.5), Math.round(height * 0.42));

    this.info
      .setFontSize(Phaser.Math.Clamp(Math.round(unit * 0.045), 14, 34))
      .setWordWrapWidth(width * 0.9)
      .setPosition(Math.round(width * 0.5), Math.round(height * 0.6));
  }
}
