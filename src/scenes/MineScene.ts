import Phaser from 'phaser';
import {
  ALL_WORDS,
  chapterWords,
  MINE_DATA,
  sentencesUpToChapter,
  wordsUpToChapter,
} from '../systems/gameData';
import { withGap } from '../systems/gap';
import { eatMeal } from '../systems/harbourSave';
import {
  answerMineRock,
  availableMineStarts,
  elevatorMineRun,
  isGoldenLevel,
  limitMineStarts,
  mineForChapter,
  oreForLevel,
  settleMineRun,
  startMineRun,
  withMineChapter,
} from '../systems/mine';
import type {
  MineAnswerResult,
  MineConfig,
  MineContext,
  MineRound,
  MineRun,
  MineSaveState,
  MineSettlement,
} from '../systems/mine';
import {
  layoutMine,
  layoutMineStart,
  layoutMineSummary,
  crackMarks,
  fallingStoneX,
  truncateWordList,
  type MineLayout,
  type MineSummaryLayout,
} from '../systems/mineLayout';
import { mineSummaryLines } from '../systems/mineSummary';
import {
  AFTER_SPEECH_PAUSE_MS,
  COLLAPSE_FALL_MS,
  HIT_FOLLOWUP_MS,
  HIT_SPEECH_DELAY_MS,
  NEW_ROUND_INPUT_DELAY_MS,
  OVERLAY_INPUT_DELAY_MS,
  inputReadyAt,
  isInputReady,
} from '../systems/mineTiming';
import { awardAchievements } from '../systems/achievements';
import { AchievementBanner, BANNER_HEIGHT } from '../ui/achievementBanner';
import { DEFAULT_CHAPTER } from '../systems/chapters';
import { createRng } from '../systems/rng';
import type { Rng } from '../systems/rng';
import { loadSave, writeSave } from '../systems/save';
import type { SaveData } from '../systems/save';
import {
  DEMONSTRATIVES_LESSON,
  finishLesson,
  lessonForGrammar,
  lessonStars,
  recordGrammarAnswer,
  type Stars,
} from '../systems/school';
import { getChapter } from '../systems/settings';
import { isMuted, toggleMuted } from '../systems/sfx';
import { addRightAnswer } from '../systems/stats';
import { cancelSpeech, isSpeechSupported } from '../systems/speech';
import { text } from '../systems/texts';
import type { Sentence, Word } from '../systems/types';
import { localDateKey, recordWordAnswer, WORD_STAGES, countWordStages, countMasteredWords } from '../systems/wordStages';
import type { WordProgressMap } from '../systems/wordStages';
import {
  buyUpgrade,
  canBuyAnyUpgrade,
  mineWithUpgrades,
  upgradeBadges,
  type UpgradeId,
} from '../systems/workshop';
import { HERO_TEXTURE } from '../systems/assets';
import { mineBiome } from '../systems/mineArt';
import { spawnFloatingText } from '../ui/floatingText';
import { ART_SCALE } from '../systems/pixelBuffer';
import { paintMutedIcon, paintSpeakerIcon } from '../ui/icons';
import { MineBackdrop, rockTexture } from '../ui/mineBackdrop';
import { GrammarLesson } from '../ui/grammarLesson';
import { MineTutorial } from '../ui/mineTutorial';
import { MineWorkshop } from '../ui/mineWorkshop';
import { MineUpgradeBadges } from '../ui/mineUpgradeBadges';
import { ModalPanel } from '../ui/modalPanel';
import { PixelButton } from '../ui/pixelButton';
import { RealmBar } from '../ui/realmBar';
import { readSafeAreaInsets } from '../ui/safeArea';
import { placeTopLeftHitArea } from '../ui/hitArea';
import { playSfx } from '../ui/sfxPlayer';
import { speakThen } from '../ui/speakThen';
import { crispText, updateTextResolution } from '../ui/textResolution';
import {
  TEXT_COLORS,
  bodySize,
  bodyStyle,
  fitBodySize,
  fitListSize,
  titleSize,
  titleStyle,
} from '../ui/textStyles';
import { VisitorPeek } from '../ui/visitorPeek';
import { waitForWordPairReveal } from '../ui/wordPairReveal';

const BACKGROUND = 0x14121f;
const ROCK_ACTIVE_BORDER = 0xffd166;
const ROCK_SOLVED_BORDER = 0x8ef0b0;
const STONE_COLORS = [0x7b8496, 0x5c6475, 0x969fb0, 0x4a5263];
const HERO_SCALE = 7;
const LAMP_WARN_MS = 3000;

/** Jedna skała na ekranie kopalni: bryła z kruszcem i ciemna tabliczka z napisem (W-105). */
class RockView {
  readonly root: Phaser.GameObjects.Container;

  private readonly stone: Phaser.GameObjects.Image;
  private readonly panel: Phaser.GameObjects.Graphics;
  private readonly label: Phaser.GameObjects.Text;
  private width = 150;
  private height = 110;
  private enabled = true;
  private available = true;
  private pressed = false;
  private level = 1;
  private golden = false;
  private solved = false;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly variant: number,
    private readonly onClick: () => void,
  ) {
    this.stone = scene.add.image(0, 0, '__DEFAULT').setOrigin(0, 0).setScale(ART_SCALE);
    this.panel = scene.add.graphics();
    this.label = crispText(scene, 0, 0, '', bodyStyle(26, TEXT_COLORS.body, {
        align: 'center',
      }))
      .setOrigin(0.5, 0.5)
      .setPadding(2);
    this.root = scene.add.container(0, 0, [this.stone, this.panel, this.label]);
    placeTopLeftHitArea(this.root, this.width, this.height);
    this.root.on(Phaser.Input.Events.POINTER_DOWN, () => {
      if (!this.enabled || !this.available) return;
      this.pressed = true;
      this.draw();
    });
    this.root.on(Phaser.Input.Events.POINTER_UP, () => {
      if (!this.pressed) return;
      this.pressed = false;
      this.draw();
      if (!this.enabled || !this.available) return;
      this.onClick();
    });
    this.root.on(Phaser.Input.Events.POINTER_OUT, () => {
      if (!this.pressed) return;
      this.pressed = false;
      this.draw();
    });
  }

  setDepth(depth: number): void {
    this.root.setDepth(depth);
  }

  setRect(x: number, y: number, width: number, height: number): void {
    this.width = Math.max(1, Math.round(width));
    this.height = Math.max(1, Math.round(height));
    this.root.setPosition(Math.round(x), Math.round(y));
    this.refreshStone();
    placeTopLeftHitArea(this.root, this.width, this.height);
    const labelWidth = Math.max(60, this.width - 28);
    this.label
      .setFontSize(fitBodySize(this.label.text, labelWidth, 26))
      .setWordWrapWidth(labelWidth)
      .setPosition(this.width / 2, this.height / 2);
    this.draw();
  }

  /** Wygląd zależy od poziomu, a nie od tego, czy odpowiedź jest dobra. */
  setLook(level: number, golden: boolean): void {
    this.level = level;
    this.golden = golden;
    this.refreshStone();
  }

  /** Dobra odpowiedź: bryła znika, a słowo zostaje w zielonej ramce na czas wymowy (W-120). */
  markSolved(): void {
    this.solved = true;
    this.scene.tweens.killTweensOf(this.stone);
    this.stone.setAlpha(0);
    this.root.setAlpha(1);
    this.draw();
  }

  /** Pozostałe skały przygasają, żeby było widać dobrą odpowiedź. */
  dim(): void {
    this.root.setAlpha(0.4);
  }

  /** Nowa skała wyłania się z ciemności (przezroczystość, bez zmiany miejsca). */
  appear(delay: number): void {
    this.solved = false;
    this.draw();
    this.scene.tweens.killTweensOf(this.stone);
    this.stone.setAlpha(0);
    this.scene.tweens.add({ targets: this.stone, alpha: 1, duration: 180, delay });
  }

  private refreshStone(): void {
    this.stone.setTexture(
      rockTexture(this.scene, this.width, this.height, this.level, this.golden, this.variant),
    );
  }

  setLabel(label: string, available: boolean): void {
    this.available = available;
    const labelWidth = Math.max(60, this.width - 28);
    this.label
      .setText(label)
      .setFontSize(fitBodySize(label, labelWidth, 26))
      .setWordWrapWidth(labelWidth)
      .setPosition(this.width / 2, this.height / 2)
      .setAlpha(available ? 1 : 0.35);
    this.draw();
  }

  setEnabled(enabled: boolean): void {
    this.enabled = enabled;
    this.pressed = false;
    this.root.setAlpha(enabled ? 1 : 0.9);
    this.draw();
  }

  setVisible(visible: boolean): void {
    this.root.setVisible(visible);
    if (this.root.input !== null) this.root.input.enabled = visible;
  }

  private draw(): void {
    const w = this.width;
    const h = this.height;
    const plateWidth = Math.min(w - 20, Math.max(84, Math.round(this.label.width) + 28));
    const plateHeight = Math.min(h - 20, Math.max(46, Math.round(this.label.height) + 14));
    const x = Math.round((w - plateWidth) / 2);
    const y = Math.round((h - plateHeight) / 2);
    this.panel.clear();
    if (this.label.text === '') return;
    this.panel.fillStyle(0x14121f, 0.9);
    this.panel.fillRoundedRect(x, y, plateWidth, plateHeight, 8);
    const border = this.pressed ? ROCK_ACTIVE_BORDER : 0x1a1220;
    this.panel.lineStyle(3, this.solved ? ROCK_SOLVED_BORDER : border, 1);
    this.panel.strokeRoundedRect(x, y, plateWidth, plateHeight, 8);
  }
}

