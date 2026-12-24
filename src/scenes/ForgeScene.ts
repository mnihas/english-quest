import Phaser from 'phaser';
import { awardAchievements, withAchievementFlag } from '../systems/achievements';
import {
  createForgeRound,
  createQuench,
  coolRound,
  finishedSentence,
  heatStep,
  isClean,
  isHot,
  isRoundDone,
  pickForgeSentences,
  quenchSentence,
  reheatRound,
  tapTile,
  type ForgeRound,
  type QuenchRound,
} from '../systems/forge';
import {
  FACTION_ORDER,
  buyForgeUpgrade,
  cardQuality,
  forgeOffer,
  forgeUpgradeValue,
  putOnRack,
  raiseQuality,
  recordSentence,
  takeFromRack,
  type CardQuality,
  type ForgeSave,
  type ForgeUpgradeId,
} from '../systems/forgeAlbum';
import { layoutForgeFrame } from '../systems/forgeLayout';
import {
  ALL_WORDS,
  FORGE_DATA,
  forgeSentencesUpToChapter,
  sentencesUpToChapter,
} from '../systems/gameData';
import {
  AFTER_SPEECH_PAUSE_MS,
  HIT_FOLLOWUP_MS,
  HIT_SPEECH_DELAY_MS,
  NEW_ROUND_INPUT_DELAY_MS,
  OVERLAY_INPUT_DELAY_MS,
  inputReadyAt,
  isInputReady,
} from '../systems/mineTiming';
import { createRng, type Rng } from '../systems/rng';
import { loadSave, writeSave, type SaveData } from '../systems/save';
import { getChapter } from '../systems/settings';
import { isMuted, toggleMuted } from '../systems/sfx';
import { cancelSpeech, isSpeechSupported } from '../systems/speech';
import { addRightAnswer } from '../systems/stats';
import type { DeckCard, ForgeQualityData, ForgeSentence, SentenceForm } from '../systems/types';
import { countMasteredWords, localDateKey, recordWordAnswer } from '../systems/wordStages';
import { AchievementBanner, BANNER_HEIGHT } from '../ui/achievementBanner';
import { ExitConfirm } from '../ui/exitConfirm';
import { drawForgeAlbum, forgeCardById } from '../ui/forgeAlbumView';
import { ForgeBackdrop } from '../ui/forgeBackdrop';
import { drawForgeResult, type ForgeResult } from '../ui/forgeResultView';
import { ForgeTutorial } from '../ui/forgeTutorial';
import {
  drawForgeQuench,
  drawForgeWork,
  type ForgeEffects,
  type ForgeWorkHandlers,
  type ForgeWorkHeader,
} from '../ui/forgeWorkView';
import { ForgeWorkshop } from '../ui/forgeWorkshop';
import { readSafeAreaInsets } from '../ui/safeArea';
import { playSfx } from '../ui/sfxPlayer';
import { Sketch } from '../ui/sketch';
import { speakThen } from '../ui/speakThen';
import { updateTextResolution } from '../ui/textResolution';
import { waitForWordPairReveal } from '../ui/wordPairReveal';

const BACKGROUND = 0x1a1220;
/** Bez głosu gotowe zdanie i tak zostaje na chwilę na ekranie. */
const SILENT_VIEW_MS = 1100;
/** Podmuch miecha gra, zanim gra zacznie czytać zdanie. */
const BELLOWS_SPEECH_DELAY_MS = 500;
const QUENCH_SPEECH_DELAY_MS = 600;
const NO_EFFECTS: ForgeEffects = { swing: false, sparks: false, shakeTile: null };

/** Jedno kucie: pięć zdań i hartowanie. */
interface Forging {
  readonly card: DeckCard;
  readonly before: CardQuality;
  readonly target: ForgeQualityData;
  readonly form: SentenceForm;
  readonly sentences: readonly ForgeSentence[];
  readonly quench: QuenchRound;
  readonly results: boolean[];
  round: ForgeRound;
  bellowsLeft: number;
  glow: boolean;
  slagNote: boolean;
  chosen: number | null;
}

