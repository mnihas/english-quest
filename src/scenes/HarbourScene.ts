import Phaser from 'phaser';
import { awardAchievements } from '../systems/achievements';
import {
  bottleSpeech,
  createBottle,
  createHarbourRound,
  createReel,
  createTrip,
  drawFishSize,
  drawShoal,
  finishCast,
  isBottleDue,
  isTripOver,
  reelOutcome,
  stepReel,
  tapBottle,
  type BottleRound,
  type HarbourContext,
  type HarbourRound,
  type HarbourTrip,
  type ReelState,
} from '../systems/harbour';
import type { FishSpecies, HarbourMeal, HarbourUpgradeId, HarbourZone } from '../systems/harbourData';
import { SEA_LEVEL } from '../systems/harbourLayout';
import {
  addCatch,
  albumFish,
  basketCount,
  buyHarbourUpgrade,
  canCook,
  cookMeal,
  harbourUpgradeValue,
  sellBasket,
} from '../systems/harbourSave';
import { ALL_WORDS, HARBOUR_DATA, HARBOUR_SENTENCES, wordsUpToChapter } from '../systems/gameData';
import { layoutGameFrame, type GameFrame } from '../systems/gameFrame';
import {
  HIT_SPEECH_DELAY_MS,
  NEW_ROUND_INPUT_DELAY_MS,
  OVERLAY_INPUT_DELAY_MS,
  inputReadyAt,
  isInputReady,
} from '../systems/timing';
import { createRng, type Rng } from '../systems/rng';
import { loadSave, writeSave, type SaveData } from '../systems/save';
import { getChapter } from '../systems/settings';
import { isMuted, toggleMuted } from '../systems/sfx';
import {
  WORD_RATE_NORMAL,
  WORD_RATE_SLOW,
  cancelSpeech,
  isSpeechSupported,
  speakEnglish,
} from '../systems/speech';
import { addRightAnswer } from '../systems/stats';
import { countMasteredWords, localDateKey, recordWordAnswer } from '../systems/wordStages';
import { AchievementBanner } from '../ui/achievementBanner';
import { ExitConfirm } from '../ui/exitConfirm';
import { HarbourBackdrop, type LineEnd } from '../ui/harbourBackdrop';
import { drawFishAlbum, drawPier } from '../ui/harbourPierView';
import { HarbourShed } from '../ui/harbourShed';
import {
  drawBottle,
  drawCastResult,
  drawChoose,
  drawListen,
  drawReel,
  drawTripHeader,
  reelFishPlace,
  type CastResult,
} from '../ui/harbourTripViews';
import { HarbourTutorial } from '../ui/harbourTutorial';
import { readSafeAreaInsets } from '../ui/safeArea';
import { playSfx } from '../ui/sfxPlayer';
import { Sketch } from '../ui/sketch';
import { speakThen } from '../ui/speakThen';
import { updateTextResolution } from '../ui/textResolution';
import { Visitor } from '../ui/visitor';
import { waitForWordPairReveal } from '../ui/wordPairReveal';

const BACKGROUND = 0x153f64;
/** Środek Czekusia przy szopie, obok panelu pomostu (W-167). */
const VISITOR_X = 40;
/** Najpierw plusk spławika, potem głos ryby. */
const SPLASH_SPEECH_DELAY_MS = 350;
/** Gdy głos nie ruszy w tym czasie, gra pokazuje napis (np. brak głosu w telefonie). */
const VOICE_START_LIMIT_MS = 1800;
/** Pętla przeglądarki po powrocie z tła potrafi podać ogromne delta. */
const MAX_DELTA_MS = 50;

/** Ryba na haczyku i jej słowo. */
interface Hook {
  readonly round: HarbourRound;
  /** Ryby przy odpowiedziach, w tej samej kolejności. */
  readonly shoal: readonly FishSpecies[];
  /** Czy gracz słuchał jeszcze raz: mniejsze pole i mniejsza ryba. */
  repeated: boolean;
}

/** Ekrany przystani; na pomoście i w albumie wyprawa nie trwa. */
type Phase = 'pier' | 'album' | 'choose' | 'listen' | 'reel' | 'result' | 'bottle';