/**
 * Mini gra Kopalnia (W-94, W-95, W-96): gracz rozbija skałę z dobrym
 * angielskim słowem, schodzi coraz głębiej i windą wraca z rudą.
 * Cała logika siedzi w `systems/mine.ts`, a wspólne klocki (dane, dźwięki,
 * okienka, czekanie po pudle) w modułach z zadania 2.34.
 */
export class MineScene extends Phaser.Scene {
  private rng!: Rng;
  private save!: SaveData;
  private progress: WordProgressMap = {};
  /** Rozdział wybrany na ekranie głównym; nie zmienia się w trakcie gry (W-116). */
  private chapter = DEFAULT_CHAPTER;
  /** Słówka i zdania rozdziału oraz wcześniejszych (W-117). */
  private words: readonly Word[] = [];
  private sentences: readonly Sentence[] = [];
  private run: MineRun | null = null;
  /** `speaking`: dobra odpowiedź jest czytana, następne słowo czeka (W-120). */
  private phase: 'playing' | 'speaking' | 'reveal' | 'collapse' | 'summary' = 'playing';
  private answering = false;
  private settled = false;
  private revealToken = 0;
  private inputReadyAt = 0;
  private startReadyAt = 0;
  private summaryReadyAt = 0;
  private collapseStones: Phaser.GameObjects.Rectangle[] = [];
  private advancedWordIds: string[] = [];
  private missedWordIds: string[] = [];
  private settlement: MineSettlement | null = null;
  private collapsed = false;
  private currentLayout: MineLayout | null = null;

  private lampRemainingMs: number | null = null;
  private lampTotalMs: number | null = null;

  private titleText!: Phaser.GameObjects.Text;
  private recordText!: Phaser.GameObjects.Text;
  private muteButton!: PixelButton;
  private helpButton!: PixelButton;
  private levelText!: Phaser.GameObjects.Text;
  private oreText!: Phaser.GameObjects.Text;
  private cracksText!: Phaser.GameObjects.Text;
  private hero!: Phaser.GameObjects.Image;
  private backdrop!: MineBackdrop;
  private peek!: VisitorPeek;
  private upgradeRow!: MineUpgradeBadges;
  private cracksGraphics!: Phaser.GameObjects.Graphics;
  private lampGraphics!: Phaser.GameObjects.Graphics;
  private promptText!: Phaser.GameObjects.Text;
  private proximityText!: Phaser.GameObjects.Text;
  private rockViews: RockView[] = [];
  private nextRockText!: Phaser.GameObjects.Text;
  private elevatorButton!: PixelButton;
  private feedbackText!: Phaser.GameObjects.Text;

  private revealModal!: ModalPanel;
  private revealTitle!: Phaser.GameObjects.Text;
  private revealText!: Phaser.GameObjects.Text;
  private revealSubText!: Phaser.GameObjects.Text;

  private summaryModal!: ModalPanel;
  private summaryTitle!: Phaser.GameObjects.Text;
  private summaryBody!: Phaser.GameObjects.Text;
  private summaryRealm!: RealmBar;
  private advancedHeading!: Phaser.GameObjects.Text;
  private advancedList!: Phaser.GameObjects.Text;
  private reviewHeading!: Phaser.GameObjects.Text;
  private reviewList!: Phaser.GameObjects.Text;
  private againButton!: PixelButton;
  private summaryWorkshopButton!: PixelButton;
  private backButton!: PixelButton;
  private summaryOpen = false;

  private startModal!: ModalPanel;
  private startTitle!: Phaser.GameObjects.Text;
  private startHint!: Phaser.GameObjects.Text;
  private startStops: number[] = [];
  private startButtons: PixelButton[] = [];
  private startCancelButton!: PixelButton;
  private startHelpButton!: PixelButton;
  private startWorkshopButton!: PixelButton;
  private startOpen = false;
  private starting = false;

  private tutorial!: MineTutorial;
  /** Otwarty samouczek albo lekcja gramatyki: gra stoi, lampa nie gaśnie. */
  private tutorialOpen = false;
  private lesson!: GrammarLesson;
  private lessonOpen = false;
  /** Czy ta wyprawa ma premię z kanapki (W-141). */
  private sandwichEaten = false;
  private tutorialOrigin: 'start' | 'run' = 'run';

  private workshop!: MineWorkshop;
  private workshopOpen = false;
  private achievementBanner!: AchievementBanner;
  private workshopOrigin: 'start' | 'summary' = 'start';

  constructor() {
    super('Mine');
  }

