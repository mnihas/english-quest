import Phaser from 'phaser';
import { readSafeAreaInsets } from '../ui/safeArea';
import { crispText } from '../ui/textResolution';
import {
  TEXT_COLORS,
  bodySize,
  bodyStyle,
  titleStyle,
} from '../ui/textStyles';
import { nextLang } from '../systems/i18n';
import { text } from '../systems/texts';
import {
  areEnemyBubblesEnabled,
  getCardLang,
  getEnemyCryLang,
  getEnemyLineLang,
  getMusicLevel,
  getUiLang,
  isMusicEnabled,
  isSoundEnabled,
  setCardLang,
  setEnemyBubblesEnabled,
  setEnemyCryLang,
  setEnemyLineLang,
  setMusicEnabled,
  setSoundEnabled,
  setUiLang,
  stepMusicLevel,
} from '../systems/settings';
import { layoutSettingsWindow, splitStepper, type SettingsRowLayout } from '../systems/settingsLayout';
import type { Rect } from '../systems/layout';
import { resetProgress } from '../systems/save';
import { ExitConfirm } from './exitConfirm';
import { ModalPanel } from './modalPanel';
import { PixelButton } from './pixelButton';
import { PlayStatsPanel } from './playStatsPanel';

const TITLE_COLOR = '#ffd166';
const LABEL_COLOR = TEXT_COLORS.body;

/** Jedna pozycja okienka: napis po lewej i duży przełącznik po prawej. */
interface ToggleRow {
  readonly key: string;
  readonly label: Phaser.GameObjects.Text;
  readonly button: PixelButton;
  /** Jak odczytać bieżący stan (do koloru przełącznika). */
  readonly isOn: () => boolean;
  /** Napis na przełączniku — liczony na nowo, żeby zmiana języka działała od razu. */
  readonly buttonText: () => string;
  /** Przyciski „ciszej” i „głośniej” po bokach przełącznika (tylko muzyka, W-154). */
  readonly steps?: { readonly minus: PixelButton; readonly plus: PixelButton };
}

/**
 * Okienko „Ustawienia” (W-80, W-93) otwierane zębatką na ekranie startowym.
 *
 * Wygląd jak okienko odpowiedzi (UI.md 3.2): przyciemnione tło, panel
 * z żółtą ramką, siedem wierszy, a na dole „Zacznij od nowa” (W-112), „Statystyki gry” (W-193) i „Gotowe”.
 * Pierwszy wiersz to język całej gry (W-92, W-93); kolejne to dźwięk, muzyka, dymki i języki wrogów oraz kart.
 * Każda zmiana działa od razu i od razu zapisuje się w `localStorage`.
 */
export class SettingsOverlay {
  private readonly scene: Phaser.Scene;
  private readonly onChange?: () => void;
  private readonly modal: ModalPanel;
  private readonly title: Phaser.GameObjects.Text;
  private readonly rows: ToggleRow[];
  private readonly doneButton: PixelButton;
  /** „Zacznij od nowa” i jego okienko potwierdzenia (W-112). */
  private readonly resetButton: PixelButton;
  private readonly resetConfirm: ExitConfirm;
  /** „Statystyki gry” (W-193). */
  private readonly statsButton: PixelButton;
  private readonly statsPanel: PlayStatsPanel;
  private readonly onReset?: () => void;
  /** „Jak grać?”: wprowadzenie z Czekusiem jeszcze raz (W-199). */
  private readonly introButton: PixelButton;

  private open = false;