/**
 * Mini gra Przystań (W-99): łowienie ze słuchu, hol, album i kosz z rybami.
 * Zasady liczą `systems/harbour.ts` i `systems/harbourSave.ts`, a widoki rysują
 * `ui/harbour*.ts`. Po zmianie stanu ekran rysuje się od nowa w najbliższej
 * klatce; ruch wody, ryb i holu odświeża funkcja `animate`.
 */
export class HarbourScene extends Phaser.Scene {
  private save!: SaveData;
  private rng!: Rng;
  private phase: Phase = 'pier';
  private trip!: HarbourTrip;
  private lastTrip: HarbourTrip | null = null;
  private hook: Hook | null = null;
  private fish: FishSpecies | null = null;
  private reel: ReelState | null = null;
  private result: CastResult | null = null;
  private bottle: BottleRound | null = null;
  private selectedFish = '';
  /** Bez głosu angielski tekst jest napisany na ekranie. */
  private written = false;

  private frame!: GameFrame;
  private backdrop!: HarbourBackdrop;
  private visitor: Visitor | null = null;
  /** Dotknięty podczas wyprawy odzywa się dopiero po powrocie na pomost. */
  private visitorWaits = false;
  private view!: Phaser.GameObjects.Container;
  private tutorial!: HarbourTutorial;
  private shed!: HarbourShed;
  private exitConfirm!: ExitConfirm;
  private achievementBanner!: AchievementBanner;
  private spaceKey: Phaser.Input.Keyboard.Key | null = null;

  private dirty = true;
  private animate: ((timeMs: number) => void) | null = null;
  /** Gra czyta parę słów: przycisk „Dalej” jeszcze czeka. */
  private busy = false;
  private readyAt = 0;
  /** Numer rzutu: spóźniona mowa z poprzedniego nic nie zmienia. */
  private token = 0;

  constructor() {
    super('Harbour');
  }

