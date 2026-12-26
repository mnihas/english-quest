import Phaser from 'phaser';
import { awardAchievements, type AchievementAward } from '../systems/achievements';
import { ALL_WORDS } from '../systems/gameData';
import type { SafeAreaInsets } from '../systems/layout';
import { createRng, type Rng } from '../systems/rng';
import { loadSave, writeSave, type SaveData } from '../systems/save';
import { isMuted, toggleMuted } from '../systems/sfx';
import { cancelSpeech, isSpeechSupported } from '../systems/speech';
import {
  NEW_ROUND_INPUT_DELAY_MS,
  OVERLAY_INPUT_DELAY_MS,
  inputReadyAt,
  isInputReady,
} from '../systems/timing';
import { countMasteredWords, localDateKey } from '../systems/wordStages';
import { AchievementBanner } from '../ui/achievementBanner';
import { ExitConfirm } from '../ui/exitConfirm';
import { readSafeAreaInsets } from '../ui/safeArea';
import { Sketch } from '../ui/sketch';
import { updateTextResolution } from '../ui/textResolution';
import type { TutorialPanel } from '../ui/tutorialPanel';
import type { UpgradePanel } from '../ui/upgradePanel';

/** Czym różnią się gry w tym, co wspólne. */
export interface MiniGameSettings {
  /** Nazwa sceny w Phaserze. */
  readonly key: string;
  readonly background: number;
  /** Początek kluczy napisów okienka wyjścia, np. `forge` → `forge.exit.title`. */
  readonly texts: string;
  /** Pole zapisu: czy gracz widział już samouczek. */
  readonly tutorialSeen: 'forgeTutorialSeen' | 'harbourTutorialSeen' | 'bazaarTutorialSeen';
}

export interface MiniGameOverlays {
  readonly tutorial: TutorialPanel;
  /** Okienko rozbudowy: warsztat, szopa albo sklep. */
  readonly shop: UpgradePanel;
  /** Gracz przerwał grę w okienku wyjścia. */
  readonly onLeave: () => void;
}

export interface MiniGameScreen {
  readonly width: number;
  readonly height: number;
  readonly insets: SafeAreaInsets;
}

/**
 * Wspólna część mini gier wioski (kuźnia, przystań, bazar; W-173): zapis,
 * okienka, blokada dotyku i rysowanie. Po zmianie stanu scena ustawia `dirty`,
 * a ekran rysuje się od nowa w najbliższej klatce.
 *
 * Nowa gra woła w `create()` kolejno: `openGame()`, `createView()`,
 * `createOverlays()` i na końcu `startDrawing()`.
 */
export abstract class MiniGameScene<Phase extends string> extends Phaser.Scene {
  protected save!: SaveData;
  protected rng!: Rng;
  protected phase!: Phase;

  protected view!: Phaser.GameObjects.Container;
  protected tutorial!: TutorialPanel;
  protected shop!: UpgradePanel;
  protected exitConfirm!: ExitConfirm;
  protected achievementBanner!: AchievementBanner;

  protected dirty = true;
  /** Chwila, od której ekran przyjmuje dotknięcia. */
  protected readyAt = 0;
  /** Numer kroku gry: spóźniona mowa z poprzedniego nic nie zmienia. */
  protected token = 0;

  protected constructor(private readonly settings: MiniGameSettings) {
    super(settings.key);
  }

  /** Czy trwa gra, którą można przerwać okienkiem wyjścia. */
  protected abstract isPlaying(): boolean;

  /** Rysuje bieżący ekran i ustawia miejsce komunikatu o osiągnięciu. */
  protected abstract drawScreen(screen: MiniGameScreen): void;

  // --- Początek sceny ---

  protected openGame(): void {
    this.cameras.main.setBackgroundColor(this.settings.background);
    this.save = loadSave();
    this.rng = createRng(Date.now() >>> 0);
  }

  protected createView(): void {
    this.view = this.add.container(0, 0).setDepth(10);
  }

  protected createOverlays({ tutorial, shop, onLeave }: MiniGameOverlays): void {
    this.tutorial = tutorial;
    this.shop = shop;
    this.achievementBanner = new AchievementBanner(this);
    const { texts } = this.settings;
    this.exitConfirm = new ExitConfirm(this, {
      texts: {
        title: `${texts}.exit.title`,
        body: `${texts}.exit.body`,
        stay: `${texts}.exit.stay`,
        leave: `${texts}.exit.leave`,
      },
      canOpen: () => this.isPlaying() && !this.isOverlayOpen(),
      onLeave: () => {
        this.exitConfirm.close();
        onLeave();
      },
      onClose: () => this.resume(),
    });
  }