  /**
   * `onReset` dostaje scena: woła się po skasowaniu postępu, żeby gra zaczęła
   * od nowa z czystym zapisem (W-112). `onIntro` puszcza wprowadzenie jeszcze raz (W-199).
   */
  constructor(scene: Phaser.Scene, onChange?: () => void, onReset?: () => void, onIntro?: () => void) {
    this.scene = scene;
    this.onChange = onChange;
    this.onReset = onReset;

    // Tło przechwytuje każde dotknięcie, więc tapnięcie poza okienkiem
    // nie startuje gry (W-80).
    this.modal = new ModalPanel(scene);
    this.title = crispText(scene, 0, 0, text('settings.title'), titleStyle(24, TITLE_COLOR, {
        align: 'center',
      }))
      .setOrigin(0.5, 0)
      .setPadding(3)
      .setDepth(1502)
      .setVisible(false);

    this.rows = [];
    this.rows.push(
      this.makeRow(
        'settings.uiLang',
        () => getUiLang() === 'en',
        () => setUiLang(nextLang(getUiLang())),
        () => text(`lang.${getUiLang()}`),
      ),
      this.makeRow(
        'settings.sound',
        () => isSoundEnabled(),
        () => setSoundEnabled(!isSoundEnabled()),
        () => text(isSoundEnabled() ? 'settings.on' : 'settings.off'),
      ),
      this.makeRow(
        'settings.music',
        () => isMusicEnabled(),
        () => setMusicEnabled(!isMusicEnabled()),
        () => String(getMusicLevel()),
        stepMusicLevel,
      ),
      this.makeRow(
        'settings.bubbles',
        () => areEnemyBubblesEnabled(),
        () => setEnemyBubblesEnabled(!areEnemyBubblesEnabled()),
        () => text(areEnemyBubblesEnabled() ? 'settings.on' : 'settings.off'),
      ),
      this.makeRow(
        'settings.cryLang',
        () => getEnemyCryLang() === 'en',
        () => setEnemyCryLang(nextLang(getEnemyCryLang())),
        () => text(`lang.${getEnemyCryLang()}`),
      ),
      this.makeRow(
        'settings.lineLang',
        () => getEnemyLineLang() === 'en',
        () => setEnemyLineLang(nextLang(getEnemyLineLang())),
        () => text(`lang.${getEnemyLineLang()}`),
      ),
      this.makeRow(
        'settings.cardLang',
        () => getCardLang() === 'en',
        () => setCardLang(nextLang(getCardLang())),
        () => text(`lang.${getCardLang()}`),
      ),
    );

    this.doneButton = new PixelButton(scene, {
      label: text('settings.done'),
      onClick: () => this.hide(),
    });
    this.doneButton.root.setDepth(1503);
    this.doneButton.setVisible(false);

    this.resetButton = new PixelButton(scene, {
      label: text('settings.reset'),
      onClick: () => this.resetConfirm.open(),
    });
    this.resetButton.setTone('wrong');
    this.resetButton.root.setDepth(1503);
    this.resetButton.setVisible(false);
    this.resetConfirm = new ExitConfirm(scene, {
      texts: {
        title: 'settings.resetTitle',
        body: 'settings.resetBody',
        stay: 'settings.resetCancel',
        leave: 'settings.resetConfirm',
      },
      leaveTone: 'wrong',
      canOpen: () => this.open,
      onLeave: () => {
        resetProgress();
        this.resetConfirm.close();
        this.hide();
        this.onReset?.();
      },
      onClose: () => undefined,
    });

    this.introButton = new PixelButton(scene, {
      label: text('settings.intro'),
      onClick: () => {
        this.hide();
        onIntro?.();
      },
    });
    this.introButton.root.setDepth(1503);
    this.introButton.setVisible(false);

    this.statsPanel = new PlayStatsPanel(scene);
    this.statsButton = new PixelButton(scene, {
      label: text('play.title'),
      onClick: () => this.statsPanel.open(),
    });
    this.statsButton.root.setDepth(1503);
    this.statsButton.setVisible(false);

    this.refreshTexts();
    this.refreshLabels();
  }

  isOpen(): boolean {
    return this.open;
  }

  show(): void {
    this.open = true;
    this.modal.show();
    this.title.setVisible(true);
    for (const row of this.rows) {
      row.label.setVisible(true);
      this.setRowButtonsVisible(row, true);
    }
    this.doneButton.setVisible(true);
    this.resetButton.setVisible(true);
    this.statsButton.setVisible(true);
    this.introButton.setVisible(true);
    this.refreshTexts();
    this.refreshLabels();
    this.layout();
  }

  hide(): void {
    if (!this.open) return;
    this.open = false;
    this.modal.hide();
    this.title.setVisible(false);
    for (const row of this.rows) {
      row.label.setVisible(false);
      this.setRowButtonsVisible(row, false);
    }
    this.doneButton.setVisible(false);
    this.resetButton.setVisible(false);
    this.statsButton.setVisible(false);
    this.introButton.setVisible(false);
  }

