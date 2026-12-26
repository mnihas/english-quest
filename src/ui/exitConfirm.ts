import Phaser from 'phaser';
import { layoutChoiceButtons, centerX as rectCenterX, centerY as rectCenterY } from '../systems/layout';
import { text } from '../systems/texts';
import { ModalPanel } from './modalPanel';
import { PixelButton, type ButtonTone } from './pixelButton';
import { crispText } from './textResolution';
import {
  TEXT_COLORS,
  bodySize,
  bodyStyle,
  titleSize,
  titleStyle,
} from './textStyles';

/** Klucze napisów okienka; domyślnie wyjście z walki. */
export interface ExitConfirmTexts {
  readonly title: string;
  readonly body: string;
  readonly stay: string;
  readonly leave: string;
}

const BATTLE_TEXTS: ExitConfirmTexts = {
  title: 'battle.exitTitle',
  body: 'battle.exitBody',
  stay: 'battle.exitStay',
  leave: 'battle.exitLeave',
};

export interface ExitConfirmOptions {
  texts?: ExitConfirmTexts;
  /** Czy można otworzyć okienko (tylko w turze gracza, bez animacji i „Talii”). */
  canOpen: () => boolean;
  /** Wartości do tytułu i treści, np. nazwa gry; czytane przy każdym otwarciu. */
  params?: () => Record<string, string | number>;
  /** Kolor przycisku „Wyjdź”, np. czerwony przy kasowaniu postępu (W-112). */
  leaveTone?: ButtonTone;
  /** Wołane tuż przed pokazaniem okienka, np. żeby schować podpowiedzi. */
  onBeforeOpen?: () => void;
  /** „Wyjdź” — scena kończy walkę i wraca na ekran startowy. */
  onLeave: () => void;
  /** Okienko zamknięte przyciskiem „Zostań” albo dotknięciem tła. */
  onClose: () => void;
}

/**
 * Okienko potwierdzenia wyjścia z walki albo kucia (W-84, W-101): „Zostań” albo „Wyjdź”.
 * Sam wygląd i układ; decyzję o wyjściu i stan gry prowadzi scena.
 */
export class ExitConfirm {
  private readonly scene: Phaser.Scene;
  private readonly canOpen: () => boolean;
  private readonly onBeforeOpen?: () => void;
  private readonly onLeave: () => void;
  private readonly onClose: () => void;
  private readonly texts: ExitConfirmTexts;
  private readonly params: () => Record<string, string | number>;

  private readonly modal: ModalPanel;
  private readonly title: Phaser.GameObjects.Text;
  private readonly body: Phaser.GameObjects.Text;
  private readonly stayButton: PixelButton;
  private readonly leaveButton: PixelButton;

  private openState = false;

  constructor(scene: Phaser.Scene, options: ExitConfirmOptions) {
    this.scene = scene;
    const texts = options.texts ?? BATTLE_TEXTS;
    this.texts = texts;
    this.params = options.params ?? (() => ({}));
    this.canOpen = options.canOpen;
    this.onBeforeOpen = options.onBeforeOpen;
    this.onLeave = options.onLeave;
    this.onClose = options.onClose;

    this.modal = new ModalPanel(scene, {
      backdropDepth: 1600,
      panelDepth: 1601,
      onBackdropDown: () => this.close(),
    });
    this.title = crispText(scene, 0, 0, text(texts.title), titleStyle(16, TEXT_COLORS.title, {
        align: 'center',
      }))
      .setOrigin(0.5, 0)
      .setPadding(2)
      .setDepth(1602)
      .setVisible(false);
    this.body = crispText(scene, 0, 0, text(texts.body), bodyStyle(24, TEXT_COLORS.body, {
        align: 'center',
      }))
      .setOrigin(0.5, 0)
      .setPadding(2)
      .setDepth(1602)
      .setVisible(false);
    this.stayButton = new PixelButton(scene, {
      label: text(texts.stay),
      onClick: () => this.close(),
    });
    this.stayButton.root.setDepth(1603);
    this.stayButton.setVisible(false);
    this.leaveButton = new PixelButton(scene, {
      label: text(texts.leave),
      onClick: () => this.onLeave(),
    });
    if (options.leaveTone !== undefined) this.leaveButton.setTone(options.leaveTone);
    this.leaveButton.root.setDepth(1603);
    this.leaveButton.setVisible(false);
  }

  isOpen(): boolean {
    return this.openState;
  }

  /** Otwiera okienko, jeśli scena na to pozwala (W-84). */
  open(): void {
    if (this.openState || !this.canOpen()) return;
    this.onBeforeOpen?.();
    this.openState = true;
    // Napisy na nowo: język gry mógł się zmienić, odkąd okienko powstało (W-93).
    const params = this.params();
    this.title.setText(text(this.texts.title, params));
    this.body.setText(text(this.texts.body, params));
    this.stayButton.setLabel(text(this.texts.stay));
    this.leaveButton.setLabel(text(this.texts.leave));
    this.modal.show();
    this.title.setVisible(true);
    this.body.setVisible(true);
    this.stayButton.setEnabled(true);
    this.stayButton.setVisible(true);
    this.leaveButton.setEnabled(true);
    this.leaveButton.setVisible(true);
    this.layout(
      Math.round(this.scene.scale.width / 2),
      this.scene.scale.width,
      this.scene.scale.height,
    );
  }

  /** „Zostań” albo dotknięcie poza okienkiem (W-84): okienko znika, gra idzie dalej. */
  close(): void {
    if (!this.openState) return;
    this.openState = false;
    this.hideDialog();
    this.onClose();
  }

  /** Okienko wyjścia: panel na środku i dwa duże przyciski (W-84). */
  layout(centerX: number, width: number, height: number): void {
    if (!this.openState) return;

    this.modal.setBackdropSize(width, height);

    const panelWidth = Math.min(width - 24, 560);
    const panelHeight = Math.min(Math.round(height * 0.52), 260);
    const panelLeft = centerX - panelWidth / 2;
    const panelTop = Math.round((height - panelHeight) / 2);
    const pad = Math.max(14, Math.round(panelWidth * 0.05));

    this.modal.drawPanel(panelLeft, panelTop, panelWidth, panelHeight);

    this.title
      .setFontSize(titleSize(16))
      .setWordWrapWidth(panelWidth - pad * 2)
      .setPosition(centerX, panelTop + pad);
    const titleBottom = Math.round(this.title.getBounds().bottom);

    this.body
      .setFontSize(bodySize(24))
      .setWordWrapWidth(panelWidth - pad * 2)
      .setPosition(centerX, titleBottom + 14);
    const bodyBottom = Math.round(this.body.getBounds().bottom);

    const buttonHeight = 72;
    const buttonsTop = Math.max(bodyBottom + 14, panelTop + panelHeight - pad - buttonHeight);
    const [stay, leave] = layoutChoiceButtons(
      panelLeft + pad,
      buttonsTop,
      panelWidth - pad * 2,
      buttonHeight,
      16,
    );
    this.stayButton.setRect(rectCenterX(stay), rectCenterY(stay), stay.width, stay.height, 24);
    this.leaveButton.setRect(
      rectCenterX(leave),
      rectCenterY(leave),
      leave.width,
      leave.height,
      24,
    );
  }

  private hideDialog(): void {
    this.modal.hide();
    this.title.setVisible(false);
    this.body.setVisible(false);
    this.stayButton.setVisible(false);
    this.leaveButton.setVisible(false);
  }
}
