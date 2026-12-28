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
import { layoutMine, crackMarks, type MineLayout } from '../systems/mineLayout';
import { mineSummaryLines } from '../systems/mineSummary';
import {
  AFTER_SPEECH_PAUSE_MS,
  HIT_FOLLOWUP_MS,
  HIT_SPEECH_DELAY_MS,
  NEW_ROUND_INPUT_DELAY_MS,
  OVERLAY_INPUT_DELAY_MS,
  NEW_FIND_MS,
  STRIKE_NOTE_MS,
  STRIKE_RESULT_MS,
  inputReadyAt,
  isInputReady,
} from '../systems/timing';
import { awardAchievements } from '../systems/achievements';
import { recordAnswers } from '../systems/answers';
import { DEFAULT_CHAPTER } from '../systems/chapters';
import { chapterName } from '../systems/chapterText';
import { createRng } from '../systems/rng';
import type { Rng } from '../systems/rng';
import { loadSave, writeSave } from '../systems/save';
import type { SaveData } from '../systems/save';
import {
  DEMONSTRATIVES_LESSON,
  learnedSentences,
  lessonForGrammar,
  lessonStars,
  recordGrammarAnswer,
} from '../systems/school';
import { payKeyBonus } from '../systems/gameKeys';
import { getChapter } from '../systems/settings';
import { isMuted, toggleMuted } from '../systems/sfx';
import { cancelSpeech, isSpeechSupported } from '../systems/speech';
import { text } from '../systems/texts';
import type { Sentence, Word } from '../systems/types';
import { visitorHat } from '../systems/visitor';
import { digForVisitor, findGoal, nextFindChapter } from '../systems/visitorFinds';
import {
  localDateKey,
  WORD_STAGES,
  countWordStages,
  countMasteredWords,
} from '../systems/wordStages';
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
import { burnLamp, lightLamp } from '../systems/mineLamp';
import type { MineLamp } from '../systems/mineLamp';
import { createStrike, stepStrike, strikeDig, strikeResult } from '../systems/mineStrike';
import type { MineStrike } from '../systems/mineStrike';
import { answerSpeech, revealContent, wordPairs } from '../systems/mineReveal';
import { playLog } from '../systems/playLog';
import { ExitConfirm } from '../ui/exitConfirm';
import { spawnFloatingText } from '../ui/floatingText';
import { paintMutedIcon, paintSpeakerIcon } from '../ui/icons';
import { MineBackdrop } from '../ui/mineBackdrop';
import { MineTutorial } from '../ui/mineTutorial';
import { MineWorkshop } from '../ui/mineWorkshop';
import { MineUpgradeBadges } from '../ui/mineUpgradeBadges';
import { PixelButton } from '../ui/pixelButton';
import { readSafeAreaInsets } from '../ui/safeArea';
import { FallingStones, drawCracks } from '../ui/mineCracks';
import { drawLampBar } from '../ui/mineLampBar';
import { MineRevealPanel } from '../ui/mineRevealPanel';
import { RockView } from '../ui/mineRock';
import { MineStartPanel } from '../ui/mineStartPanel';
import { MineStrikePanel } from '../ui/mineStrikePanel';
import { MineSummaryPanel } from '../ui/mineSummaryPanel';
import { placeButton } from '../ui/panelParts';
import { playSfx } from '../ui/sfxPlayer';
import { speakThen } from '../ui/speakThen';
import { crispText, updateTextResolution } from '../ui/textResolution';
import { TEXT_COLORS, bodySize, bodyStyle, titleSize, titleStyle } from '../ui/textStyles';
import { serveMeal } from '../ui/visitorMeal';
import { VisitorDance } from '../ui/visitorDance';
import { VisitorLift } from '../ui/visitorLift';
import { VisitorPeek } from '../ui/visitorPeek';
import { waitForWordPairReveal } from '../ui/wordPairReveal';

const BACKGROUND = 0x14121f;
const HERO_SCALE = 7;