  layout(): void {
    if (!this.open) return;

    const width = this.scene.scale.width;
    const height = this.scene.scale.height;
    const layout = layoutSettingsWindow(width, height, readSafeAreaInsets());

    this.modal.setBackdropSize(width, height);

    const panel = layout.panel;
    this.modal.drawPanel(panel.x, panel.y, panel.width, panel.height);

    this.title
      .setFontSize(24)
      .setPosition(Math.round(layout.title.x + layout.title.width / 2), layout.title.y);

    const rows = layout.rows;
    for (let index = 0; index < this.rows.length; index += 1) {
      const row = this.rows[index]!;
      const r = rows[index]!;
      this.layoutRow(row, r);
    }

    this.doneButton.setRect(
      Math.round(layout.done.x + layout.done.width / 2),
      Math.round(layout.done.y + layout.done.height / 2),
      layout.done.width,
      layout.done.height,
      24,
    );
    this.placeButton(this.resetButton, layout.reset);
    this.placeButton(this.statsButton, layout.stats);
    this.placeButton(this.introButton, layout.intro);
    this.statsPanel.layout();
    if (this.resetConfirm.isOpen()) {
      this.resetConfirm.layout(Math.round(width / 2), width, height);
    }
  }

  private layoutRow(row: ToggleRow, r: SettingsRowLayout): void {
    const fontSize = bodySize(24);
    row.label
      .setFontSize(fontSize)
      .setWordWrapWidth(r.label.width)
      .setPosition(r.label.x, Math.round(r.label.y + (r.label.height - fontSize * 1.2) / 2));
    if (row.steps === undefined) {
      this.placeButton(row.button, r.toggle);
      return;
    }
    const parts = splitStepper(r.toggle);
    this.placeButton(row.steps.minus, parts.minus);
    this.placeButton(row.button, parts.value);
    this.placeButton(row.steps.plus, parts.plus);
  }

  private placeButton(button: PixelButton, r: Rect): void {
    button.setRect(Math.round(r.x + r.width / 2), Math.round(r.y + r.height / 2), r.width, r.height, 24);
  }

  private setRowButtonsVisible(row: ToggleRow, visible: boolean): void {
    for (const button of [row.button, row.steps?.minus, row.steps?.plus]) button?.setVisible(visible);
  }

  /** Przycisk w wierszu: po dotknięciu zmienia ustawienie i odświeża okienko. */
  private makeRowButton(label: string, change: () => void): PixelButton {
    const button = new PixelButton(this.scene, {
      label,
      onClick: () => {
        change();
        this.refreshTexts();
        this.refreshLabels();
        this.onChange?.();
        if (this.open) this.layout();
      },
    });
    button.root.setDepth(1503);
    button.setVisible(false);
    return button;
  }

  private makeRow(
    key: string,
    isOn: () => boolean,
    toggle: () => void,
    buttonText: () => string,
    step?: (direction: 1 | -1) => void,
  ): ToggleRow {
    const label = crispText(this.scene, 0, 0, text(key), bodyStyle(24, LABEL_COLOR))
      .setOrigin(0, 0)
      .setPadding(2)
      .setDepth(1502)
      .setVisible(false);

    return {
      key,
      label,
      button: this.makeRowButton('', toggle),
      isOn,
      buttonText,
      ...(step === undefined
        ? {}
        : {
            steps: {
              minus: this.makeRowButton('-', () => step(-1)),
              plus: this.makeRowButton('+', () => step(1)),
            },
          }),
    };
  }

  /** Odświeża napisy okienka po zmianie języka gry. */
  private refreshTexts(): void {
    this.title.setText(text('settings.title'));
    for (const row of this.rows) {
      row.label.setText(text(row.key));
    }
    this.doneButton.setLabel(text('settings.done'));
    this.resetButton.setLabel(text('settings.reset'));
    this.statsButton.setLabel(text('play.title'));
  }

  private refreshLabels(): void {
    for (const row of this.rows) {
      row.button.setLabel(row.buttonText());
      row.button.setTone(row.isOn() ? 'correct' : 'normal');
    }
  }
}