type Phase = 'album' | 'forging' | 'quench' | 'result';

/**
 * Mini gra Kuźnia (W-101): album kart, kucie zdań, hartowanie i wynik.
 * Zasady liczą `systems/forge.ts` i `systems/forgeAlbum.ts`, a widoki rysują
 * `ui/forge*.ts`. Po każdej zmianie ekran rysuje się od nowa w najbliższej
 * klatce; w czasie stygnięcia odświeża się tylko pasek ciepła.
 */
export class ForgeScene extends Phaser.Scene {
  private save!: SaveData;
  private rng!: Rng;
  private phase: Phase = 'album';
  private selectedId = '';
  private forging: Forging | null = null;
  private result: ForgeResult | null = null;

  private backdrop!: ForgeBackdrop;
  private view!: Phaser.GameObjects.Container;
  private tutorial!: ForgeTutorial;
  private workshop!: ForgeWorkshop;
  private exitConfirm!: ExitConfirm;
  private achievementBanner!: AchievementBanner;

  private dirty = true;
  private effects: ForgeEffects = NO_EFFECTS;
  private updateHeat: ((heat: number) => void) | null = null;
  /** Gra czyta albo pokazuje wynik zdania: dotknięcia i czas stoją. */
  private busy = false;
  /** Pierwsze kucie w życiu: żelazo stygnie dopiero od pierwszej płytki (W-124). */
  private heatRunning = false;
  private readyAt = 0;
  /** Numer kucia: spóźniona mowa z przerwanego kucia nic nie zmienia. */
  private token = 0;
  /** Krok, który czeka na zamknięcie okienka. */
  private waiting: (() => void) | null = null;

  constructor() {
    super('Forge');
  }

