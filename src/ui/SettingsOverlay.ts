import Phaser from 'phaser';
import { readSafeAreaInsets } from '../ui/safeArea';
import { crispText } from '../ui/textResolution';
import {
  TEXT_COLORS,
  bodySize,
  bodyStyle,
  titleStyle,
} from '../ui/textStyles';
import { text } from '../systems/texts';
import {
  areEnemyBubblesEnabled,
  getCardLang,
  getEnemyCryLang,
  getEnemyLineLang,
  isSoundEnabled,
  setCardLang,
  setEnemyBubblesEnabled,
  setEnemyCryLang,
  setEnemyLineLang,
  setSoundEnabled,
} from '../systems/settings';
import type { CardLang } from '../systems/settings';
import { layoutSettingsWindow, type SettingsRowLayout } from '../systems/settingsLayout';
import { PixelButton } from './pixelButton';

const PANEL_FILL = 0x1b1730;
const STROKE = 0xffd166;
const TITLE_COLOR = '#ffd166';
const LABEL_COLOR = TEXT_COLORS.body;

/** Jedna pozycja okienka: napis po lewej i duży przełącznik po prawej. */
interface ToggleRow {
  readonly label: Phaser.GameObjects.Text;
  readonly button: PixelButton;
  /** Jak odczytać bieżący stan i co zrobić po dotknięciu. */
  readonly isOn: () => boolean;
  readonly toggle: () => void;
  /** Napis na przełączniku, gdy jest włączony / wyłączony. */
  readonly onText: () => string;
  readonly offText: () => string;
}

/**
 * Okienko „Ustawienia” (W-80) otwierane zębatką na ekranie startowym.
 *
 * Wygląd jak okienko odpowiedzi (UI.md 3.2): przyciemnione tło, panel
 * z żółtą ramką, pięć wierszy i „Gotowe” na dole. Każda zmiana działa
 * od razu i od razu zapisuje się w `localStorage` przez `settings.ts`.
 */
export class SettingsOverlay {
  private readonly scene: Phaser.Scene;
  private readonly backdrop: Phaser.GameObjects.Rectangle;
  private readonly panel: Phaser.GameObjects.Graphics;
  private readonly title: Phaser.GameObjects.Text;
  private readonly rows: ToggleRow[];
  private readonly doneButton: PixelButton;

  private open = false;

  constructor(scene: Phaser.Scene) {
    this.scene = scene;

    this.backdrop = scene.add
      .rectangle(0, 0, 100, 100, 0x0a0913, 0.72)
      .setOrigin(0, 0)
      .setDepth(1500)
      .setVisible(false);
    // Tło przechwytuje każde dotknięcie, więc tapnięcie poza okienkiem
    // nie startuje gry (W-80).
    this.backdrop.setInteractive(
      new Phaser.Geom.Rectangle(0, 0, 100, 100),
      Phaser.Geom.Rectangle.Contains,
    );
    if (this.backdrop.input !== null) this.backdrop.input.enabled = false;

    this.panel = scene.add.graphics().setDepth(1501).setVisible(false);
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
        'settings.sound',
        () => isSoundEnabled(),
        () => setSoundEnabled(!isSoundEnabled()),
        () => text('settings.on'),
        () => text('settings.off'),
      ),
      this.makeRow(
        'settings.bubbles',
        () => areEnemyBubblesEnabled(),
        () => setEnemyBubblesEnabled(!areEnemyBubblesEnabled()),
        () => text('settings.on'),
        () => text('settings.off'),
      ),
      this.makeRow(
        'settings.cryLang',
        () => getEnemyCryLang() === 'en',
        () => setEnemyCryLang(nextLang(getEnemyCryLang())),
        () => text('settings.english'),
        () => text('settings.polish'),
      ),
      this.makeRow(
        'settings.lineLang',
        () => getEnemyLineLang() === 'en',
        () => setEnemyLineLang(nextLang(getEnemyLineLang())),
        () => text('settings.english'),
        () => text('settings.polish'),
      ),
      this.makeRow(
        'settings.cardLang',
        () => getCardLang() === 'en',
        () => setCardLang(nextLang(getCardLang())),
        () => text('settings.english'),
        () => text('settings.polish'),
      ),
    );

    this.doneButton = new PixelButton(scene, {
      label: text('settings.done'),
      onClick: () => this.hide(),
    });
    this.doneButton.root.setDepth(1503);
    this.doneButton.setVisible(false);

    this.refreshLabels();
  }

  isOpen(): boolean {
    return this.open;
  }

  show(): void {
    this.open = true;
    this.backdrop.setVisible(true);
    if (this.backdrop.input !== null) this.backdrop.input.enabled = true;
    this.panel.setVisible(true);
    this.title.setVisible(true);
    for (const row of this.rows) {
      row.label.setVisible(true);
      row.button.setVisible(true);
    }
    this.doneButton.setVisible(true);
    this.refreshLabels();
    this.layout();
  }

  hide(): void {
    if (!this.open) return;
    this.open = false;
    this.backdrop.setVisible(false);
    if (this.backdrop.input !== null) this.backdrop.input.enabled = false;
    this.panel.setVisible(false).clear();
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

    this.backdrop.setSize(width, height);
    if (this.backdrop.input !== null) {
      const hitArea = this.backdrop.input.hitArea as Phaser.Geom.Rectangle;
      hitArea.width = width;
      hitArea.height = height;
    }

    const panel = layout.panel;
    this.panel.clear();
    this.panel.fillStyle(PANEL_FILL, 0.98);
    this.panel.fillRoundedRect(panel.x, panel.y, panel.width, panel.height, 12);
    this.panel.lineStyle(3, STROKE, 0.95);
    this.panel.strokeRoundedRect(panel.x, panel.y, panel.width, panel.height, 12);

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
    onText: () => string,
    offText: () => string,
  ): ToggleRow {
    const label = crispText(this.scene, 0, 0, text(key), bodyStyle(24, LABEL_COLOR))
      .setOrigin(0, 0)
      .setPadding(2)
      .setDepth(1502)
      .setVisible(false);

    const row: ToggleRow = {
      label,
      button: new PixelButton(this.scene, {
        label: '',
        onClick: () => {
          row.toggle();
          this.refreshLabels();
        },
      }),
      isOn,
      toggle,
      onText,
      offText,
    };
    row.button.root.setDepth(1503);
    row.button.setVisible(false);
    return row;
  }

  private refreshLabels(): void {
    for (const row of this.rows) {
      row.button.setLabel(row.isOn() ? row.onText() : row.offText());
      row.button.setTone(row.isOn() ? 'correct' : 'normal');
    }
  }
}

function nextLang(lang: CardLang): CardLang {
  return lang === 'pl' ? 'en' : 'pl';
}