/**
 * Mini gra Kopalnia (W-94, W-95, W-96): gracz rozbija skałę z dobrym
 * angielskim słowem, schodzi coraz głębiej i windą wraca z rudą.
 * Zasady liczy `systems/mine.ts`, lampę `systems/mineLamp.ts`, a okienka,
 * skały i rysy rysują `ui/mine*.ts`. Scena pilnuje kolejności: pytanie,
 * odpowiedź, wymowa, następne pytanie albo podsumowanie.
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
  /**
   * `speaking`: dobra odpowiedź jest czytana, następne słowo czeka (W-120).
   * `strike`: uderzenie w złotą żyłę (W-196).
   */
  private phase: 'playing' | 'speaking' | 'strike' | 'reveal' | 'collapse' | 'summary' = 'playing';
  private answering = false;
  private settled = false;
  private revealToken = 0;
  private inputReadyAt = 0;
  /** Chwila, od której przyjmuje dotknięcia okienko startu albo podsumowania. */
  private panelReadyAt = 0;
  private advancedWordIds: string[] = [];
  private missedWordIds: string[] = [];
  private settlement: MineSettlement | null = null;
  private collapsed = false;
  private currentLayout: MineLayout | null = null;

  /** null, gdy pytanie nie ma limitu czasu. */
  private lamp: MineLamp | null = null;

  /** Znacznik w ruchu; null, gdy gracz już uderzył albo nie ma złotej żyły (W-196). */
  private strike: MineStrike | null = null;
  private strikeDone: (() => void) | null = null;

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
  private dance!: VisitorDance;
  private lift!: VisitorLift;
  private upgradeRow!: MineUpgradeBadges;
  private cracksGraphics!: Phaser.GameObjects.Graphics;
  private lampGraphics!: Phaser.GameObjects.Graphics;
  private promptText!: Phaser.GameObjects.Text;
  private proximityText!: Phaser.GameObjects.Text;
  private rockViews: RockView[] = [];
  private nextRockText!: Phaser.GameObjects.Text;
  private elevatorButton!: PixelButton;
  private feedbackText!: Phaser.GameObjects.Text;

  private stones!: FallingStones;
  private revealPanel!: MineRevealPanel;
  private strikePanel!: MineStrikePanel;
  private summaryPanel!: MineSummaryPanel;
  private startPanel!: MineStartPanel;

  private tutorial!: MineTutorial;
  /** Otwarty samouczek: gra stoi, lampa nie gaśnie. */
  private tutorialOpen = false;
  /** Czy ta wyprawa ma premię z kanapki (W-141). */
  private sandwichEaten = false;
  private tutorialOrigin: 'start' | 'run' = 'run';

  /** Pytanie przed powrotem windą: „Kop dalej” albo „Wracam” (W-187). */
  private liftConfirm!: ExitConfirm;

  private workshop!: MineWorkshop;
  private workshopOpen = false;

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
    this.panelReadyAt = 0;
    this.run = null;
    this.settlement = null;
    this.collapsed = false;
    this.currentLayout = null;
    this.lamp = null;
    this.strike = null;
    this.strikeDone = null;
    this.advancedWordIds = [];
    this.missedWordIds = [];
    this.tutorialOpen = false;
    this.sandwichEaten = false;
    this.tutorialOrigin = 'run';
    this.workshopOpen = false;

    this.rng = createRng(readSeed());
    this.save = loadSave();
    this.progress = this.save.words;
    this.chapter = getChapter();
    this.words = wordsUpToChapter(this.chapter);
    this.sentences = learnedSentences(this.save.school, sentencesUpToChapter(this.chapter));

    if (this.textures.exists(HERO_TEXTURE)) {
      this.textures.get(HERO_TEXTURE).setFilter(Phaser.Textures.FilterMode.NEAREST);
    }
    this.backdrop = new MineBackdrop(this);
    this.dance = new VisitorDance(this, {
      getSave: () => this.save,
      setSave: (save) => {
        this.save = save;
        writeSave(save);
      },
    });
    this.lift = new VisitorLift(this);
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
      onClick: () => this.liftConfirm.open(),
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

    this.stones = new FallingStones(this);
    this.revealPanel = new MineRevealPanel(this);
    this.strikePanel = new MineStrikePanel(this, () => this.hitVein());
    this.summaryPanel = new MineSummaryPanel(this, {
      onAgain: () => this.playAgain(),
      onWorkshop: () => this.openWorkshop(),
      onBack: () => this.backToMenu(),
    });
    this.startPanel = new MineStartPanel(
      this,
      limitMineStarts(availableMineStarts(this.mine, MINE_DATA)),
      {
        onStart: (level) => this.chooseStart(level),
        onCancel: () => this.backToMenu(),
        onHelp: () => this.openTutorial('start'),
        onWorkshop: () => this.openWorkshop(),
      },
    );

    this.tutorial = new MineTutorial(
      this,
      () => this.closeTutorial(),
      () => this.mineConfig(),
    );
    this.liftConfirm = new ExitConfirm(this, {
      texts: {
        title: 'mine.lift.title',
        body: 'mine.lift.body',
        stay: 'mine.lift.stay',
        leave: 'mine.lift.leave',
      },
      params: () => ({ n: this.run?.ore ?? 0 }),
      canOpen: () => this.canPlay(),
      onBeforeOpen: () => this.setControlsEnabled(false),
      onLeave: () => {
        this.liftConfirm.close();
        this.rideUp();
      },
      onClose: () => this.resumeRun(),
    });
    this.workshop = new MineWorkshop(this, {
      getConfig: () => MINE_DATA,
      getMine: () => this.mine,
      getMasteredWords: () => this.masteredWords(),
      onBuy: (id) => this.purchaseUpgrade(id),
      onClose: () => this.closeWorkshop(),
    });

    this.openStart();

    this.scale.on(Phaser.Scale.Events.RESIZE, this.layout, this);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.scale.off(Phaser.Scale.Events.RESIZE, this.layout, this);
      this.revealToken += 1;
      this.tweens.killAll();
      this.stones.clear();
      this.backdrop.release();
      cancelSpeechSafe();
    });
  }

  /** Czy okienko startu albo podsumowania przyjmuje dotknięcia. */
  private canUsePanel(): boolean {
    return (
      (this.startPanel.isOpen() || this.summaryPanel.isOpen()) &&
      !this.workshopOpen &&
      !this.tutorialOpen &&
      isInputReady(this.time.now, this.panelReadyAt)
    );
  }

  private holdPanel(): void {
    this.panelReadyAt = inputReadyAt(this.time.now, OVERLAY_INPUT_DELAY_MS);
  }

  /** Czy trwa pytanie i gra czeka na wybór skały. */
  private isWaitingForRock(): boolean {
    return (
      this.phase === 'playing' &&
      !this.tutorialOpen &&
      !this.liftConfirm.isOpen() &&
      !this.answering &&
      !this.settled &&
      this.run !== null &&
      this.run.round !== null
    );
  }

  /** Skały i winda działają, a lampa się pali dopiero chwilę po nowym pytaniu. */
  private canPlay(): boolean {
    return this.isWaitingForRock() && isInputReady(this.time.now, this.inputReadyAt);
  }

  private openStart(): void {
    this.phase = 'summary';
    this.answering = false;
    this.holdPanel();
    this.hideGameplay();
    this.startPanel.open();
    this.refreshWorkshopButtons();
    this.refreshStatus();
    this.layout();
  }

  private chooseStart(level: number): void {
    if (!this.canUsePanel()) return;
    this.startPanel.close();
    // Za pierwszym razem od razu samouczek, bez żartu.
    if (!this.save.mineTutorialSeen) this.startRun(level);
    else this.lift.ride(visitorHat(this.save.visitor), () => this.startRun(level));
  }

  /**
   * Otwiera samouczek z paska górnego („?”) albo z okienka przystanków (W-106).
   * Lekcje gramatyki są tylko w Szkole (W-183).
   */
  private openTutorial(origin: 'start' | 'run'): void {
    if (origin === 'start' ? !this.canUsePanel() : !this.isWaitingForRock()) return;
    this.tutorialOrigin = origin;
    this.tutorialOpen = true;
    if (origin === 'run') this.setControlsEnabled(false);
    this.tutorial.open();
    this.layout();
  }

  /** Zamyka samouczek i wznawia wyprawę w tym samym stanie po 350 ms (W-106). */
  private closeTutorial(): void {
    if (!this.tutorialOpen) return;
    this.tutorialOpen = false;
    this.tutorial.close();
    if (!this.save.mineTutorialSeen) {
      this.save = { ...this.save, mineTutorialSeen: true };
      writeSave(this.save);
    }
    if (this.tutorialOrigin === 'run') {
      this.resumeRun();
    } else {
      this.holdPanel();
    }
    this.layout();
  }

  /** Wraca do tego samego pytania po okienku: samouczku (W-106) albo pytaniu o windę (W-187). */
  private resumeRun(): void {
    this.setControlsEnabled(true);
    this.inputReadyAt = inputReadyAt(this.time.now, NEW_ROUND_INPUT_DELAY_MS);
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
    if (typeof document !== 'undefined' && document.hidden) return;
    if (this.strike !== null) {
      this.strike = stepStrike(this.strike, delta);
      this.strikePanel.setMarker(this.strike.position);
      return;
    }
    if (this.lamp === null || !this.canPlay()) return;
    this.lamp = burnLamp(this.lamp, delta);
    this.drawLamp();
    if (this.lamp.remainingMs <= 0) this.onTimeout();
  }

  private startRun(startLevel: number): void {
    playLog.started('mine');
    this.eatSandwich();
    this.stones.clear();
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
    this.revealPanel.close();
    this.summaryPanel.close();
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
      demonstratives: lessonStars(this.save.school, DEMONSTRATIVES_LESSON) > 0,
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
    this.revealPanel.close();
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

    this.lamp = lightLamp(round.timeLimitSeconds);

    const ore = oreForLevel(this.run.level, config);
    this.nextRockText.setText(
      isGoldenLevel(this.run.level, config)
        ? text('mine.nextRockGolden', { n: ore })
        : text('mine.nextRock', { n: ore }),
    );

    this.refreshStatus();
    this.layout();
    this.drawLamp();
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
    if (this.currentLayout === null) return;
    drawCracks(this.cracksGraphics, crackMarks(this.currentLayout, cracks));
  }

  private onRock(index: number): void {
    if (!this.canPlay()) return;
    this.peek.leave();
    this.answerRock(index, false);
  }

  /** Lampa zgasła: liczy się jak zła skała. */
  private onTimeout(): void {
    const wrong = this.run?.round?.rocks.findIndex((rock) => !rock.correct) ?? 0;
    this.answerRock(Math.max(0, wrong), true);
  }

  private answerRock(index: number, timedOut: boolean): void {
    const { run } = this;
    if (run === null || run.round === null) return;
    this.answering = true;
    this.setRocksEnabled(false);
    this.handleAnswer(answerMineRock(run, this.makeContext(), index), run.round, timedOut);
  }

  /** Lekcja Szkoły o tym, czego dotyczy pytanie; null, gdy to zwykłe słówko. */
  private grammarLessonFor(round: MineRound): string | null {
    if (round.demonstrative !== null) return DEMONSTRATIVES_LESSON;
    const sentence = this.sentences.find((item) => item.id === round.sentenceId);
    return sentence === undefined ? null : lessonForGrammar(sentence.grammar);
  }

  /** Numer stopnia słówka, od nowego do opanowanego. */
  private stageOf(wordId: string | null): number {
    return WORD_STAGES.indexOf(this.progress[wordId ?? '']?.stage ?? 'new');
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
    // Dobra odpowiedź, także na zdanie bez swojego słówka, liczy się do tygodnia (W-110).
    const beforeStage = this.stageOf(wordId);
    const words = wordId === null ? [] : [wordId];
    const noted = recordAnswers(
      { words: this.progress, days: this.save.days },
      { game: 'mine', [correct ? 'right' : 'wrong']: words, countsToday: correct },
    );
    this.progress = noted.words;
    if (wordId !== null) {
      const advanced = this.stageOf(wordId) > beforeStage;
      if (advanced && !this.advancedWordIds.includes(wordId)) this.advancedWordIds.push(wordId);
      if (!correct && !this.missedWordIds.includes(wordId)) this.missedWordIds.push(wordId);
    }
    // Postęp zapisujemy od razu po każdej odpowiedzi (W-96).
    this.save = { ...this.save, ...noted };
    writeSave(this.save);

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
      this.speakAfterHit(answerSpeech(answeredRound, result.correctLabel), () => {
        if (token !== this.revealToken) return;
        if (result.golden) {
          this.openStrike(answeredRound.level, () => this.goDeeper(result.run));
        } else {
          this.goDeeper(result.run);
        }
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
    const { display, sub, speech } = revealContent(answeredRound, result.correctLabel, this.sentences);
    this.revealPanel.open(timedOut ? text('mine.lampOut') : '', display, sub);
    this.layout();

    waitForWordPairReveal(this, speech, () => {
      if (!this.sys.isActive() || token !== this.revealToken) return;
      this.finishReveal(result);
    });
  }

  /** Po dobrej skale: nowy stan wyprawy, następne słowo i zjazd niżej. */
  private goDeeper(run: MineRun): void {
    this.elevatorButton.setEnabled(true);
    this.helpButton.setEnabled(true);
    this.run = run;
    this.showRound(run.round);
    // Zjazd niżej: obraz przesuwa się w górę w 300 ms, skały z napisami zostają (W-108).
    if (run.round !== null) this.backdrop.descend();
    // Czekuś zagaduje tylko wtedy, gdy nie gaśnie lampa (W-169).
    if (this.lamp === null && !this.tutorialOpen) this.peek.maybeShow();
  }

  /** Uderzenie w złotą żyłę po zgubę Czekusia; czeka na gracza bez limitu czasu (W-196). */
  private openStrike(level: number, onDone: () => void): void {
    this.phase = 'strike';
    this.strike = createStrike(level, MINE_DATA);
    this.strikeDone = onDone;
    this.inputReadyAt = inputReadyAt(this.time.now, NEW_ROUND_INPUT_DELAY_MS);
    this.strikePanel.open({
      level,
      rules: MINE_DATA.strike,
      dug: this.canDig() ? this.save.visitor.dug : null,
      hat: visitorHat(this.save.visitor),
    });
    this.layout();
  }

  /** Jedno dotknięcie zatrzymuje znacznik; pudło nic nie zabiera. */
  private hitVein(): void {
    if (this.strike === null || !isInputReady(this.time.now, this.inputReadyAt)) return;
    const rules = MINE_DATA.strike;
    const result = strikeResult(this.strike.position, rules);
    this.strike = null;
    const dig = digForVisitor(
      this.save,
      this.chapter,
      strikeDig(result, rules),
      rules.digToFind,
      this.rng,
    );
    // Zguba zostaje, nawet gdy strop się potem zawali.
    this.save = { ...this.save, visitor: dig.visitor };
    writeSave(this.save);
    const note = dig.found === null ? '' : this.nextFindNote();
    this.strikePanel.showResult(result, dig, note);

    if (result === 'miss') {
      playSfx(this, 'hitDull');
    } else {
      playSfx(this, 'hit');
      playSfx(this, dig.found === null ? 'correct' : 'special', HIT_FOLLOWUP_MS);
      const { x, y } = this.strikePanel.rockCenter();
      this.backdrop.smash(x, y, true);
    }

    const token = this.revealToken;
    const done = (): void => {
      if (!this.sys.isActive() || token !== this.revealToken) return;
      this.strikePanel.close();
      this.strikeDone?.();
    };
    if (dig.found === null) this.time.delayedCall(STRIKE_RESULT_MS, done);
    else {
      waitForWordPairReveal(this, dig.found.en, () => {
        const extraMs = (dig.again ? 0 : NEW_FIND_MS) + (note === '' ? 0 : STRIKE_NOTE_MS);
        this.time.delayedCall(extraMs, done);
      });
    }
  }

  /** Czy w tym zestawie da się teraz odkopać nową zgubę. */
  private canDig(): boolean {
    const goal = findGoal(this.save, this.chapter);
    return goal.find !== null && goal.words === 0;
  }

  /** Co zrobić, żeby znaleźć następną zgubę; puste, gdy wystarczy kopać dalej. */
  private nextFindNote(): string {
    const { find, words } = findGoal(this.save, this.chapter);
    if (find !== null) return words === 0 ? '' : text('mine.strike.locked', { n: words });
    const next = nextFindChapter(this.save.visitor, this.chapter);
    return next === null
      ? text('mine.strike.all')
      : text('mine.strike.next', { name: chapterName(next) });
  }

  private finishReveal(result: MineAnswerResult): void {
    if (result.collapsed) {
      this.revealPanel.close();
      this.phase = 'collapse';
      this.stones.drop(this.rng, () => {
        if (this.sys.isActive()) this.finishRun(true);
      });
      return;
    }
    this.showRound(result.run.round);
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

  /** Potwierdzony powrót windą z całą rudą. */
  private rideUp(): void {
    if (this.run === null) return;
    this.answering = true;
    this.setRocksEnabled(false);
    this.run = elevatorMineRun(this.run);
    this.finishRun(false);
  }

  private finishRun(collapsed: boolean): void {
    if (this.settled || this.run === null) return;
    this.settled = true;
    playLog.ended('mine');
    this.answering = true;
    this.phase = 'summary';
    this.collapsed = collapsed;
    cancelSpeechSafe();
    this.revealPanel.close();

    const settlement = settleMineRun(
      this.run,
      this.mine,
      chapterWords(this.chapter),
      this.progress,
      MINE_DATA,
    );
    this.settlement = settlement;
    this.setMine(settlement.mine);
    const bonus = payKeyBonus(this.save, this.chapter, 'mine', 'ore', settlement.oreBanked);
    this.save = bonus.save;
    const award = awardAchievements(
      { ...this.save, words: this.progress },
      localDateKey(new Date()),
    );
    this.save = award.save;
    writeSave(this.save);

    this.openSummary(bonus.amount);
    this.summaryPanel.showAward(award);
    // Czekuś tańczy po powrocie windą, a nie po zawale (W-175).
    if (!collapsed && this.run.deepestLevel > 0) {
      this.dance.maybeShow(award);
      serveMeal(this, 'mine', this.save, (save) => {
        this.save = save;
        writeSave(save);
      }, { isCovered: () => this.dance.isOpen() });
    }
  }

  private openSummary(keyBonus: number): void {
    const { run, settlement } = this;
    if (run === null || settlement === null) return;
    this.holdPanel();
    this.summaryPanel.open({
      lines: mineSummaryLines({
        collapsed: this.collapsed,
        reachedLevel: run.deepestLevel > 0 ? run.deepestLevel : null,
        oreBanked: settlement.oreBanked,
        keyBonus,
        newRecord: settlement.newRecord,
        medalLabel: text(`menu.medal.${settlement.medal}`),
        goldWordsMissing: settlement.goldWordsMissing,
      }),
      stages: countWordStages(this.progress, chapterWords(this.chapter)),
      advanced: wordPairs(this.advancedWordIds, this.words),
      review: wordPairs(this.missedWordIds, this.words),
    });
    this.refreshWorkshopButtons();
    this.layout();
  }

  private playAgain(): void {
    if (this.canUsePanel()) this.startRun(this.run?.startLevel ?? 1);
  }

  private backToMenu(): void {
    if (this.canUsePanel()) this.scene.start('Menu');
  }

  /** Otwiera warsztat z okienka przystanków albo z podsumowania (W-111). */
  private openWorkshop(): void {
    if (!this.canUsePanel()) return;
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
    this.holdPanel();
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
    const canBuy = canBuyAnyUpgrade(
      MINE_DATA,
      this.mine.upgrades,
      this.mine.ore,
      this.masteredWords(),
    );
    this.startPanel.setCanBuy(canBuy);
    this.summaryPanel.setCanBuy(canBuy);
  }

  private setRocksEnabled(enabled: boolean): void {
    for (const rock of this.rockViews) rock.setEnabled(enabled);
  }

  /** Wszystko, czego gracz może dotknąć w czasie wyprawy. */
  private setControlsEnabled(enabled: boolean): void {
    this.setRocksEnabled(enabled);
    for (const button of [this.elevatorButton, this.muteButton, this.helpButton]) {
      button.setEnabled(enabled);
    }
  }

  private toggleMute(): void {
    if (this.tutorialOpen || this.liftConfirm.isOpen()) return;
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
    if (this.currentLayout === null) return;
    drawLampBar(this.lampGraphics, this.currentLayout.lamp, this.lamp, this.time.now);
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
    placeButton(this.muteButton, l.mute);
    placeButton(this.helpButton, l.help);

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
    placeButton(this.elevatorButton, l.elevator);

    this.drawCracks(this.run?.cracks ?? 0);
    this.drawLamp();

    this.revealPanel.layout(width, height);
    this.strikePanel.layout(width, height);
    this.summaryPanel.layout(width, height, insets);
    this.startPanel.layout(width, height, insets);
    this.liftConfirm.layout(Math.round(width / 2), width, height);
    this.layoutTutorial(width, height);
    this.layoutWorkshop(width, height);
  }

  private layoutTutorial(width: number, height: number): void {
    if (!this.tutorialOpen) return;
    this.tutorial.layout(width, height, readSafeAreaInsets());
  }

  private layoutWorkshop(width: number, height: number): void {
    if (!this.workshopOpen) return;
    this.workshop.layout(width, height, readSafeAreaInsets());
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