  create(): void {
    this.cameras.main.setBackgroundColor(BACKGROUND);
    updateTextResolution(this);
    this.phase = 'playing';
    this.answering = false;
    this.settled = false;
    this.revealToken = 0;
    this.inputReadyAt = 0;
    this.startReadyAt = 0;
    this.summaryReadyAt = 0;
    this.collapseStones = [];
    this.run = null;
    this.settlement = null;
    this.collapsed = false;
    this.currentLayout = null;
    this.lampRemainingMs = null;
    this.lampTotalMs = null;
    this.advancedWordIds = [];
    this.missedWordIds = [];
    this.startOpen = false;
    this.starting = false;
    this.tutorialOpen = false;
    this.lessonOpen = false;
    this.sandwichEaten = false;
    this.tutorialOrigin = 'run';
    this.workshopOpen = false;
    this.workshopOrigin = 'start';

    this.rng = createRng(readSeed());
    this.save = loadSave();
    this.progress = this.save.words;
    this.chapter = getChapter();
    this.words = wordsUpToChapter(this.chapter);
    this.sentences = sentencesUpToChapter(this.chapter);

    if (this.textures.exists(HERO_TEXTURE)) {
      this.textures.get(HERO_TEXTURE).setFilter(Phaser.Textures.FilterMode.NEAREST);
    }
    this.backdrop = new MineBackdrop(this);
    this.peek = new VisitorPeek(this, {
      place: 'mine',
      getSave: () => this.save,
      setSave: (save) => {
        this.save = save;
        writeSave(save);
      },
    });

    this.titleText = crispText(this, 0, 0, text('mine.title'), titleStyle(24, TEXT_COLORS.title, {
        align: 'left',
      }))
      .setOrigin(0, 0.5)
      .setPadding(3)
      .setDepth(10);
    this.recordText = crispText(this, 0, 0, '', bodyStyle(22, TEXT_COLORS.title, { align: 'center' }))
      .setOrigin(0.5, 0.5)
      .setPadding(2)
      .setDepth(10);

    this.levelText = crispText(this, 0, 0, '', bodyStyle(22, TEXT_COLORS.body))
      .setOrigin(0, 0.5)
      .setPadding(2)
      .setDepth(10);
    this.oreText = crispText(this, 0, 0, '', bodyStyle(22, TEXT_COLORS.title))
      .setOrigin(0, 0.5)
      .setPadding(2)
      .setDepth(10);
    this.cracksText = crispText(this, 0, 0, '', bodyStyle(22, TEXT_COLORS.bad))
      .setOrigin(0, 0.5)
      .setPadding(2)
      .setDepth(10);

    this.hero = this.add.image(0, 0, HERO_TEXTURE).setDepth(5);
    this.upgradeRow = new MineUpgradeBadges(this);
    this.cracksGraphics = this.add.graphics().setDepth(7);
    this.lampGraphics = this.add.graphics().setDepth(8);

    this.promptText = crispText(this, 0, 0, '', bodyStyle(34, TEXT_COLORS.question, {
        align: 'center',
      }))
      .setOrigin(0.5, 0)
      .setPadding(4)
      .setDepth(10);
    this.proximityText = crispText(this, 0, 0, '', bodyStyle(24, TEXT_COLORS.version, {
        align: 'center',
      }))
      .setOrigin(0.5, 0)
      .setPadding(2)
      .setDepth(10);

    this.rockViews = [0, 1, 2, 3].map(
      (index) => new RockView(this, index, () => this.onRock(index)),
    );
    for (const rock of this.rockViews) {
      rock.setDepth(10);
      rock.setVisible(false);
    }

    this.nextRockText = crispText(this, 0, 0, '', bodyStyle(24, TEXT_COLORS.good, {
        align: 'center',
      }))
      .setOrigin(0.5, 0.5)
      .setPadding(2)
      .setDepth(10);

    this.elevatorButton = new PixelButton(this, {
      label: text('mine.elevator'),
      onClick: () => this.onElevator(),
    });
    this.elevatorButton.root.setDepth(20);

    this.feedbackText = crispText(this, 0, 0, '', bodyStyle(34, TEXT_COLORS.good, {
        align: 'center',
      }))
      .setOrigin(0.5, 0.5)
      .setStroke('#14121f', 8)
      .setPadding(6)
      .setDepth(1200)
      .setVisible(false);

    this.muteButton = new PixelButton(this, {
      icon: isMuted() ? paintMutedIcon : paintSpeakerIcon,
      onClick: () => this.toggleMute(),
    });
    this.muteButton.root.setDepth(20);
    this.sound.mute = isMuted();

    this.helpButton = new PixelButton(this, {
      label: '?',
      onClick: () => this.openTutorial('run'),
    });
    this.helpButton.root.setDepth(20);

    this.revealModal = new ModalPanel(this);
    this.revealTitle = crispText(this, 0, 0, '', titleStyle(16, TEXT_COLORS.title, {
        align: 'center',
      }))
      .setOrigin(0.5, 0)
      .setPadding(2)
      .setDepth(1502)
      .setVisible(false);
    this.revealText = crispText(this, 0, 0, '', bodyStyle(34, TEXT_COLORS.question, {
        align: 'center',
      }))
      .setOrigin(0.5, 0)
      .setPadding(4)
      .setDepth(1502)
      .setVisible(false);
    this.revealSubText = crispText(this, 0, 0, '', bodyStyle(24, TEXT_COLORS.version, {
        align: 'center',
      }))
      .setOrigin(0.5, 0)
      .setPadding(2)
      .setDepth(1502)
      .setVisible(false);

    this.summaryModal = new ModalPanel(this);
    this.summaryTitle = crispText(this, 0, 0, '', titleStyle(24, TEXT_COLORS.title, {
        align: 'center',
      }))
      .setOrigin(0.5, 0)
      .setPadding(3)
      .setDepth(1502)
      .setVisible(false);
    this.summaryBody = crispText(this, 0, 0, '', bodyStyle(20, TEXT_COLORS.body, {
        align: 'center',
        lineSpacing: 1,
      }))
      .setOrigin(0.5, 0)
      .setPadding(2)
      .setDepth(1502)
      .setVisible(false);

    this.summaryRealm = new RealmBar(this, 1502);
    this.summaryRealm.setVisible(false);

    this.advancedHeading = this.makeSummaryHeading();
    this.reviewHeading = this.makeSummaryHeading();
    this.advancedList = this.makeSummaryList();
    this.reviewList = this.makeSummaryList();

    this.againButton = new PixelButton(this, {
      label: text('mine.summary.again'),
      onClick: () => this.playAgain(),
    });
    this.againButton.root.setDepth(1503);
    this.againButton.setVisible(false);

    this.backButton = new PixelButton(this, {
      label: text('mine.summary.back'),
      onClick: () => this.backToMenu(),
    });
    this.backButton.root.setDepth(1503);
    this.backButton.setVisible(false);

    this.achievementBanner = new AchievementBanner(this);
    this.summaryWorkshopButton = new PixelButton(this, {
      label: text('mine.workshop.title'),
      onClick: () => this.openWorkshop('summary'),
    });
    this.summaryWorkshopButton.root.setDepth(1503);
    this.summaryWorkshopButton.setVisible(false);

    // Okienko wyboru przystanku windy (W-95).
    this.startModal = new ModalPanel(this);
    this.startTitle = crispText(this, 0, 0, text('mine.start.title'), titleStyle(24, TEXT_COLORS.title, {
        align: 'center',
      }))
      .setOrigin(0.5, 0)
      .setPadding(3)
      .setDepth(1502)
      .setVisible(false);
    this.startHint = crispText(this, 0, 0, text('mine.start.hint'), bodyStyle(24, TEXT_COLORS.body, {
        align: 'center',
      }))
      .setOrigin(0.5, 0)
      .setPadding(2)
      .setDepth(1502)
      .setVisible(false);

    this.startStops = limitMineStarts(availableMineStarts(this.mine, MINE_DATA));
    this.startButtons = this.startStops.map((stop) => {
      const button = new PixelButton(this, {
        label: text('mine.start.level', { n: stop }),
        onClick: () => this.chooseStartStop(stop),
      });
      button.root.setDepth(1503);
      button.setVisible(false);
      return button;
    });
    this.startCancelButton = new PixelButton(this, {
      label: text('mine.start.cancel'),
      onClick: () => this.cancelStart(),
    });
    this.startCancelButton.root.setDepth(1503);
    this.startCancelButton.setVisible(false);
    this.startHelpButton = new PixelButton(this, {
      label: text('mine.tutorial.button'),
      onClick: () => this.openTutorial('start'),
    });
    this.startHelpButton.root.setDepth(1503);
    this.startHelpButton.setVisible(false);
    this.startWorkshopButton = new PixelButton(this, {
      label: text('mine.workshop.title'),
      onClick: () => this.openWorkshop('start'),
    });
    this.startWorkshopButton.root.setDepth(1503);
    this.startWorkshopButton.setVisible(false);
    this.tutorial = new MineTutorial(
      this,
      () => this.closeTutorial(),
      () => this.mineConfig(),
    );
    this.lesson = new GrammarLesson(this, {
      onFinish: (id, clean) => this.finishLesson(id, clean),
      onClose: () => this.closeTutorial(),
    });
    this.workshop = new MineWorkshop(this, {
      getConfig: () => MINE_DATA,
      getMine: () => this.mine,
      getMasteredWords: () => this.masteredWords(),
      onBuy: (id) => this.purchaseUpgrade(id),
      onClose: () => this.closeWorkshop(),
    });

    this.openStartModal();

    this.scale.on(Phaser.Scale.Events.RESIZE, this.layout, this);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.scale.off(Phaser.Scale.Events.RESIZE, this.layout, this);
      this.revealToken += 1;
      this.tweens.killAll();
      for (const stone of this.collapseStones) stone.destroy();
      this.collapseStones = [];
      this.backdrop.release();
      cancelSpeechSafe();
    });
  }

  private openStartModal(): void {
    this.startOpen = true;
    this.starting = false;
    this.startReadyAt = inputReadyAt(this.time.now, OVERLAY_INPUT_DELAY_MS);
    this.phase = 'summary';
    this.answering = false;
    this.hideReveal();
    this.hideSummary();
    this.hideGameplay();
    this.startModal.show();
    this.startTitle.setVisible(true);
    this.startHint.setVisible(true);
    for (const button of this.startButtons) {
      button.setEnabled(true);
      button.setVisible(true);
    }
    this.startCancelButton.setEnabled(true);
    this.startCancelButton.setVisible(true);
    this.startHelpButton.setEnabled(true);
    this.startHelpButton.setVisible(true);
    this.startWorkshopButton.setLabel(text('mine.workshop.title'));
    this.startWorkshopButton.setEnabled(true);
    this.startWorkshopButton.setVisible(true);
    this.refreshWorkshopButtons();
    this.refreshStatus();
    this.layout();
  }

  private closeStartModal(): void {
    if (!this.startOpen) return;
    this.startOpen = false;
    this.startModal.hide();
    this.startTitle.setVisible(false);
    this.startHint.setVisible(false);
    for (const button of this.startButtons) button.setVisible(false);
    this.startCancelButton.setVisible(false);
    this.startHelpButton.setVisible(false);
    this.startWorkshopButton.setVisible(false);
  }

  private chooseStartStop(stop: number): void {
    if (!this.startOpen || this.starting || this.workshopOpen) return;
    if (!isInputReady(this.time.now, this.startReadyAt)) return;
    this.starting = true;
    for (const button of this.startButtons) button.setEnabled(false);
    this.startCancelButton.setEnabled(false);
    this.startHelpButton.setEnabled(false);
    this.startWorkshopButton.setEnabled(false);
    this.closeStartModal();
    this.startRun(stop);
  }

  private cancelStart(): void {
    if (!this.startOpen || this.starting || this.workshopOpen) return;
    if (!isInputReady(this.time.now, this.startReadyAt)) return;
    this.scene.start('Menu');
  }

  /** Czy w czasie wyprawy można otworzyć samouczek: gra czeka na wybór skały (W-106). */
  private canOpenTutorialInRun(): boolean {
    return (
      this.phase === 'playing' &&
      !this.answering &&
      !this.settled &&
      this.run !== null &&
      this.run.round !== null
    );
  }

  /**
   * Otwiera samouczek z paska górnego („?”) albo z okienka przystanków (W-106)
   * lub od razu lekcję gramatyki (W-122). Oba okienka tak samo zatrzymują grę.
   */
  private openTutorial(origin: 'start' | 'run', view: 'help' | 'lesson' = 'help'): void {
    if (this.tutorialOpen || this.workshopOpen) return;
    if (origin === 'start') {
      if (!this.startOpen || this.starting) return;
      if (!isInputReady(this.time.now, this.startReadyAt)) return;
    } else if (!this.canOpenTutorialInRun()) {
      return;
    }
    this.tutorialOrigin = origin;
    this.tutorialOpen = true;
    if (origin === 'run') {
      this.setRocksEnabled(false);
      this.elevatorButton.setEnabled(false);
      this.muteButton.setEnabled(false);
      this.helpButton.setEnabled(false);
    }
    if (view === 'lesson') this.showLesson();
    else this.tutorial.open();
    this.layout();
  }

  private showLesson(): void {
    this.lessonOpen = true;
    this.lesson.open(DEMONSTRATIVES_LESSON);
  }

  /** Lekcja ukończona w kopalni daje te same gwiazdki co w Szkole (W-156). */
  private finishLesson(id: string, clean: boolean): Stars {
    const school = finishLesson(this.save.school, id, clean, localDateKey(new Date()));
    this.save = { ...this.save, school };
    writeSave(this.save);
    return lessonStars(school, id);
  }

  /** Pierwsze pytanie o this, that, these albo those: raz pokazuje lekcję (W-122). */
  private maybeOpenLesson(): void {
    if (!this.save.mineTutorialSeen || this.save.demonstrativesSeen) return;
    if ((this.run?.round?.demonstrative ?? null) === null) return;
    this.openTutorial('run', 'lesson');
  }

  /** Zamyka samouczek albo lekcję i wznawia wyprawę w tym samym stanie po 350 ms (W-106). */
  private closeTutorial(): void {
    if (!this.tutorialOpen) return;
    this.tutorialOpen = false;
    this.tutorial.close();
    this.lesson.close();
    const lessonSeen = this.save.demonstrativesSeen || this.lessonOpen;
    this.lessonOpen = false;
    if (!this.save.mineTutorialSeen || lessonSeen !== this.save.demonstrativesSeen) {
      this.save = { ...this.save, mineTutorialSeen: true, demonstrativesSeen: lessonSeen };
      writeSave(this.save);
    }
    if (this.tutorialOrigin === 'run') {
      this.setRocksEnabled(true);
      this.elevatorButton.setEnabled(true);
      this.muteButton.setEnabled(true);
      this.helpButton.setEnabled(true);
      this.inputReadyAt = inputReadyAt(this.time.now, NEW_ROUND_INPUT_DELAY_MS);
    } else {
      this.startReadyAt = inputReadyAt(this.time.now, OVERLAY_INPUT_DELAY_MS);
    }
    this.layout();
    if (this.tutorialOrigin === 'run') this.maybeOpenLesson();
  }

  private hideGameplay(): void {
    this.promptText.setVisible(false);
    this.backdrop.setPromptVisible(false);
    this.proximityText.setVisible(false);
    this.nextRockText.setVisible(false);
    this.elevatorButton.setVisible(false);
    for (const rock of this.rockViews) rock.setVisible(false);
    this.lampGraphics.clear();
    this.lampGraphics.setVisible(false);
  }

  private showGameplay(): void {
    this.promptText.setVisible(true);
    this.backdrop.setPromptVisible(true);
    this.nextRockText.setVisible(true);
    this.elevatorButton.setVisible(true);
  }

  override update(_time: number, delta: number): void {
    if (this.tutorialOpen) return;
    if (this.phase !== 'playing' || this.answering || this.lampRemainingMs === null) return;
    if (typeof document !== 'undefined' && document.hidden) return;
    // Lampa rusza dopiero, gdy nowe skały zaczynają przyjmować dotknięcia.
    if (!isInputReady(this.time.now, this.inputReadyAt)) return;

    // Po powrocie z tła przeglądarka potrafi podać ogromne delta — liczymy najwyżej 100 ms.
    const step = Math.min(Math.max(0, delta), 100);
    this.lampRemainingMs = Math.max(0, this.lampRemainingMs - step);
    this.drawLamp();

    if (this.lampRemainingMs <= 0) {
      this.onTimeout();
    }
  }

  private startRun(startLevel: number): void {
    this.eatSandwich();
    for (const stone of this.collapseStones) stone.destroy();
    this.collapseStones = [];
    const context = this.makeContext();
    this.run = startMineRun(context, startLevel);
    this.settled = false;
    this.collapsed = false;
    this.settlement = null;
    this.phase = 'playing';
    this.answering = false;
    this.revealToken += 1;
    this.advancedWordIds = [];
    this.missedWordIds = [];
    this.hideReveal();
    this.hideSummary();
    this.showRound(this.run.round);
    if (!this.save.mineTutorialSeen) this.openTutorial('run');
  }

  /** Kanapka z ryby działa na jedną wyprawę: strop wytrzymuje pęknięcie więcej (W-141). */
  private eatSandwich(): void {
    const { save, eaten } = eatMeal(this.save.harbour, 'sandwich');
    this.sandwichEaten = eaten;
    if (!eaten) return;
    this.save = { ...this.save, harbour: save };
    writeSave(this.save);
    spawnFloatingText(this, {
      x: Math.round(this.scale.width / 2),
      y: Math.round(this.scale.height / 2) - 40,
      label: text('mine.sandwich'),
      color: '#8ef0b0',
      fontSize: 36,
      scaleFrom: 1.3,
    });
  }

  private makeContext(): MineContext {
    return {
      config: this.mineConfig(),
      chapter: this.chapter,
      words: this.words,
      sentences: this.sentences,
      progress: this.progress,
      rng: this.rng,
    };
  }

  /** Postęp kopalni w wybranym rozdziale, ze wspólną rudą i warsztatem (W-118). */
  private get mine(): MineSaveState {
    return mineForChapter(this.save.mine, this.chapter);
  }

  private setMine(mine: MineSaveState): void {
    this.save = { ...this.save, mine: withMineChapter(this.save.mine, this.chapter, mine) };
  }

  /** Liczby kopalni po ulepszeniach z warsztatu (W-111). */
  private mineConfig(): MineConfig {
    const config = mineWithUpgrades(MINE_DATA, this.mine.upgrades);
    if (!this.sandwichEaten) return config;
    return { ...config, cracksToCollapse: config.cracksToCollapse + 1 };
  }

  private masteredWords(): number {
    // Warsztat liczy słówka ze wszystkich rozdziałów (W-118).
    return countMasteredWords(this.progress, ALL_WORDS);
  }

  private showRound(round: MineRound | null): void {
    if (round === null || this.run === null) return;
    this.phase = 'playing';
    this.answering = false;
    this.inputReadyAt = inputReadyAt(this.time.now, NEW_ROUND_INPUT_DELAY_MS);
    this.hideReveal();
    this.showGameplay();

    this.promptText.setText(withGap(round.prompt, round.answer));
    this.proximityText
      .setText(round.proximity !== null ? text(`mine.proximity.${round.proximity}`) : '')
      .setVisible(round.proximity !== null);

    const config = this.mineConfig();
    for (let index = 0; index < this.rockViews.length; index += 1) {
      const rock = round.rocks[index];
      const view = this.rockViews[index]!;
      if (rock === undefined) {
        view.setVisible(false);
        continue;
      }
      view.setVisible(true);
      view.setEnabled(true);
      view.setLook(this.run.level, isGoldenLevel(this.run.level, config));
      view.setLabel(rock.label, true);
      view.appear(index * 50);
    }

    const timeLimit = round.timeLimitSeconds;
    this.lampTotalMs = timeLimit === null ? null : timeLimit * 1000;
    this.lampRemainingMs = this.lampTotalMs;

    const ore = oreForLevel(this.run.level, config);
    this.nextRockText.setText(
      isGoldenLevel(this.run.level, config)
        ? text('mine.nextRockGolden', { n: ore })
        : text('mine.nextRock', { n: ore }),
    );

    this.refreshStatus();
    this.layout();
    this.drawLamp();
    this.maybeOpenLesson();
  }

  private refreshStatus(): void {
    const run = this.run;
    const deepest = Math.max(this.mine.deepestLevel, run?.deepestLevel ?? 0);
    this.recordText.setText(text('mine.record', { n: deepest }));
    if (run === null) return;
    // W czasie wyprawy tytuł mówi, w której krainie podziemi jest gracz.
    this.titleText.setText(text(`mine.biome.${mineBiome(run.level).id}`)).setFontSize(titleSize(16));
    this.levelText.setText(text('mine.level', { n: run.level }));
    this.oreText.setText(text('mine.ore', { n: run.ore }));
    this.cracksText.setText(
      text('mine.cracks', { n: run.cracks, max: this.mineConfig().cracksToCollapse }),
    );
    this.drawCracks(run.cracks);
  }

  private drawCracks(cracks: number): void {
    const g = this.cracksGraphics;
    g.clear();
    if (this.currentLayout === null) return;
    const marks = crackMarks(this.currentLayout, cracks);
    for (const mark of marks) {
      const x = mark.x;
      const y = mark.y;
      const w = mark.width;
      const h = mark.height;
      g.lineStyle(4, 0xffb3c0, 0.95);
      g.beginPath();
      g.moveTo(x + w * 0.5, y);
      g.lineTo(x + w * 0.62, y + h * 0.25);
      g.lineTo(x + w * 0.42, y + h * 0.5);
      g.lineTo(x + w * 0.58, y + h * 0.78);
      g.lineTo(x + w * 0.5, y + h);
      g.moveTo(x + w * 0.42, y + h * 0.5);
      g.lineTo(x + w * 0.2, y + h * 0.62);
      g.moveTo(x + w * 0.58, y + h * 0.78);
      g.lineTo(x + w * 0.82, y + h * 0.88);
      g.strokePath();
    }
  }

  private onRock(index: number): void {
    if (
      this.tutorialOpen ||
      this.phase !== 'playing' ||
      this.answering ||
      this.run === null ||
      this.run.round === null
    ) {
      return;
    }
    if (!isInputReady(this.time.now, this.inputReadyAt)) return;
    this.answering = true;
    this.peek.leave();
    this.setRocksEnabled(false);
    const round = this.run.round;
    const result = answerMineRock(this.run, this.makeContext(), index);
    this.handleAnswer(result, round, false);
  }

  /** Lekcja Szkoły o tym, czego dotyczy pytanie; null, gdy to zwykłe słówko. */
  private grammarLessonFor(round: MineRound): string | null {
    if (round.demonstrative !== null) return DEMONSTRATIVES_LESSON;
    const sentence = this.sentences.find((item) => item.id === round.sentenceId);
    return sentence === undefined ? null : lessonForGrammar(sentence.grammar);
  }

  private onTimeout(): void {
    if (this.phase !== 'playing' || this.answering || this.run === null || this.run.round === null) {
      return;
    }
    this.answering = true;
    this.setRocksEnabled(false);
    const round = this.run.round;
    const wrongIndex = Math.max(
      0,
      round.rocks.findIndex((rock) => !rock.correct),
    );
    const result = answerMineRock(this.run, this.makeContext(), wrongIndex);
    this.handleAnswer(result, round, true);
  }

  private handleAnswer(
    result: MineAnswerResult,
    answeredRound: MineRound,
    timedOut: boolean,
  ): void {
    const correct = result.correct;
    // Pomyłki w gramatyce podpowiadają, którą lekcję polecić w Szkole (W-157).
    this.save = {
      ...this.save,
      school: recordGrammarAnswer(this.save.school, this.grammarLessonFor(answeredRound), correct),
    };
    const wordId = answeredRound.kind === 'word' ? answeredRound.wordId : null;
    const today = localDateKey(new Date());
    // Dobra odpowiedź (także na zdanie z luką) liczy się do tygodnia (W-110).
    const days = correct ? addRightAnswer(this.save.days, today) : this.save.days;

    if (wordId !== null) {
      const beforeStage = this.progress[wordId]?.stage ?? 'new';
      this.progress = recordWordAnswer(
        this.progress,
        wordId,
        correct,
        'mine',
        localDateKey(new Date()),
      );
      const afterStage = this.progress[wordId]?.stage ?? 'new';
      if (WORD_STAGES.indexOf(afterStage) > WORD_STAGES.indexOf(beforeStage)) {
        if (!this.advancedWordIds.includes(wordId)) this.advancedWordIds.push(wordId);
      }
      if (!correct && !this.missedWordIds.includes(wordId)) this.missedWordIds.push(wordId);
      // Postęp słówka zapisujemy od razu po każdej odpowiedzi (W-96).
      this.save = { ...this.save, words: this.progress, days };
      writeSave(this.save);
    } else {
      // Zdanie z luką nie ma swojego słówka, ale trafia do tygodnia i do poleceń Szkoły.
      this.save = { ...this.save, days };
      writeSave(this.save);
    }

    if (correct) {
      playSfx(this, 'hit');
      playSfx(this, 'correct', HIT_FOLLOWUP_MS);
      const solvedIndex = answeredRound.rocks.findIndex((item) => item.correct);
      const rock = this.currentLayout?.rocks[solvedIndex];
      if (rock !== undefined) {
        this.backdrop.smash(rock.x + rock.width / 2, rock.y + rock.height / 2, result.golden);
      }
      const popup = result.golden
        ? text('mine.goldenPopup', { n: result.oreGained })
        : text('mine.orePopup', { n: result.oreGained });
      this.showFeedback(popup, result.golden ? TEXT_COLORS.title : TEXT_COLORS.good);

      // Stan wyprawy zmienia się dopiero po wymowie, razem z nowym słowem (W-120).
      this.phase = 'speaking';
      this.elevatorButton.setEnabled(false);
      this.helpButton.setEnabled(false);
      this.rockViews.forEach((view, index) => {
        if (index === solvedIndex) view.markSolved();
        else view.dim();
      });
      const token = this.revealToken + 1;
      this.revealToken = token;
      this.speakAfterHit(this.answerSpeech(answeredRound, result.correctLabel), () => {
        if (token !== this.revealToken) return;
        this.elevatorButton.setEnabled(true);
        this.helpButton.setEnabled(true);
        this.run = result.run;
        this.showRound(result.run.round);
        // Zjazd niżej: obraz przesuwa się w górę w 300 ms, skały z napisami zostają (W-108).
        if (result.run.round !== null) this.backdrop.descend();
        // Czekuś zagaduje tylko wtedy, gdy nie gaśnie lampa (W-169).
        if (this.lampTotalMs === null && !this.tutorialOpen) this.peek.maybeShow();
      });
      return;
    }

    this.run = result.run;
    this.refreshStatus();

    // Zła skała albo koniec lampy: pęknięcie stropu i para słów przez min. 2 s.
    if (timedOut) {
      playSfx(this, 'wrong');
    } else {
      playSfx(this, 'hitDull');
      this.backdrop.swing();
      playSfx(this, 'wrong', HIT_FOLLOWUP_MS);
    }
    this.cameras.main.shake(160, 0.006);
    this.phase = 'reveal';
    this.drawLamp();

    const token = this.revealToken + 1;
    this.revealToken = token;
    const { display, sub, speech } = this.revealContent(answeredRound, result.correctLabel);
    this.openReveal(timedOut ? text('mine.lampOut') : '', display, sub);

    waitForWordPairReveal(this, speech, () => {
      if (!this.sys.isActive() || token !== this.revealToken) return;
      this.finishReveal(result);
    });
  }

  private finishReveal(result: MineAnswerResult): void {
    if (result.collapsed) {
      this.hideReveal();
      this.phase = 'collapse';
      this.animateCollapse(() => {
        if (this.sys.isActive()) this.finishRun(true);
      });
      return;
    }
    this.showRound(result.run.round);
  }

  /** Trzecie pęknięcie: przez ok. 1 s spadają kamienie, potem podsumowanie. */
  private animateCollapse(onDone: () => void): void {
    this.cameras.main.shake(260, 0.008);
    const width = this.scale.width;
    const height = this.scale.height;
    const count = 18;
    for (let index = 0; index < count; index += 1) {
      const size = this.rng.int(10, 22);
      const color = STONE_COLORS[index % STONE_COLORS.length] ?? 0x7b8496;
      const stone = this.add
        .rectangle(
          fallingStoneX(this.rng, width),
          this.rng.int(-20, 40),
          size,
          size,
          color,
        )
        .setDepth(1400)
        .setAngle(this.rng.int(0, 360));
      this.collapseStones.push(stone);
      this.tweens.add({
        targets: stone,
        y: height + 40,
        angle: stone.angle + this.rng.int(120, 420),
        duration: this.rng.int(650, 900),
        delay: this.rng.int(0, 140),
        ease: 'Quad.easeIn',
        onComplete: () => {
          stone.setVisible(false);
        },
      });
    }
    this.time.delayedCall(COLLAPSE_FALL_MS, () => {
      for (const stone of this.collapseStones) stone.destroy();
      this.collapseStones = [];
      onDone();
    });
  }

  /**
   * Czyta słowo po dobrej skale 200 ms po dotknięciu, żeby stuk go nie zagłuszył (W-107),
   * i woła `onDone` po końcu wymowy (W-120). Bez głosu następne słowo jest od razu.
   */
  private speakAfterHit(english: string, onDone: () => void): void {
    if (isMuted() || !isSpeechSupported()) {
      onDone();
      return;
    }
    this.time.delayedCall(HIT_SPEECH_DELAY_MS, () => {
      speakThen(this, english, () => {
        this.time.delayedCall(AFTER_SPEECH_PAUSE_MS, onDone);
      });
    });
  }

  private answerSpeech(round: MineRound, answer: string): string {
    if (round.kind === 'sentence') {
      return round.prompt.replace('___', answer);
    }
    return answer;
  }

  private revealContent(
    round: MineRound,
    answer: string,
  ): { display: string; sub: string; speech: string } {
    if (round.kind === 'sentence') {
      const full = round.prompt.replace('___', answer);
      const sentence = this.sentences.find((item) => item.id === round.sentenceId);
      return { display: full, sub: sentence?.pl ?? '', speech: full };
    }
    return {
      display: text('battle.missPair', { pl: round.prompt, en: answer }),
      sub: '',
      speech: answer,
    };
  }

  private openReveal(title: string, display: string, sub: string): void {
    this.revealTitle.setText(title).setVisible(title !== '');
    this.revealText.setText(display);
    this.revealSubText.setText(sub).setVisible(sub !== '');
    this.revealModal.show();
    this.layout();
    this.revealTitle.setVisible(title !== '');
    this.revealText.setVisible(true);
    this.revealSubText.setVisible(sub !== '');
  }

  private hideReveal(): void {
    this.revealModal.hide();
    this.revealTitle.setVisible(false);
    this.revealText.setVisible(false);
    this.revealSubText.setVisible(false);
  }

  private onElevator(): void {
    if (
      this.tutorialOpen ||
      this.phase !== 'playing' ||
      this.answering ||
      this.run === null ||
      this.settled
    ) {
      return;
    }
    if (!isInputReady(this.time.now, this.inputReadyAt)) return;
    this.answering = true;
    this.setRocksEnabled(false);
    this.run = elevatorMineRun(this.run);
    this.finishRun(false);
  }

  private finishRun(collapsed: boolean): void {
    if (this.settled || this.run === null) return;
    this.settled = true;
    this.answering = true;
    this.phase = 'summary';
    this.collapsed = collapsed;
    cancelSpeechSafe();
    this.hideReveal();

    const settlement = settleMineRun(
      this.run,
      this.mine,
      chapterWords(this.chapter),
      this.progress,
      MINE_DATA,
    );
    this.settlement = settlement;
    this.setMine(settlement.mine);
    const award = awardAchievements(
      { ...this.save, words: this.progress },
      localDateKey(new Date()),
    );
    this.save = award.save;
    writeSave(this.save);

    this.openSummary();
    this.achievementBanner.show(award);
  }

  private makeSummaryHeading(): Phaser.GameObjects.Text {
    return crispText(this, 0, 0, '', bodyStyle(24, TEXT_COLORS.title, { align: 'center' }))
      .setOrigin(0.5, 0)
      .setPadding(2)
      .setDepth(1502)
      .setVisible(false);
  }

  private makeSummaryList(): Phaser.GameObjects.Text {
    return crispText(this, 0, 0, '', bodyStyle(22, TEXT_COLORS.body, {
        align: 'center',
        lineSpacing: 0,
      }))
      .setOrigin(0.5, 0)
      .setPadding(2)
      .setDepth(1502)
      .setVisible(false);
  }

  private openSummary(): void {
    const run = this.run;
    const settlement = this.settlement;
    if (run === null || settlement === null) return;
    this.summaryOpen = true;
    this.phase = 'summary';
    this.summaryReadyAt = inputReadyAt(this.time.now, OVERLAY_INPUT_DELAY_MS);

    const reached = run.deepestLevel > 0 ? run.deepestLevel : null;
    const lines = mineSummaryLines({
      collapsed: this.collapsed,
      reachedLevel: reached,
      oreBanked: settlement.oreBanked,
      newRecord: settlement.newRecord,
      medalLabel: text(`menu.medal.${settlement.medal}`),
      goldWordsMissing: settlement.goldWordsMissing,
    });

    this.summaryTitle.setText(text('mine.summary.title'));
    this.summaryBody.setText(lines.join('\n'));
    this.advancedHeading.setText(text('mine.summary.advanced'));
    this.reviewHeading.setText(text('mine.summary.review'));
    this.summaryRealm.update(countWordStages(this.progress, chapterWords(this.chapter)));

    const layout = layoutMineSummary(
      this.scale.width,
      this.scale.height,
      readSafeAreaInsets(),
    );
    this.advancedList.setText(
      this.summaryListText(this.wordPairs(this.advancedWordIds), layout),
    );
    this.reviewList.setText(
      this.summaryListText(this.wordPairs(this.missedWordIds), layout),
    );

    this.summaryModal.show();
    this.summaryTitle.setVisible(true);
    this.summaryBody.setVisible(true);
    this.summaryRealm.setVisible(true);
    this.advancedHeading.setVisible(true);
    this.advancedList.setVisible(true);
    this.reviewHeading.setVisible(true);
    this.reviewList.setVisible(true);
    this.againButton.setLabel(text('mine.summary.again'));
    this.againButton.setEnabled(true);
    this.againButton.setVisible(true);
    this.summaryWorkshopButton.setLabel(text('mine.workshop.title'));
    this.summaryWorkshopButton.setEnabled(true);
    this.summaryWorkshopButton.setVisible(true);
    this.backButton.setLabel(text('mine.summary.back'));
    this.backButton.setEnabled(true);
    this.backButton.setVisible(true);
    this.refreshWorkshopButtons();
    this.layout();
  }

  private wordPairs(ids: readonly string[]): string[] {
    const pairs: string[] = [];
    for (const id of ids) {
      const word = this.words.find((item) => item.id === id);
      if (word !== undefined) pairs.push(`${word.en} = ${word.pl}`);
    }
    return pairs;
  }

  private summaryListText(items: string[], layout: MineSummaryLayout): string {
    if (items.length === 0) return text('mine.summary.none');
    const result = truncateWordList(items, layout.maxListLines, (hidden) =>
      text('mine.summary.more', { n: hidden }),
    );
    return result.lines.join('\n');
  }

  private playAgain(): void {
    if (!this.summaryOpen || this.phase !== 'summary' || this.workshopOpen) return;
    if (!isInputReady(this.time.now, this.summaryReadyAt)) return;
    this.summaryOpen = false;
    const startLevel = this.run?.startLevel ?? 1;
    this.hideSummary();
    this.startRun(startLevel);
  }

  private backToMenu(): void {
    if (!this.summaryOpen || this.workshopOpen) return;
    if (!isInputReady(this.time.now, this.summaryReadyAt)) return;
    this.summaryOpen = false;
    this.scene.start('Menu');
  }

  private hideSummary(): void {
    this.achievementBanner.hide();
    this.summaryOpen = false;
    this.summaryReadyAt = 0;
    this.summaryModal.hide();
    this.summaryTitle.setVisible(false);
    this.summaryBody.setVisible(false);
    this.summaryRealm.setVisible(false);
    this.advancedHeading.setVisible(false);
    this.advancedList.setVisible(false);
    this.reviewHeading.setVisible(false);
    this.reviewList.setVisible(false);
    this.againButton.setVisible(false);
    this.summaryWorkshopButton.setVisible(false);
    this.backButton.setVisible(false);
  }

  /** Otwiera warsztat z okienka przystanków albo z podsumowania (W-111). */
  private openWorkshop(origin: 'start' | 'summary'): void {
    if (this.workshopOpen || this.tutorialOpen) return;
    if (origin === 'start') {
      if (!this.startOpen || this.starting) return;
      if (!isInputReady(this.time.now, this.startReadyAt)) return;
    } else {
      if (!this.summaryOpen || this.phase !== 'summary') return;
      if (!isInputReady(this.time.now, this.summaryReadyAt)) return;
    }
    this.workshopOrigin = origin;
    this.workshopOpen = true;
    this.workshop.open();
    // Okienko ma układać się od razu po otwarciu, nie tylko przy zmianie rozmiaru.
    this.layout();
  }

  /** Zamyka warsztat i wraca do okienka, z którego gracz przyszedł (W-111). */
  private closeWorkshop(): void {
    if (!this.workshopOpen) return;
    this.workshopOpen = false;
    this.workshop.close();
    if (this.workshopOrigin === 'start') {
      this.startReadyAt = inputReadyAt(this.time.now, OVERLAY_INPUT_DELAY_MS);
    } else {
      this.summaryReadyAt = inputReadyAt(this.time.now, OVERLAY_INPUT_DELAY_MS);
    }
    this.refreshWorkshopButtons();
    this.layout();
  }

  /** Jeden zakup: od razu zapisany, ruda się zmniejsza (W-111). */
  private purchaseUpgrade(id: UpgradeId): boolean {
    const result = buyUpgrade(this.mine, id, MINE_DATA, this.masteredWords());
    if (!result.purchased) return false;
    this.setMine(result.mine);
    writeSave(this.save);
    this.refreshWorkshopButtons();
    this.layout();
    return true;
  }

  /** Przycisk „Warsztat” jest zielony, gdy coś można kupić (W-111). */
  private refreshWorkshopButtons(): void {
    const any = canBuyAnyUpgrade(
      MINE_DATA,
      this.mine.upgrades,
      this.mine.ore,
      this.masteredWords(),
    );
    const tone = any ? 'correct' : 'normal';
    this.startWorkshopButton?.setTone(tone);
    this.summaryWorkshopButton?.setTone(tone);
  }

  private setRocksEnabled(enabled: boolean): void {
    for (const rock of this.rockViews) rock.setEnabled(enabled);
  }

  private toggleMute(): void {
    if (this.tutorialOpen) return;
    const muted = toggleMuted();
    this.sound.mute = muted;
    this.muteButton.setIcon(muted ? paintMutedIcon : paintSpeakerIcon);
    if (muted) cancelSpeechSafe();
  }

  private showFeedback(value: string, color: string): void {
    this.tweens.killTweensOf(this.feedbackText);
    this.feedbackText
      .setText(value)
      .setColor(color)
      .setAlpha(1)
      .setVisible(true);
    if (this.currentLayout !== null) {
      this.feedbackText.setPosition(
        Math.round(this.currentLayout.prompt.x + this.currentLayout.prompt.width / 2),
        Math.round(this.currentLayout.proximity.y + this.currentLayout.proximity.height + 6),
      );
    }
    this.tweens.add({
      targets: this.feedbackText,
      alpha: 0,
      y: this.feedbackText.y - 28,
      duration: 700,
      ease: 'Quad.easeOut',
      onComplete: () => this.feedbackText.setVisible(false),
    });
  }

  private drawLamp(): void {
    const g = this.lampGraphics;
    g.clear();
    if (this.currentLayout === null) return;
    const l = this.currentLayout.lamp;
    if (this.lampRemainingMs === null || this.lampTotalMs === null || this.lampTotalMs <= 0) {
      g.setVisible(false);
      return;
    }
    const ratio = Math.max(0, Math.min(1, this.lampRemainingMs / this.lampTotalMs));
    const now = this.time.now;
    const warning = this.lampRemainingMs <= LAMP_WARN_MS;
    const blinkOff = warning && Math.floor(now / 250) % 2 === 1;

    g.setVisible(!blinkOff);
    g.fillStyle(0x1b1730, 1);
    g.fillRoundedRect(l.x, l.y, l.width, l.height, 5);
    g.fillStyle(warning ? 0xffb3c0 : 0xffd166, 1);
    const innerWidth = Math.max(0, (l.width - 4) * ratio);
    if (innerWidth > 0) {
      g.fillRoundedRect(l.x + 2, l.y + 2, innerWidth, Math.max(2, l.height - 4), 4);
    }
    g.lineStyle(2, 0x8b7fd0, 0.8);
    g.strokeRoundedRect(l.x, l.y, l.width, l.height, 5);
  }

  private layout(): void {
    updateTextResolution(this);
    const width = this.scale.width;
    const height = this.scale.height;
    const insets = readSafeAreaInsets();
    const round = this.run?.round ?? null;
    const l = layoutMine(width, height, insets, {
      rockCount: round?.rocks.length ?? MINE_DATA.rocks,
      hasTimeLimit: round?.timeLimitSeconds !== null && round?.timeLimitSeconds !== undefined,
      hasProximity: round?.proximity !== null && round?.proximity !== undefined,
      prompt: round === null ? '' : withGap(round.prompt, round.answer),
      maxCracks: this.mineConfig().cracksToCollapse,
    });
    this.currentLayout = l;
    const level = this.run?.level ?? 1;
    this.backdrop.layout(l, level, this.run !== null);
    this.backdrop.setPickaxeLevel(this.mine.upgrades.pickaxe);

    this.upgradeRow.layout(
      l.upgrades,
      this.run === null ? [] : upgradeBadges(MINE_DATA, this.mine.upgrades),
    );

    this.titleText.setPosition(l.title.x, l.title.y + l.title.height / 2);
    this.recordText
      .setPosition(l.record.x + l.record.width / 2, l.record.y + l.record.height / 2);
    this.muteButton.setRect(
      l.mute.x + l.mute.width / 2,
      l.mute.y + l.mute.height / 2,
      l.mute.width,
      l.mute.height,
    );
    this.helpButton.setRect(
      l.help.x + l.help.width / 2,
      l.help.y + l.help.height / 2,
      l.help.width,
      l.help.height,
    );

    this.levelText.setPosition(l.levelLine.x + 2, l.levelLine.y + l.levelLine.height / 2);
    this.oreText.setPosition(l.oreLine.x + 2, l.oreLine.y + l.oreLine.height / 2);
    this.cracksText.setPosition(l.cracksLine.x + 2, l.cracksLine.y + l.cracksLine.height / 2);

    this.hero
      .setScale(HERO_SCALE)
      .setPosition(l.hero.x + l.hero.width / 2 - 14, l.hero.y + (l.hero.height - 16 * HERO_SCALE) + 8 * HERO_SCALE);

    const promptFont = bodySize(l.promptFont);
    this.promptText
      .setFontSize(promptFont)
      .setPadding(Math.max(3, Math.round(promptFont * 0.12)))
      .setWordWrapWidth(l.prompt.width - 32)
      .setPosition(l.prompt.x + l.prompt.width / 2, l.prompt.y);
    this.backdrop.drawPromptBoard(
      l.prompt.x + l.prompt.width / 2,
      l.prompt.y + 2,
      Math.min(l.prompt.width - 8, Math.max(220, this.promptText.width + 56)),
      Math.min(l.prompt.height - 6, this.promptText.height),
    );

    this.proximityText
      .setFontSize(bodySize(24))
      .setWordWrapWidth(l.proximity.width)
      .setPosition(l.proximity.x + l.proximity.width / 2, l.proximity.y + 3);

    for (let index = 0; index < this.rockViews.length; index += 1) {
      const rect = l.rocks[index];
      const rock = round?.rocks[index];
      const view = this.rockViews[index]!;
      if (rect === undefined || rock === undefined) continue;
      view.setRect(rect.x, rect.y, rect.width, rect.height);
      view.setLabel(rock.label, true);
    }

    this.nextRockText
      .setPosition(l.nextRock.x + l.nextRock.width / 2, l.nextRock.y + l.nextRock.height / 2);
    this.elevatorButton.setRect(
      l.elevator.x + l.elevator.width / 2,
      l.elevator.y + l.elevator.height / 2,
      l.elevator.width,
      l.elevator.height,
      24,
    );

    this.drawCracks(this.run?.cracks ?? 0);
    this.drawLamp();

    this.layoutReveal(width, height);
    this.layoutSummary(width, height);
    this.layoutStart(width, height);
    this.layoutTutorial(width, height);
    this.layoutWorkshop(width, height);
  }

  private layoutTutorial(width: number, height: number): void {
    if (!this.tutorialOpen) return;
    if (this.lessonOpen) this.lesson.layout(width, height, readSafeAreaInsets());
    else this.tutorial.layout(width, height, readSafeAreaInsets());
  }

  private layoutWorkshop(width: number, height: number): void {
    if (!this.workshopOpen) return;
    this.workshop.layout(width, height, readSafeAreaInsets());
  }

  private layoutStart(width: number, height: number): void {
    if (!this.startOpen) return;
    const l = layoutMineStart(width, height, readSafeAreaInsets(), this.startStops.length);
    this.startModal.setBackdropSize(width, height);
    this.startModal.drawPanel(l.panel.x, l.panel.y, l.panel.width, l.panel.height);
    this.startTitle
      .setFontSize(24)
      .setWordWrapWidth(l.title.width)
      .setPosition(l.title.x + l.title.width / 2, l.title.y);
    this.startHint
      .setFontSize(bodySize(24))
      .setWordWrapWidth(l.hint.width)
      .setPosition(l.hint.x + l.hint.width / 2, l.hint.y);
    for (let index = 0; index < this.startButtons.length; index += 1) {
      const rect = l.stops[index];
      if (rect === undefined) continue;
      this.startButtons[index]!.setRect(
        rect.x + rect.width / 2,
        rect.y + rect.height / 2,
        rect.width,
        rect.height,
        24,
      );
    }
    this.startCancelButton.setRect(
      l.cancel.x + l.cancel.width / 2,
      l.cancel.y + l.cancel.height / 2,
      l.cancel.width,
      l.cancel.height,
      24,
    );
    this.startHelpButton.setRect(
      l.help.x + l.help.width / 2,
      l.help.y + l.help.height / 2,
      l.help.width,
      l.help.height,
      24,
    );
    this.startWorkshopButton.setRect(
      l.workshop.x + l.workshop.width / 2,
      l.workshop.y + l.workshop.height / 2,
      l.workshop.width,
      l.workshop.height,
      24,
    );
  }

  private layoutReveal(width: number, height: number): void {
    if (!this.revealModal.backdrop.visible) return;
    const panelWidth = Math.min(width - 48, 760);
    const panelHeight = Math.min(Math.round(height * 0.52), 270);
    const panelLeft = Math.round((width - panelWidth) / 2);
    const panelTop = Math.round((height - panelHeight) / 2);
    const pad = 20;
    this.revealModal.setBackdropSize(width, height);
    this.revealModal.drawPanel(panelLeft, panelTop, panelWidth, panelHeight);

    let y = panelTop + pad;
    const titleVisible = this.revealTitle.visible;
    if (titleVisible) {
      this.revealTitle
        .setFontSize(16)
        .setWordWrapWidth(panelWidth - pad * 2)
        .setPosition(width / 2, y);
      y += Math.round(this.revealTitle.getBounds().height) + 8;
    }
    this.revealText
      .setFontSize(bodySize(34))
      .setWordWrapWidth(panelWidth - pad * 2)
      .setPosition(width / 2, y);
    y += Math.round(this.revealText.getBounds().height) + 8;
    this.revealSubText
      .setFontSize(bodySize(24))
      .setWordWrapWidth(panelWidth - pad * 2)
      .setPosition(width / 2, y);
  }

  private layoutSummary(width: number, height: number): void {
    if (!this.summaryOpen) return;
    const l = layoutMineSummary(width, height, readSafeAreaInsets());
    this.summaryModal.setBackdropSize(width, height);
    this.summaryModal.drawPanel(l.panel.x, l.panel.y, l.panel.width, l.panel.height);

    this.summaryTitle
      .setFontSize(24)
      .setWordWrapWidth(l.title.width)
      .setPosition(l.title.x + l.title.width / 2, l.title.y);
    this.summaryBody
      .setFontSize(bodySize(20))
      .setWordWrapWidth(l.stats.width)
      .setPosition(l.stats.x + l.stats.width / 2, l.stats.y);

    this.summaryRealm.setRect(l.realm.x, l.realm.y, l.realm.width, l.realm.height);

    this.advancedHeading
      .setFontSize(bodySize(24))
      .setWordWrapWidth(l.advancedHeading.width)
      .setPosition(
        l.advancedHeading.x + l.advancedHeading.width / 2,
        l.advancedHeading.y,
      );
    this.reviewHeading
      .setFontSize(bodySize(24))
      .setWordWrapWidth(l.reviewHeading.width)
      .setPosition(l.reviewHeading.x + l.reviewHeading.width / 2, l.reviewHeading.y);

    this.advancedList
      .setFontSize(fitListSize(this.advancedList.text, l.advancedList.width - 4, l.listFont))
      .setWordWrapWidth(l.advancedList.width - 4)
      .setPosition(l.advancedList.x + l.advancedList.width / 2, l.advancedList.y);
    this.reviewList
      .setFontSize(fitListSize(this.reviewList.text, l.reviewList.width - 4, l.listFont))
      .setWordWrapWidth(l.reviewList.width - 4)
      .setPosition(l.reviewList.x + l.reviewList.width / 2, l.reviewList.y);

    this.achievementBanner.setPosition(width / 2, l.again.y - BANNER_HEIGHT - 10);
    this.againButton.setRect(
      l.again.x + l.again.width / 2,
      l.again.y + l.again.height / 2,
      l.again.width,
      l.again.height,
      24,
    );
    this.summaryWorkshopButton.setRect(
      l.workshop.x + l.workshop.width / 2,
      l.workshop.y + l.workshop.height / 2,
      l.workshop.width,
      l.workshop.height,
      24,
    );
    this.backButton.setRect(
      l.back.x + l.back.width / 2,
      l.back.y + l.back.height / 2,
      l.back.width,
      l.back.height,
      24,
    );
  }
}

/** Bezpieczne przerwanie mowy (przeglądarka może jej nie wspierać). */
function cancelSpeechSafe(): void {
  if (isSpeechSupported()) cancelSpeech();
}

/** Ziarno losowania z adresu (`?seed=123`) albo z czasu. */
function readSeed(): number {
  const fromUrl = new URLSearchParams(window.location.search).get('seed');
  if (fromUrl !== null) {
    const parsed = Number(fromUrl);
    if (Number.isFinite(parsed)) return Math.floor(parsed) >>> 0;
  }
  return Date.now() >>> 0;
}