  create(): void {
    this.cameras.main.setBackgroundColor(BACKGROUND);
    this.save = loadSave();
    this.rng = createRng(Date.now() >>> 0);
    this.phase = 'pier';
    this.trip = createTrip(this.castCount(), this.rng);
    this.lastTrip = null;
    this.clearCast();
    this.bottle = null;
    this.written = false;
    this.animate = null;
    this.selectedFish = albumFish(HARBOUR_DATA)[0]!.id;
    this.readyAt = inputReadyAt(this.time.now, NEW_ROUND_INPUT_DELAY_MS);

    this.backdrop = new HarbourBackdrop(this);
    this.visitorWaits = false;
    this.visitor = Visitor.maybe(this, {
      place: 'harbour',
      depth: 5,
      // Nad głową jest przycisk powrotu.
      bubbleSide: 'right',
      canTalk: () => !this.isFishing() && !this.isOverlayOpen(),
      onMissed: () => {
        this.visitorWaits = this.isFishing();
      },
      getSave: () => this.save,
      setSave: (save) => this.setSave(save),
    });
    this.view = this.add.container(0, 0).setDepth(10);
    this.tutorial = new HarbourTutorial(this, () => this.closeTutorial());
    this.shed = new HarbourShed(this, {
      getHarbour: () => this.save.harbour,
      getCoins: () => this.save.coins,
      getMasteredWords: () => this.masteredWords(),
      onBuy: (id) => this.buyUpgrade(id),
      onClose: () => {
        this.shed.close();
        this.resume();
      },
    });
    this.achievementBanner = new AchievementBanner(this);
    this.exitConfirm = new ExitConfirm(this, {
      texts: {
        title: 'harbour.exit.title',
        body: 'harbour.exit.body',
        stay: 'harbour.exit.stay',
        leave: 'harbour.exit.leave',
      },
      canOpen: () => this.isFishing() && !this.isOverlayOpen(),
      onLeave: () => {
        this.exitConfirm.close();
        this.showPier(null);
      },
      onClose: () => this.resume(),
    });
    this.spaceKey = this.input.keyboard?.addKey(Phaser.Input.Keyboard.KeyCodes.SPACE) ?? null;

    this.redraw();
    this.scale.on(Phaser.Scale.Events.RESIZE, this.redraw, this);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.scale.off(Phaser.Scale.Events.RESIZE, this.redraw, this);
      cancelSpeech();
    });
  }

  override update(time: number, delta: number): void {
    this.pullReel(delta);
    if (this.dirty) this.redraw();
    this.backdrop.update(time, this.lineEnd(time));
    this.animate?.(time);
  }

  // --- Stan ---

  private isFishing(): boolean {
    return this.phase !== 'pier' && this.phase !== 'album';
  }

  private isOverlayOpen(): boolean {
    return this.tutorial.isOpen() || this.shed.isOpen() || this.exitConfirm.isOpen();
  }

  private canTap(): boolean {
    return !this.isOverlayOpen() && isInputReady(this.time.now, this.readyAt);
  }

  private masteredWords(): number {
    return countMasteredWords(this.save.words, ALL_WORDS);
  }

  private castCount(): number {
    return harbourUpgradeValue(HARBOUR_DATA, 'bait', this.save.harbour.upgrades.bait);
  }

  private setSave(change: Partial<SaveData>): void {
    this.save = { ...this.save, ...change };
    writeSave(this.save);
    this.dirty = true;
  }

  private setPhase(phase: Phase): void {
    this.phase = phase;
    this.readyAt = inputReadyAt(this.time.now, NEW_ROUND_INPUT_DELAY_MS);
    this.dirty = true;
  }

  private clearCast(): void {
    this.hook = null;
    this.fish = null;
    this.reel = null;
    this.result = null;
    this.busy = false;
  }

  private context(): HarbourContext {
    const chapter = getChapter();
    return {
      config: HARBOUR_DATA,
      chapter,
      words: wordsUpToChapter(chapter),
      sentences: HARBOUR_SENTENCES,
      progress: this.save.words,
      rng: this.rng,
    };
  }

  // --- Pomost ---

  /** Wraca na pomost; `finished` to wyprawa do podsumowania. */
  private showPier(finished: HarbourTrip | null): void {
    this.token += 1;
    cancelSpeech();
    this.lastTrip = finished;
    this.clearCast();
    this.bottle = null;
    this.setPhase('pier');
    if (this.visitorWaits) this.visitor?.talk();
    this.visitorWaits = false;
  }

  private startTrip(): void {
    this.token += 1;
    this.visitor?.hideBubble();
    this.achievementBanner.hide();
    this.trip = createTrip(this.castCount(), this.rng);
    this.clearCast();
    this.bottle = null;
    this.setPhase('choose');
    if (!this.save.harbourTutorialSeen) this.openTutorial();
  }

  private sell(): void {
    const sold = sellBasket(this.save.harbour, HARBOUR_DATA);
    if (sold.coins === 0) return;
    playSfx(this, 'correct');
    this.setSave({ harbour: sold.save, coins: this.save.coins + sold.coins });
  }

  private cook(meal: HarbourMeal): void {
    if (!canCook(this.save.harbour, HARBOUR_DATA, meal)) return;
    playSfx(this, 'quench');
    this.setSave({ harbour: cookMeal(this.save.harbour, HARBOUR_DATA, meal) });
  }

  private buyUpgrade(id: HarbourUpgradeId): boolean {
    const bought = buyHarbourUpgrade(
      this.save.harbour,
      HARBOUR_DATA,
      id,
      this.save.coins,
      this.masteredWords(),
    );
    if (bought.purchased) this.setSave({ harbour: bought.save, coins: bought.coins });
    return bought.purchased;
  }

  private selectFish(id: string): void {
    this.selectedFish = id;
    this.dirty = true;
    const species = HARBOUR_DATA.fish.find((fish) => fish.id === id);
    if (species !== undefined && this.save.harbour.album[id] !== undefined && !isMuted()) {
      speakEnglish(species.en);
    }
  }

  // --- Okienka ---

  private openTutorial(): void {
    if (this.isOverlayOpen()) return;
    cancelSpeech();
    this.tutorial.open();
    this.dirty = true;
  }

  private closeTutorial(): void {
    this.tutorial.close();
    if (!this.save.harbourTutorialSeen) this.setSave({ harbourTutorialSeen: true });
    this.resume();
  }

  private openShed(): void {
    this.achievementBanner.hide();
    this.shed.open();
    this.dirty = true;
  }

  private resume(): void {
    this.readyAt = inputReadyAt(this.time.now, OVERLAY_INPUT_DELAY_MS);
    this.dirty = true;
    this.repeatPrompt();
  }

  /** Okienko mogło uciszyć głos, więc gra czyta jeszcze raz, bez kary za powtórkę. */
  private repeatPrompt(): void {
    if (this.phase === 'listen' && this.hook !== null) this.sayLater(this.hook.round.spoken);
    if (this.phase === 'bottle' && this.bottle?.result === 'open') {
      this.sayLater(bottleSpeech(this.bottle));
    }
  }

  // --- Głos ---

  /** Czyta tekst; gdy głos nie rusza, pokazuje go na ekranie (W-99). */
  private say(english: string, slow: boolean): void {
    if (isMuted() || !isSpeechSupported()) {
      this.written = true;
      this.dirty = true;
      return;
    }
    const { token } = this;
    let started = false;
    speakEnglish(english, {
      rate: slow ? WORD_RATE_SLOW : WORD_RATE_NORMAL,
      onStart: () => {
        started = true;
        if (token !== this.token || !this.written) return;
        this.written = false;
        this.dirty = true;
      },
    });
    this.time.delayedCall(VOICE_START_LIMIT_MS, () => {
      if (started || token !== this.token || this.written) return;
      this.written = true;
      this.dirty = true;
    });
  }

  private sayLater(english: string): void {
    const { token } = this;
    this.time.delayedCall(SPLASH_SPEECH_DELAY_MS, () => {
      if (token === this.token && !this.isOverlayOpen()) this.say(english, false);
    });
  }

  private listenAgain(slow: boolean): void {
    if (!this.canTap()) return;
    if (this.phase === 'listen' && this.hook !== null) {
      // Powtórka liczy się dopiero, gdy pierwsze czytanie było słychać.
      if (!this.written) this.hook.repeated = true;
      this.say(this.hook.round.spoken, slow);
    } else if (this.phase === 'bottle' && this.bottle !== null) {
      this.say(bottleSpeech(this.bottle), slow);
    }
  }

  // --- Rzut ---

  private cast(zone: HarbourZone): void {
    if (!this.canTap() || this.phase !== 'choose') return;
    this.token += 1;
    const round = createHarbourRound(this.context(), this.trip, zone);
    const shoal = drawShoal(HARBOUR_DATA, round, this.trip.time, this.save.harbour.album, this.rng);
    this.hook = { round, shoal, repeated: false };
    this.written = isMuted() || !isSpeechSupported();
    playSfx(this, 'splash');
    this.setPhase('listen');
    this.sayLater(round.spoken);
  }

  private pickFish(index: number): void {
    const { hook } = this;
    if (hook === null || this.phase !== 'listen' || !this.canTap()) return;
    const { round } = hook;
    const fish = hook.shoal[index];
    if (fish === undefined) return;
    const right = index === round.correct;
    const today = localDateKey(new Date());
    let { words } = this.save;
    // Przy zdaniu nie wiadomo, które słowo było trudne, więc pudło niczego nie cofa.
    if (right || round.zone !== 'deep') {
      for (const id of round.wordIds) words = recordWordAnswer(words, id, right, 'harbour', today);
    }
    this.setSave({ words, days: right ? addRightAnswer(this.save.days, today) : this.save.days });
    cancelSpeech();
    this.fish = fish;
    if (!right) {
      playSfx(this, 'wrong');
      this.showResult({ round, outcome: 'missed', fish, cm: 0, news: null });
      return;
    }
    playSfx(this, 'splash');
    const { rod, reel } = this.save.harbour.upgrades;
    this.reel = createReel(
      HARBOUR_DATA,
      round.zone,
      harbourUpgradeValue(HARBOUR_DATA, 'rod', rod),
      harbourUpgradeValue(HARBOUR_DATA, 'reel', reel),
      hook.repeated,
    );
    this.setPhase('reel');
  }

  private isHolding(): boolean {
    return (
      this.spaceKey?.isDown === true || this.input.manager.pointers.some((pointer) => pointer.isDown)
    );
  }

  private pullReel(delta: number): void {
    const { reel, hook, fish } = this;
    if (reel === null || hook === null || fish === null || this.phase !== 'reel') return;
    if (this.isOverlayOpen() || document.hidden) return;
    const seconds = Math.min(Math.max(0, delta), MAX_DELTA_MS) / 1000;
    this.reel = stepReel(HARBOUR_DATA, reel, this.isHolding(), seconds, this.rng);
    const outcome = reelOutcome(this.reel);
    if (outcome === 'pulling') return;
    if (outcome === 'lost') {
      playSfx(this, 'hitDull');
      this.showResult({ round: hook.round, outcome: 'escaped', fish, cm: 0, news: null });
      return;
    }
    const cm = drawFishSize(HARBOUR_DATA, fish, hook.repeated, this.rng);
    const caught = addCatch(this.save.harbour, fish.id, cm);
    this.setSave({ harbour: caught.save });
    playSfx(this, caught.news === null ? 'splash' : 'win');
    this.showResult({ round: hook.round, outcome: 'caught', fish, cm, news: caught.news });
  }

  /** Pokazuje i czyta parę słów; „Dalej” pojawia się, gdy głos skończy. */
  private showResult(result: CastResult): void {
    this.token += 1;
    const { token } = this;
    this.result = result;
    this.reel = null;
    this.busy = true;
    this.trip = finishCast(
      this.trip,
      result.round,
      { heard: result.outcome !== 'missed', caught: result.outcome === 'caught' },
      HARBOUR_DATA,
    );
    this.setPhase('result');
    const done = (): void => {
      if (token !== this.token) return;
      this.busy = false;
      this.dirty = true;
    };
    if (result.outcome === 'missed') {
      waitForWordPairReveal(this, result.round.spoken, done);
      return;
    }
    this.time.delayedCall(HIT_SPEECH_DELAY_MS * 2, () => {
      if (token === this.token) speakThen(this, result.round.spoken, done);
    });
  }

  private nextCast(): void {
    if (!this.canTap() || this.busy) return;
    this.token += 1;
    this.clearCast();
    if (isBottleDue(this.trip, HARBOUR_DATA)) {
      this.openBottle();
    } else if (isTripOver(this.trip)) {
      this.finishTrip();
    } else {
      this.setPhase('choose');
    }
  }

  private finishTrip(): void {
    const award = awardAchievements(this.save, localDateKey(new Date()));
    this.setSave(award.save);
    playSfx(this, 'win');
    this.showPier(this.trip);
    this.achievementBanner.show(award);
  }

  // --- List w butelce ---

  private openBottle(): void {
    this.trip = { ...this.trip, bottleDone: true };
    this.bottle = createBottle(this.context());
    this.written = isMuted() || !isSpeechSupported();
    playSfx(this, 'stars');
    this.setPhase('bottle');
    this.sayLater(bottleSpeech(this.bottle));
  }

  private tapBottleWord(index: number): void {
    const { bottle } = this;
    if (bottle === null || this.phase !== 'bottle' || !this.canTap()) return;
    const next = tapBottle(bottle, index);
    if (next === bottle) return;
    this.bottle = next;
    this.dirty = true;
    if (next.result === 'lost') {
      playSfx(this, 'wrong');
      return;
    }
    const today = localDateKey(new Date());
    this.setSave({
      words: recordWordAnswer(
        this.save.words,
        next.sequence[next.found - 1]!.id,
        true,
        'harbour',
        today,
      ),
      days: addRightAnswer(this.save.days, today),
      coins: this.save.coins + (next.result === 'won' ? HARBOUR_DATA.bottle.coins : 0),
    });
    playSfx(this, next.result === 'won' ? 'win' : 'correct');
  }

  private closeBottle(): void {
    if (!this.canTap() || this.bottle === null) return;
    this.token += 1;
    cancelSpeech();
    this.bottle = null;
    this.setPhase('choose');
  }

  // --- Rysowanie ---

  private lineEnd(timeMs: number): LineEnd | null {
    if (this.phase === 'listen') return { x: 286, y: SEA_LEVEL + 8, float: true };
    if (this.phase === 'reel' && this.reel !== null) {
      const { x, y } = reelFishPlace(this.reel, timeMs);
      return { x: x - 70, y, float: false };
    }
    return null;
  }

  private redraw(): void {
    this.dirty = false;
    const { width, height } = this.scale;
    const insets = readSafeAreaInsets();
    updateTextResolution(this);
    const frame = layoutGameFrame(width, height, insets);
    this.frame = frame;
    this.backdrop.layout(frame, this.isFishing() ? this.trip.time : 'day');

    this.visitor?.setPosition(frame.x + VISITOR_X, frame.y + SEA_LEVEL - 42);
    this.visitor?.setVisible(this.phase !== 'album');

    this.view.removeAll(true);
    this.animate = null;
    const sketch = new Sketch(this, this.view);
    if (this.phase === 'pier') this.drawPierScreen(sketch);
    else if (this.phase === 'album') this.drawAlbumScreen(sketch);
    else this.drawTrip(sketch);

    this.achievementBanner.setPosition(frame.x + 480, frame.y + 146);
    this.tutorial.layout(width, height, insets);
    this.shed.layout(width, height, insets);
    this.exitConfirm.layout(Math.round(width / 2), width, height);
  }

  /** Dotknięcie działa tylko bez okienka i po krótkiej chwili od zmiany ekranu. */
  private tapped(action: () => void): () => void {
    return () => {
      if (this.canTap()) action();
    };
  }

  private drawPierScreen(sketch: Sketch): void {
    drawPier(
      sketch,
      this.frame,
      { harbour: this.save.harbour, coins: this.save.coins, trip: this.lastTrip },
      {
        onExit: this.tapped(() => this.scene.start('Menu')),
        onHelp: this.tapped(() => this.openTutorial()),
        onSell: this.tapped(() => this.sell()),
        onCook: (meal) => {
          if (this.canTap()) this.cook(meal);
        },
        onStart: this.tapped(() => this.startTrip()),
        onAlbum: this.tapped(() => {
          this.achievementBanner.hide();
          this.setPhase('album');
        }),
        onShed: this.tapped(() => this.openShed()),
      },
    );
  }

  private drawAlbumScreen(sketch: Sketch): void {
    drawFishAlbum(
      sketch,
      this.frame,
      { harbour: this.save.harbour, selectedId: this.selectedFish },
      {
        onBack: this.tapped(() => {
          cancelSpeech();
          this.setPhase('pier');
        }),
        onSelect: (id) => {
          if (this.canTap()) this.selectFish(id);
        },
      },
    );
  }

  private drawTrip(sketch: Sketch): void {
    const { frame, hook, result, bottle, fish } = this;
    drawTripHeader(
      sketch,
      frame,
      {
        trip: this.trip,
        basket: basketCount(this.save.harbour),
        coins: this.save.coins,
        muted: isMuted(),
      },
      {
        onExit: () => this.exitConfirm.open(),
        onHelp: this.tapped(() => this.openTutorial()),
        onMute: () => {
          if (this.isOverlayOpen()) return;
          if (toggleMuted()) {
            cancelSpeech();
            this.written = true;
          } else {
            this.repeatPrompt();
          }
          this.dirty = true;
        },
      },
    );
    if (this.phase === 'choose') {
      const silent = isMuted() || !isSpeechSupported();
      drawChoose(sketch, frame, { trip: this.trip, silent }, (zone) => this.cast(zone));
    } else if (this.phase === 'listen' && hook !== null) {
      this.animate = drawListen(
        sketch,
        frame,
        { round: hook.round, shoal: hook.shoal, written: this.written },
        {
          onListen: (slow) => this.listenAgain(slow),
          onPick: (index) => this.pickFish(index),
        },
      );
    } else if (this.phase === 'reel' && fish !== null) {
      const animateReel = drawReel(sketch, frame, fish.id);
      this.animate = (timeMs) => {
        if (this.reel !== null) animateReel(this.reel, timeMs);
      };
    } else if (this.phase === 'result' && result !== null) {
      drawCastResult(sketch, frame, result, !this.busy, {
        onListen: this.tapped(() => this.say(result.round.spoken, false)),
        onNext: () => this.nextCast(),
      });
    } else if (this.phase === 'bottle' && bottle !== null) {
      drawBottle(
        sketch,
        frame,
        { bottle, written: this.written },
        {
          onListen: (slow) => this.listenAgain(slow),
          onPick: (index) => this.tapBottleWord(index),
          onNext: () => this.closeBottle(),
        },
      );
    }
    // Pierwsza klatka od razu we właściwym miejscu.
    this.animate?.(this.time.now);
  }
}
