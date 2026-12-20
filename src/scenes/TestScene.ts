import Phaser from 'phaser';
import { ENEMY_TEXTURE, HERO_TEXTURE } from '../systems/assets';

const BACKGROUND = 0x14121f;
const TITLE_COLOR = '#ffd166';
const LABEL_COLOR = '#e8e3ff';
const FONT = '"Courier New", "Lucida Console", monospace';

/** Bok kafelka z paczki Kenney — wszystkie grafiki mają 16×16 pikseli. */
const TILE_SIZE = 16;

/**
 * Ekran testowy grafiki. Pokazuje wybranego bohatera i wroga w powiększeniu,
 * żeby sprawdzić, czy kafelki 16×16 są ostre (bez rozmycia) na iPadzie i komputerze.
 * Zniknie, gdy powstanie scena walki.
 */
export class TestScene extends Phaser.Scene {
  private title!: Phaser.GameObjects.Text;
  private hint!: Phaser.GameObjects.Text;
  private hero!: Phaser.GameObjects.Image;
  private enemy!: Phaser.GameObjects.Image;
  private heroLabel!: Phaser.GameObjects.Text;
  private enemyLabel!: Phaser.GameObjects.Text;

  constructor() {
    super('Test');
  }

  create(): void {
    this.cameras.main.setBackgroundColor(BACKGROUND);

    // Filtrowanie „nearest” = piksele zostają kwadratowe, bez wygładzania krawędzi.
    for (const key of [HERO_TEXTURE, ENEMY_TEXTURE]) {
      this.textures.get(key).setFilter(Phaser.Textures.FilterMode.NEAREST);
    }

    this.title = this.add
      .text(0, 0, 'Ekran testowy grafiki', {
        fontFamily: FONT,
        fontSize: '32px',
        color: TITLE_COLOR,
        fontStyle: 'bold',
        align: 'center',
      })
      .setOrigin(0.5);

    this.hero = this.add.image(0, 0, HERO_TEXTURE);
    this.enemy = this.add.image(0, 0, ENEMY_TEXTURE);

    this.heroLabel = this.add
      .text(0, 0, 'Bohater', {
        fontFamily: FONT,
        fontSize: '22px',
        color: LABEL_COLOR,
        align: 'center',
      })
      .setOrigin(0.5);

    this.enemyLabel = this.add
      .text(0, 0, 'Wróg', {
        fontFamily: FONT,
        fontSize: '22px',
        color: LABEL_COLOR,
        align: 'center',
      })
      .setOrigin(0.5);

    this.hint = this.add
      .text(0, 0, 'Dotknij, aby przejść dalej', {
        fontFamily: FONT,
        fontSize: '20px',
        color: '#9b93c4',
        align: 'center',
        wordWrap: { width: this.scale.width * 0.9 },
      })
      .setOrigin(0.5);

    this.layout();

    this.scale.on(Phaser.Scale.Events.RESIZE, this.layout, this);
    this.input.once(Phaser.Input.Events.POINTER_DOWN, () => {
      this.scene.start('Menu');
    });

    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.scale.off(Phaser.Scale.Events.RESIZE, this.layout, this);
    });
  }

  /** Układa ekran od nowa — także po obróceniu iPada lub zmiane rozmiaru okna. */
  private layout(): void {
    const width = this.scale.width;
    const height = this.scale.height;
    const unit = Math.min(width, height);

    this.title
      .setFontSize(Phaser.Math.Clamp(Math.round(unit * 0.085), 22, 64))
      .setWordWrapWidth(width * 0.9)
      .setPosition(Math.round(width * 0.5), Math.round(height * 0.12));

    const labelSize = Phaser.Math.Clamp(Math.round(unit * 0.045), 14, 34);
    const centerY = Math.round(height * 0.52);

    // Powiększamy tylko całkowitą wielokrotnością kafelka — ułamkowa skala
    // rozjeżdża piksele i psuje pixel-art.
    const scale = Math.max(2, Math.floor((unit * 0.32) / TILE_SIZE));
    const halfSprite = (TILE_SIZE * scale) / 2;
    const offsetX = Math.round(width * 0.22);

    this.hero.setScale(scale).setPosition(Math.round(width * 0.5 - offsetX), centerY);
    this.enemy.setScale(scale).setPosition(Math.round(width * 0.5 + offsetX), centerY);

    const labelY = centerY + halfSprite + Math.round(labelSize * 1.1);

    this.heroLabel.setFontSize(labelSize).setPosition(this.hero.x, labelY);
    this.enemyLabel.setFontSize(labelSize).setPosition(this.enemy.x, labelY);

    this.hint
      .setFontSize(Phaser.Math.Clamp(Math.round(unit * 0.035), 14, 26))
      .setWordWrapWidth(width * 0.9)
      .setPosition(Math.round(width * 0.5), Math.round(height * 0.92));
  }
}