  create(): void {
    this.cameras.main.setBackgroundColor(BACKGROUND);
    this.save = loadSave();
    this.rng = createRng(Date.now() >>> 0);
    this.phase = 'album';
    this.forging = null;
    this.result = null;
    this.busy = false;
    this.waiting = null;
    this.effects = NO_EFFECTS;
    this.updateHeat = null;
    this.token += 1;
    this.selectedId = this.firstCard();
    this.readyAt = inputReadyAt(this.time.now, NEW_ROUND_INPUT_DELAY_MS);

    this.backdrop = new ForgeBackdrop(this);
    this.view = this.add.container(0, 0).setDepth(10);
    this.tutorial = new ForgeTutorial(this, () => this.closeTutorial());
    this.workshop = new ForgeWorkshop(this, {
      getForge: () => this.save.forge,
      getOre: () => this.save.mine.ore,
      getMasteredWords: () => this.masteredWords(),
      onBuy: (id) => this.buyUpgrade(id),
      onClose: () => this.closeWorkshop(),
    });
    this.achievementBanner = new AchievementBanner(this);
    this.exitConfirm = new ExitConfirm(this, {
      texts: {
        title: 'forge.exit.title',
        body: 'forge.exit.body',
        stay: 'forge.exit.stay',
        leave: 'forge.exit.leave',
      },
      canOpen: () => this.isWorking() && !this.isOverlayOpen(),
      onLeave: () => {
        this.exitConfirm.close();
        this.showAlbum();
      },
      onClose: () => this.resume(),
    });

    this.redraw();
    this.scale.on(Phaser.Scale.Events.RESIZE, this.redraw, this);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.scale.off(Phaser.Scale.Events.RESIZE, this.redraw, this);
      cancelSpeech();
    });
  }

  override update(_time: number, delta: number): void {
    this.cool(delta);
    if (this.dirty) this.redraw();
  }

  // --- Stan ---

  private isWorking(): boolean {
    return this.phase === 'forging' || this.phase === 'quench';
  }

  private isOverlayOpen(): boolean {
    return this.tutorial.isOpen() || this.workshop.isOpen() || this.exitConfirm.isOpen();
  }

  private canTap(): boolean {
    return !this.busy && !this.isOverlayOpen() && isInputReady(this.time.now, this.readyAt);
  }

  private masteredWords(): number {
    return countMasteredWords(this.save.words, ALL_WORDS);
  }

  private setSave(change: Partial<SaveData>): void {
    this.save = { ...this.save, ...change };
    writeSave(this.save);
    this.dirty = true;
  }

  private offerFor(cardId: string): ReturnType<typeof forgeOffer> {
    return forgeOffer(
      this.save.forge,
      FORGE_DATA,
      cardId,
      this.save.mine.ore,
      this.masteredWords(),
    );
  }

  /** Karta wybrana na start: pierwsza odkryta i jeszcze niewykuta, a potem dowolna do poprawy. */
  private firstCard(): string {
    const ids = FACTION_ORDER.flatMap((faction) => FORGE_DATA.albumOrder[faction]);
    const open = ids.filter((id) => {
      const { blockedBy } = this.offerFor(id);
      return blockedBy !== 'hidden' && blockedBy !== 'max';
    });
    return open.find((id) => cardQuality(this.save.forge, id) === 0) ?? open[0] ?? ids[0]!;
  }

  // --- Album ---

  private showAlbum(): void {
    this.achievementBanner.hide();
    this.token += 1;
    cancelSpeech();
    this.phase = 'album';
    this.forging = null;
    this.result = null;
    this.busy = false;
    this.waiting = null;
    this.readyAt = inputReadyAt(this.time.now, NEW_ROUND_INPUT_DELAY_MS);
    this.dirty = true;
  }

  private changeRack(next: ForgeSave): void {
    if (!this.canTap()) return;
    playSfx(this, next === this.save.forge ? 'hitDull' : 'hit');
    this.setSave({ forge: next });
  }

  private buyUpgrade(id: ForgeUpgradeId): boolean {
    const bought = buyForgeUpgrade(
      this.save.forge,
      FORGE_DATA,
      id,
      this.save.mine.ore,
      this.masteredWords(),
    );
    if (!bought.purchased) return false;
    this.setSave({ forge: bought.save, mine: { ...this.save.mine, ore: bought.ore } });
    return true;
  }

  // --- Okienka ---

  private openWorkshop(): void {
    if (!this.canTap()) return;
    this.workshop.open();
    this.dirty = true;
  }

  private closeWorkshop(): void {
    this.workshop.close();
    this.resume();
  }

  private openTutorial(): void {
    if (this.isOverlayOpen()) return;
    this.tutorial.open();
    this.dirty = true;
  }

  private closeTutorial(): void {
    this.tutorial.close();
    if (this.isWorking() && !this.save.forgeTutorialSeen) this.setSave({ forgeTutorialSeen: true });
    this.resume();
  }

  /** Po zamknięciu okienka: chwila bez dotyku i krok, który na nie czekał. */
  private resume(): void {
    this.readyAt = inputReadyAt(this.time.now, OVERLAY_INPUT_DELAY_MS);
    this.dirty = true;
    const step = this.waiting;
    this.waiting = null;
    step?.();
  }

  /** Następny krok po mowie; nieaktualne kucie go gubi, otwarte okienko odkłada. */
  private later(step: () => void): () => void {
    const { token } = this;
    return () => {
      if (token !== this.token) return;
      if (this.isOverlayOpen()) this.waiting = step;
      else step();
    };
  }

  // --- Kucie ---

  private startForging(cardId: string): void {
    const offer = this.offerFor(cardId);
    if (offer.blockedBy !== null || offer.next === null) return;
    const card = forgeCardById(cardId);
    const form = FORGE_DATA.forms[card.faction];
    const chapter = getChapter();
    const sentences = pickForgeSentences({
      sentences: forgeSentencesUpToChapter(chapter),
      form,
      chapter,
      retry: this.save.forge.retry,
      recent: this.save.forge.recent,
      config: FORGE_DATA,
      rng: this.rng,
    });
    this.token += 1;
    this.achievementBanner.hide();
    this.selectedId = cardId;
    this.result = null;
    this.busy = false;
    this.waiting = null;
    this.forging = {
      card,
      before: offer.current,
      target: offer.next,
      form,
      sentences,
      quench: createQuench(sentencesUpToChapter(chapter), chapter, this.rng),
      results: [],
      round: this.makeRound(sentences[0]!, offer.next),
      bellowsLeft: forgeUpgradeValue(FORGE_DATA, 'bellows', this.save.forge.upgrades.bellows),
      glow: false,
      slagNote: false,
      chosen: null,
    };
    this.phase = 'forging';
    this.heatRunning = this.save.forgeTutorialSeen;
    this.readyAt = inputReadyAt(this.time.now, NEW_ROUND_INPUT_DELAY_MS);
    this.dirty = true;
    if (!this.save.forgeTutorialSeen) this.openTutorial();
  }

  private makeRound(sentence: ForgeSentence, target: ForgeQualityData): ForgeRound {
    const percent = forgeUpgradeValue(FORGE_DATA, 'hearth', this.save.forge.upgrades.hearth);
    return createForgeRound(sentence, target, percent, this.rng);
  }

  private cool(delta: number): void {
    const { forging } = this;
    if (forging === null || this.phase !== 'forging' || !this.heatRunning || !this.canTap()) return;
    if (document.hidden) return;
    // Po powrocie z tła przeglądarka potrafi podać ogromne delta, liczymy najwyżej 100 ms.
    const before = forging.round.heat;
    forging.round = coolRound(forging.round, Math.min(Math.max(0, delta), 100));
    if (heatStep(before) !== heatStep(forging.round.heat)) this.dirty = true;
    this.updateHeat?.(forging.round.heat);
  }

  private onTile(index: number): void {
    const { forging } = this;
    if (forging === null || this.phase !== 'forging' || !this.canTap()) return;
    const tapped = tapTile(forging.round, index, FORGE_DATA);
    if (tapped.result === 'ignored') return;
    this.heatRunning = true;
    forging.round = tapped.round;
    forging.slagNote = tapped.result === 'slag';
    this.dirty = true;
    if (tapped.result !== 'hit') {
      playSfx(this, 'hitDull');
      this.effects = { swing: true, sparks: false, shakeTile: index };
      return;
    }
    forging.glow = false;
    playSfx(this, 'hit');
    this.effects = { swing: true, sparks: true, shakeTile: null };
    if (isRoundDone(forging.round)) this.finishSentence(forging);
  }

  /** Miech czyta całe zdanie i rozgrzewa żelazo; bez głosu świeci dobra płytka (W-124). */
  private useBellows(): void {
    const { forging } = this;
    if (forging === null || this.phase !== 'forging' || !this.canTap()) return;
    if (forging.bellowsLeft <= 0) return;
    forging.bellowsLeft -= 1;
    this.busy = true;
    this.dirty = true;
    playSfx(this, 'bellows');
    const silent = isMuted() || !isSpeechSupported();
    const reheat = this.later(() => {
      forging.round = reheatRound(forging.round);
      forging.glow = silent;
      this.busy = false;
      this.dirty = true;
    });
    this.time.delayedCall(BELLOWS_SPEECH_DELAY_MS, () =>
      speakThen(this, forging.round.sentence.en, reheat),
    );
  }

  private finishSentence(forging: Forging): void {
    const { round } = forging;
    const hot = isHot(round);
    const today = localDateKey(new Date());
    this.busy = true;
    forging.results.push(hot);
    forging.slagNote = false;
    let { words } = this.save;
    if (isClean(round)) {
      for (const id of round.sentence.words) {
        words = recordWordAnswer(words, id, true, 'forge', today);
      }
    }
    this.setSave({
      words,
      forge: recordSentence(this.save.forge, FORGE_DATA, round.sentence.id, hot),
      days: hot ? addRightAnswer(this.save.days, today) : this.save.days,
    });
    if (hot) playSfx(this, 'stars', HIT_FOLLOWUP_MS);
    this.speakAnd(finishedSentence(round), HIT_SPEECH_DELAY_MS, () => this.nextStep(forging));
  }

  /** Czyta zdanie do końca, a bez głosu zostawia je na ekranie na chwilę. */
  private speakAnd(english: string, delayMs: number, onDone: () => void): void {
    const step = this.later(onDone);
    const silent = isMuted() || !isSpeechSupported();
    const { token } = this;
    this.time.delayedCall(delayMs, () => {
      if (token !== this.token) return;
      speakThen(this, english, () => {
        this.time.delayedCall(silent ? SILENT_VIEW_MS : AFTER_SPEECH_PAUSE_MS, step);
      });
    });
  }

  private nextStep(forging: Forging): void {
    const next = forging.sentences[forging.results.length];
    if (next === undefined) {
      this.phase = 'quench';
    } else {
      forging.round = this.makeRound(next, forging.target);
      forging.glow = false;
    }
    this.busy = false;
    this.readyAt = inputReadyAt(this.time.now, NEW_ROUND_INPUT_DELAY_MS);
    this.dirty = true;
  }

  private onQuenchAnswer(index: number): void {
    const { forging } = this;
    if (forging === null || this.phase !== 'quench' || !this.canTap()) return;
    const { quench } = forging;
    const right = quench.answers[index] === quench.sentence.answer;
    this.busy = true;
    forging.chosen = index;
    forging.results.push(right);
    this.effects = { ...NO_EFFECTS, swing: true };
    this.dirty = true;
    const finish = (): void => this.finishForging(forging);
    if (right) {
      this.setSave({ days: addRightAnswer(this.save.days, localDateKey(new Date())) });
      playSfx(this, 'quench');
      this.speakAnd(quenchSentence(quench), QUENCH_SPEECH_DELAY_MS, finish);
    } else {
      playSfx(this, 'wrong');
      waitForWordPairReveal(this, quenchSentence(quench), this.later(finish));
    }
  }

  /** Rudę zabiera dopiero udane kucie (W-101). */
  private finishForging(forging: Forging): void {
    const { card, target, results, sentences } = forging;
    const hot = results.filter(Boolean).length;
    const success = hot >= target.hotNeeded;
    if (success) {
      this.setSave({
        forge: raiseQuality(this.save.forge, card.id),
        mine: { ...this.save.mine, ore: this.save.mine.ore - target.cost },
      });
    }
    const earnedSave = hot === results.length ? withAchievementFlag(this.save, 'allHot') : this.save;
    const award = awardAchievements(earnedSave, localDateKey(new Date()));
    this.setSave(award.save);
    this.achievementBanner.show(award);
    playSfx(this, success ? 'win' : 'hitDull');
    this.result = {
      success,
      card,
      before: forging.before,
      target,
      hot,
      steps: results.length,
      oreLeft: this.save.mine.ore,
      retry: sentences.filter((_, index) => results[index] === false).map((item) => item.en),
      canContinue: this.offerFor(card.id).blockedBy === null,
    };
    this.phase = 'result';
    this.busy = false;
    this.readyAt = inputReadyAt(this.time.now, OVERLAY_INPUT_DELAY_MS);
    this.dirty = true;
  }

  // --- Rysowanie ---

  private redraw(): void {
    this.dirty = false;
    const { width, height } = this.scale;
    const insets = readSafeAreaInsets();
    updateTextResolution(this);
    const frame = layoutForgeFrame(width, height, insets);
    const shade = this.phase === 'album' ? 0.72 : this.phase === 'result' ? 0.6 : 0;
    this.backdrop.layout(width, height, frame.centerX, shade);

    for (const child of this.view.list) this.tweens.killTweensOf(child);
    this.view.removeAll(true);
    this.updateHeat = null;
    const sketch = new Sketch(this, this.view);
    const { effects } = this;
    this.effects = NO_EFFECTS;

    if (this.phase === 'result' && this.result !== null) {
      const { result } = this;
      drawForgeResult(sketch, frame, result, {
        onAgain: () => {
          if (this.canTap()) this.startForging(result.card.id);
        },
        onAlbum: () => {
          if (this.canTap()) this.showAlbum();
        },
      });
    } else if (this.forging !== null && this.isWorking()) {
      this.drawWork(sketch, frame, this.forging, effects);
    } else {
      this.drawAlbum(sketch, frame);
    }

    // Obok karty, nad przyciskami wyniku kucia.
    this.achievementBanner.setPosition(
      frame.centerX + 112,
      frame.middleTop + 398 - BANNER_HEIGHT,
    );
    this.tutorial.layout(width, height, insets);
    this.workshop.layout(width, height, insets);
    this.exitConfirm.layout(Math.round(width / 2), width, height);
  }

  private drawAlbum(sketch: Sketch, frame: ReturnType<typeof layoutForgeFrame>): void {
    drawForgeAlbum(
      sketch,
      frame,
      {
        forge: this.save.forge,
        ore: this.save.mine.ore,
        masteredWords: this.masteredWords(),
        selectedId: this.selectedId,
      },
      {
        onExit: () => {
          if (this.canTap()) this.scene.start('Menu');
        },
        onHelp: () => {
          if (this.canTap()) this.openTutorial();
        },
        onWorkshop: () => this.openWorkshop(),
        onSelect: (cardId) => {
          if (!this.canTap()) return;
          this.selectedId = cardId;
          this.dirty = true;
        },
        onForge: () => {
          if (this.canTap()) this.startForging(this.selectedId);
        },
        onPutOnRack: () =>
          this.changeRack(putOnRack(this.save.forge, FORGE_DATA, this.selectedId)),
        onTakeFromRack: (cardId) => this.changeRack(takeFromRack(this.save.forge, cardId)),
      },
    );
  }

  private drawWork(
    sketch: Sketch,
    frame: ReturnType<typeof layoutForgeFrame>,
    forging: Forging,
    effects: ForgeEffects,
  ): void {
    const header: ForgeWorkHeader = {
      card: forging.card,
      target: forging.target,
      results: forging.results,
      steps: forging.sentences.length + 1,
      muted: isMuted(),
    };
    const handlers: ForgeWorkHandlers = {
      onExit: () => {
        this.exitConfirm.open();
      },
      onHelp: () => {
        if (this.canTap()) this.openTutorial();
      },
      onMute: () => {
        if (this.isOverlayOpen()) return;
        if (toggleMuted()) cancelSpeech();
        this.dirty = true;
      },
    };
    if (this.phase === 'quench') {
      drawForgeQuench(
        sketch,
        frame,
        { header, quench: forging.quench, chosen: forging.chosen },
        { ...handlers, onAnswer: (index) => this.onQuenchAnswer(index) },
        effects.swing,
      );
      return;
    }
    const bellowsLevel = this.save.forge.upgrades.bellows;
    this.updateHeat = drawForgeWork(
      sketch,
      frame,
      {
        header,
        form: forging.form,
        round: forging.round,
        bellowsLeft: forging.bellowsLeft,
        bellowsAll: forgeUpgradeValue(FORGE_DATA, 'bellows', bellowsLevel),
        bellowsLevel,
        glow: forging.glow || forging.round.missesHere >= FORGE_DATA.mistakesToHint,
        slagNote: forging.slagNote,
        busy: this.busy,
      },
      {
        ...handlers,
        onTile: (index) => this.onTile(index),
        onBellows: () => this.useBellows(),
      },
      effects,
    );
  }
}