  protected startDrawing(): void {
    this.redraw();
    this.scale.on(Phaser.Scale.Events.RESIZE, this.redraw, this);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.scale.off(Phaser.Scale.Events.RESIZE, this.redraw, this);
      cancelSpeech();
    });
  }

  // --- Stan ---

  protected isOverlayOpen(): boolean {
    return this.tutorial.isOpen() || this.shop.isOpen() || this.exitConfirm.isOpen();
  }

  protected canTap(): boolean {
    return !this.isOverlayOpen() && isInputReady(this.time.now, this.readyAt);
  }

  /** Dotknięcie działa tylko bez okienka i po krótkiej chwili od zmiany ekranu. */
  protected tapped<Args extends unknown[]>(action: (...args: Args) => void): (...args: Args) => void {
    return (...args) => {
      if (this.canTap()) action(...args);
    };
  }

  /** Słówka opanowane we wszystkich rozdziałach; od nich zależy najlepsze ulepszenie. */
  protected masteredWords(): number {
    return countMasteredWords(this.save.words, ALL_WORDS);
  }

  protected setSave(change: Partial<SaveData>): void {
    this.save = { ...this.save, ...change };
    writeSave(this.save);
    this.dirty = true;
  }

  /** Zapisuje grę razem z nowymi osiągnięciami; komunikat pokazuje scena. */
  protected saveWithAchievements(save: SaveData): AchievementAward {
    const award = awardAchievements(save, localDateKey(new Date()));
    this.setSave(award.save);
    return award;
  }

  /** Zmienia ekran i przez chwilę nie przyjmuje dotknięć. */
  protected setPhase(phase: Phase, delayMs = NEW_ROUND_INPUT_DELAY_MS): void {
    this.phase = phase;
    this.readyAt = inputReadyAt(this.time.now, delayMs);
    this.dirty = true;
  }

  /** Gra bez głosu: wyciszona albo na urządzeniu bez mowy. */
  protected isSilent(): boolean {
    return isMuted() || !isSpeechSupported();
  }

  // --- Okienka ---

  protected openTutorial(): void {
    if (this.isOverlayOpen()) return;
    this.tutorial.open();
    this.dirty = true;
  }

  protected closeTutorial(): void {
    this.tutorial.close();
    if (!this.save[this.settings.tutorialSeen] && this.countsTutorial()) {
      this.setSave({ [this.settings.tutorialSeen]: true });
    }
    this.resume();
  }

  /** Czy samouczek zamknięty na tym ekranie jest już obejrzany. */
  protected countsTutorial(): boolean {
    return true;
  }

  protected openShop(): void {
    this.shop.open();
    this.dirty = true;
  }

  protected closeShop(): void {
    this.shop.close();
    this.resume();
  }

  /** Po zamknięciu okienka: chwila bez dotyku i powrót do gry. */
  private resume(): void {
    this.readyAt = inputReadyAt(this.time.now, OVERLAY_INPUT_DELAY_MS);
    this.dirty = true;
    this.afterOverlay();
  }

  /** Np. powtórzenie prośby, którą okienko uciszyło. */
  protected afterOverlay(): void {}

  protected toggleMute(): void {
    if (this.isOverlayOpen()) return;
    const muted = toggleMuted();
    if (muted) cancelSpeech();
    this.afterMute(muted);
    this.dirty = true;
  }

  protected afterMute(_muted: boolean): void {}

  // --- Rysowanie ---

  protected redraw(): void {
    this.dirty = false;
    const { width, height } = this.scale;
    const insets = readSafeAreaInsets();
    updateTextResolution(this);
    this.drawScreen({ width, height, insets });
    this.tutorial.layout(width, height, insets);
    this.shop.layout(width, height, insets);
    this.exitConfirm.layout(Math.round(width / 2), width, height);
  }

  /** Czyści ekran i daje pomocnika do narysowania go od nowa. */
  protected clearView(): Sketch {
    this.view.removeAll(true);
    return new Sketch(this, this.view);
  }
}
