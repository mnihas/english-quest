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
} from '../systems/settings';
import { layoutSettingsWindow, type SettingsRowLayout } from '../systems/settingsLayout';
import { ModalPanel } from './modalPanel';
import { PixelButton } from './pixelButton';

const TITLE_COLOR = '#ffd166';
const LABEL_COLOR = TEXT_COLORS.body;

/** Jedna pozycja okienka: napis po lewej i duży przełącznik po prawej. */
interface ToggleRow {
  readonly key: string;
  readonly label: Phaser.GameObjects.Text;
  readonly button: PixelButton;
  /** Jak odczytać bieżący stan (do koloru przełącznika). */
  readonly isOn: () => boolean;
  readonly toggle: () => void;
  /** Napis na przełączniku — liczony na nowo, żeby zmiana języka działała od razu. */
  readonly buttonText: () => string;
}

/**
 * Okienko „Ustawienia” (W-80, W-93) otwierane zębatką na ekranie startowym.
 *
 * Wygląd jak okienko odpowiedzi (UI.md 3.2): przyciemnione tło, panel
 * z żółtą ramką, siedem wierszy i „Gotowe” na dole. Pierwszy wiersz to język
 * całej gry (W-92, W-93); kolejne to dźwięk, muzyka, dymki i języki wrogów oraz kart.
 * Każda zmiana działa od razu i od razu zapisuje się w `localStorage`.
 */
export class SettingsOverlay {
  private readonly scene: Phaser.Scene;
  private readonly onChange?: () => void;
  private readonly modal: ModalPanel;
  private readonly title: Phaser.GameObjects.Text;
  private readonly rows: ToggleRow[];
  private readonly doneButton: PixelButton;

  private open = false;

  constructor(scene: Phaser.Scene, onChange?: () => void) {
    this.scene = scene;
    this.onChange = onChange;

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
        () => text(isMusicEnabled() ? 'settings.on' : 'settings.off'),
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
      row.button.setVisible(true);
    }
    this.doneButton.setVisible(true);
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
      row.button.setVisible(false);
    }
    this.doneButton.setVisible(false);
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
  }

  private layoutRow(row: ToggleRow, r: SettingsRowLayout): void {
    const fontSize = bodySize(24);
    row.label
      .setFontSize(fontSize)
      .setWordWrapWidth(r.label.width)
      .setPosition(r.label.x, Math.round(r.label.y + (r.label.height - fontSize * 1.2) / 2));
    row.button.setRect(
      Math.round(r.toggle.x + r.toggle.width / 2),
      Math.round(r.toggle.y + r.toggle.height / 2),
      r.toggle.width,
      r.toggle.height,
      24,
    );
  }

  private makeRow(
    key: string,
    isOn: () => boolean,
    toggle: () => void,
    buttonText: () => string,
  ): ToggleRow {
    const label = crispText(this.scene, 0, 0, text(key), bodyStyle(24, LABEL_COLOR))
      .setOrigin(0, 0)
      .setPadding(2)
      .setDepth(1502)
      .setVisible(false);

    const row: ToggleRow = {
      key,
      label,
      button: new PixelButton(this.scene, {
        label: '',
        onClick: () => {
          row.toggle();
          this.refreshTexts();
          this.refreshLabels();
          this.onChange?.();
          if (this.open) this.layout();
        },
      }),
      isOn,
      toggle,
      buttonText,
    };
    row.button.root.setDepth(1503);
    row.button.setVisible(false);
    return row;
  }

  /** Odświeża napisy okienka po zmianie języka gry. */
  private refreshTexts(): void {
    this.title.setText(text('settings.title'));
    for (const row of this.rows) {
      row.label.setText(text(row.key));
    }
    this.doneButton.setLabel(text('settings.done'));
  }

  private refreshLabels(): void {
    for (const row of this.rows) {
      row.button.setLabel(row.buttonText());
      row.button.setTone(row.isOn() ? 'correct' : 'normal');
    }
  }
}
