import Phaser from 'phaser';
import { shouldPlayMusic } from '../systems/music';
import { text } from '../systems/texts';
import { ModalPanel } from './modalPanel';
import { crispText } from './textResolution';
import { titleStyle } from './textStyles';

const TITLE_COLOR = '#ffd166';
const PANEL_WIDTH = 620;
const PANEL_HEIGHT = 96;
/** Dłuższy ruch to przesunięcie palcem, a po nim iPhone nie włącza dźwięku. */
const TAP_MOVE = 14;

/**
 * Napis „Dotknij, aby zacząć” na mapie po uruchomieniu gry (W-158).
 *
 * Przeglądarka nie pozwala grać muzyki przed pierwszym dotknięciem. Bez tego napisu
 * pierwszym dotknięciem bywa pole gry, więc muzyki mapy w ogóle nie słychać. Napis
 * pojawia się tylko, gdy dźwięk jest zablokowany, a muzyka włączona.
 */
export class StartPrompt {
  private readonly modal: ModalPanel;
  private readonly label: Phaser.GameObjects.Text;
  private open = false;

  /** `onHide` woła się po pierwszym dotknięciu; gdy napisu nie ma, wcale. */
  constructor(
    private readonly scene: Phaser.Scene,
    private readonly onHide: () => void = () => undefined,
  ) {
    this.modal = new ModalPanel(scene, { backdropAlpha: 0.35, backdropDepth: 1600 });
    this.label = crispText(scene, 0, 0, text('menu.start'), titleStyle(24, TITLE_COLOR, { align: 'center' }))
      .setOrigin(0.5)
      .setPadding(3)
      .setDepth(1602)
      .setVisible(false);
    if (!scene.sound.locked || !shouldPlayMusic()) return;

    this.open = true;
    this.modal.show();
    this.label.setVisible(true);
    this.modal.backdrop.on(Phaser.Input.Events.POINTER_UP, (pointer: Phaser.Input.Pointer) => {
      if (pointer.getDistance() <= TAP_MOVE) this.hide();
    });
    scene.sound.once(Phaser.Sound.Events.UNLOCKED, this.hide, this);
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      scene.sound.off(Phaser.Sound.Events.UNLOCKED, this.hide, this);
    });
    this.layout();
  }

  isOpen(): boolean {
    return this.open;
  }

  layout(): void {
    if (!this.open) return;
    const { width, height } = this.scene.scale;
    const x = Math.round(width / 2);
    const y = Math.round(height / 2);
    this.modal.setBackdropSize(width, height);
    this.modal.drawPanel(x - PANEL_WIDTH / 2, y - PANEL_HEIGHT / 2, PANEL_WIDTH, PANEL_HEIGHT);
    this.label.setPosition(x, y);
  }

  private hide(): void {
    if (!this.open) return;
    this.open = false;
    this.modal.hide();
    this.label.setVisible(false);
    this.onHide();
  }
}
