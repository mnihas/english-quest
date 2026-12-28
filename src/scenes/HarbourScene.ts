import Phaser from 'phaser';
import { recordAnswers } from '../systems/answers';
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
  basketValue,
  sellBasket,
} from '../systems/harbourSave';
import { HARBOUR_DATA, HARBOUR_SENTENCES, wordsUpToChapter } from '../systems/gameData';
import { layoutGameFrame, type GameFrame } from '../systems/gameFrame';
import { HIT_SPEECH_DELAY_MS } from '../systems/timing';
import { payKeyBonus } from '../systems/gameKeys';
import {
  LEGENDS_DATA,
  catchLegend,
  createLegendRound,
  createLegendTrip,
  finishLegendCast,
  legendFish,
  legendPart,
  legendProgress,
  nextChapter,
  openLegends,
  type LegendFish,
  type LegendLine,
} from '../systems/legends';
import { playLog } from '../systems/playLog';
import { learnedSentences } from '../systems/school';
import { text } from '../systems/texts';
import { getChapter, getEnemyLineLang, setChapter } from '../systems/settings';
import { isJokeTime, pickVisitorLine, visitorHat, type VisitorLine } from '../systems/visitor';
import { isMuted } from '../systems/sfx';
import { WORD_RATE_NORMAL, WORD_RATE_SLOW, cancelSpeech, speakEnglish } from '../systems/speech';
import { HarbourBackdrop, type LineEnd } from '../ui/harbourBackdrop';
import { drawFishAlbum, drawPier } from '../ui/harbourPierView';
import { drawFarewell, drawNetHelper, drawPostcard } from '../ui/harbourLegendViews';
import { HarbourShed } from '../ui/harbourShed';
import {
  drawBottle,
  drawCastResult,
  drawChoose,
  drawHooked,
  drawListen,
  drawReel,
  drawTripHeader,
  hookedLineEnd,
  reelFishPlace,
  type CastResult,
  type CaughtResult,
} from '../ui/harbourTripViews';
import { HarbourTutorial } from '../ui/harbourTutorial';
import { showKeyBonus } from '../ui/keyBonusToast';
import { playSfx } from '../ui/sfxPlayer';
import { Sketch } from '../ui/sketch';
import { speakThen } from '../ui/speakThen';
import { Visitor } from '../ui/visitor';
import { visitorTexture } from '../ui/visitorArtTextures';
import { serveMeal } from '../ui/visitorMeal';
import { VisitorDance } from '../ui/visitorDance';
import { VisitorVoice, preloadVisitorVoice } from '../ui/visitorVoice';
import { waitForWordPairReveal } from '../ui/wordPairReveal';
import { MiniGameScene, type MiniGameScreen } from './MiniGameScene';

const BACKGROUND = 0x153f64;
/** Środek Czekusia przy szopie, obok panelu pomostu (W-167). */
const VISITOR_X = 40;
/** Najpierw plusk spławika, potem głos ryby. */
const SPLASH_SPEECH_DELAY_MS = 350;
/** Gdy głos nie ruszy w tym czasie, gra pokazuje napis (np. brak głosu w telefonie). */
const VOICE_START_LIMIT_MS = 1800;
/** Gracz trzymał palec na ekranie w czasie holu, więc przycisk czeka, aż go puści. */
const HOOKED_INPUT_DELAY_MS = 700;
const FAREWELL_DELAY_MS = 900;
/** Pętla przeglądarki po powrocie z tła potrafi podać ogromne delta. */
const MAX_DELTA_MS = 50;
/** Wielka ryba w holu; zwykłe mają 5. */
const LEGEND_SCALE = 7;

/** Wielka ryba zestawu nie ma strefy ani ceny. */
function isSpecies(fish: FishSpecies | LegendFish): fish is FishSpecies {
  return 'coins' in fish;
}

/** Ryba na haczyku i jej słowo. */
interface Hook {
  readonly round: HarbourRound;
  /** Ryby przy odpowiedziach, w tej samej kolejności. */
  readonly shoal: ReadonlyArray<FishSpecies | LegendFish>;
  /** Czy gracz słuchał jeszcze raz: mniejsze pole i mniejsza ryba. */
  repeated: boolean;
}

/** Ekrany przystani; na pomoście, w albumie i po wielkim połowie wyprawa nie trwa. */
type Phase =
  | 'pier' | 'album' | 'choose' | 'listen' | 'reel' | 'hooked' | 'result' | 'bottle'
  | 'farewell' | 'postcard';

/**
 * Mini gra Przystań (W-99): łowienie ze słuchu, hol, album i kosz z rybami.
 * Zasady liczą `systems/harbour.ts` i `systems/harbourSave.ts`, a widoki rysują
 * `ui/harbour*.ts`. Po zmianie stanu ekran rysuje się od nowa w najbliższej
 * klatce; ruch wody, ryb i holu odświeża funkcja `animate`.
 */
export class HarbourScene extends MiniGameScene<Phase> {
  private trip!: HarbourTrip;
  private lastTrip: HarbourTrip | null = null;
  private hook: Hook | null = null;
  private fish: FishSpecies | LegendFish | null = null;
  private reel: ReelState | null = null;
  private result: CastResult | null = null;
  private bottle: BottleRound | null = null;
  private selectedFish = '';
  /** Bez głosu angielski tekst jest napisany na ekranie. */
  private written = false;

  private frame!: GameFrame;
  private backdrop!: HarbourBackdrop;
  private visitor: Visitor | null = null;
  private dance!: VisitorDance;
  /** Dotknięty podczas wyprawy odzywa się dopiero po powrocie na pomost. */
  private visitorWaits = false;
  private visitorVoice!: VisitorVoice;
  /** Czekuś na haczyku (W-176): co mówi i wynik rzutu, który pokażemy po nim. */
  private joke: { readonly line: VisitorLine; readonly result: CaughtResult } | null = null;
  /** Wielka ryba, którą gracz właśnie łowi (W-195); null = zwykła wyprawa. */
  private legend: LegendFish | null = null;
  /** Najwyżej raz na wyprawę. */
  private joked = false;
  /** Wartość koszyka na początku wyprawy i monety z butelki: podstawa premii (W-185). */
  private valueAtStart = 0;
  private bottleCoins = 0;
  private spaceKey: Phaser.Input.Keyboard.Key | null = null;

  private animate: ((timeMs: number) => void) | null = null;
  /** Gra czyta parę słów: przycisk „Dalej” jeszcze czeka. */
  private busy = false;

  constructor() {
    super({
      key: 'Harbour',
      background: BACKGROUND,
      texts: 'harbour',
      tutorialSeen: 'harbourTutorialSeen',
    });
  }

  create(): void {
    this.openGame();
    this.setPhase('pier');
    this.trip = createTrip(this.castCount(), this.rng);
    this.lastTrip = null;
    this.clearCast();
    this.bottle = null;
    this.written = false;
    this.animate = null;
    this.selectedFish = albumFish(HARBOUR_DATA)[0]!.id;

    this.backdrop = new HarbourBackdrop(this);
    this.visitorWaits = false;
    this.joke = null;
    this.joked = false;
    this.legend = null;
    this.visitorVoice = new VisitorVoice(this);
    preloadVisitorVoice(this, 'hook');
    this.visitor = Visitor.maybe(this, {
      place: 'harbour',
      depth: 5,
      // Nad głową jest przycisk powrotu.
      bubbleSide: 'right',
      canTalk: () => !this.isPlaying() && !this.isOverlayOpen(),
      onMissed: () => {
        this.visitorWaits = this.isPlaying();
      },
      getSave: () => this.save,
      setSave: (save) => this.setSave(save),
    });
    this.dance = new VisitorDance(this, {
      getSave: () => this.save,
      setSave: (save) => this.setSave(save),
      onStart: () => this.visitor?.setVisible(false),
      onEnd: () => {
        this.dirty = true;
      },
    });
    this.createView();
    this.createOverlays({
      tutorial: new HarbourTutorial(this, () => this.closeTutorial()),
      shop: new HarbourShed(this, {
        getHarbour: () => this.save.harbour,
        getCoins: () => this.save.coins,
        getMasteredWords: () => this.masteredWords(),
        onBuy: (id) => this.buyUpgrade(id),
        onClose: () => this.closeShop(),
      }),
      onLeave: () => this.showPier(null),
    });
    this.spaceKey = this.input.keyboard?.addKey(Phaser.Input.Keyboard.KeyCodes.SPACE) ?? null;

    this.startDrawing();
  }

  override update(time: number, delta: number): void {
    this.pullReel(delta);
    if (this.dirty) this.redraw();
    this.backdrop.update(time, this.lineEnd(time));
    this.animate?.(time);
  }

  // --- Stan ---

  protected isPlaying(): boolean {
    return !['pier', 'album', 'farewell', 'postcard'].includes(this.phase);
  }

  private castCount(): number {
    return harbourUpgradeValue(HARBOUR_DATA, 'bait', this.save.harbour.upgrades.bait);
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
      sentences: learnedSentences(this.save.school, HARBOUR_SENTENCES),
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
    this.visitorVoice.stop();
    this.joke = null;
    this.legend = null;
    this.clearCast();
    this.bottle = null;
    this.setPhase('pier');
    if (this.visitorWaits) this.visitor?.talk();
    this.visitorWaits = false;
  }

  private startTrip(): void {
    playLog.started('harbour');
    this.token += 1;
    this.visitor?.hideBubble();
    this.achievementBanner.hide();
    this.trip = createTrip(this.castCount(), this.rng);
    this.valueAtStart = basketValue(this.save.harbour, HARBOUR_DATA);
    this.bottleCoins = 0;
    this.joked = false;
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

  protected override openTutorial(): void {
    if (this.isOverlayOpen()) return;
    cancelSpeech();
    this.visitorVoice.stop();
    super.openTutorial();
  }

  protected override openShop(): void {
    this.achievementBanner.hide();
    super.openShop();
  }

  protected override afterOverlay(): void {
    this.repeatPrompt();
  }

  protected override afterMute(muted: boolean): void {
    if (muted) this.written = true;
    else this.repeatPrompt();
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
    if (this.isSilent()) {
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
    this.written = this.isSilent();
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
    // Przy zdaniu nie wiadomo, które słowo było trudne, więc pudło niczego nie cofa.
    const wrong = right || round.sentence ? [] : round.wordIds;
    this.setSave(
      recordAnswers(this.save, {
        game: 'harbour',
        right: right ? round.wordIds : [],
        wrong,
        countsToday: right,
      }),
    );
    cancelSpeech();
    this.fish = fish;
    if (!right) {
      playSfx(this, 'wrong');
      this.showResult({ round, outcome: 'missed' });
      return;
    }
    playSfx(this, 'splash');
    const { rod, reel } = this.save.harbour.upgrades;
    this.reel = createReel(
      HARBOUR_DATA,
      this.legend === null ? round.zone : legendPart(this.trip).reel,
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
      this.showResult({
        round: hook.round,
        outcome: 'escaped',
        ...(this.legend === null ? {} : { title: text('harbour.legend.escaped') }),
      });
      return;
    }
    if (!isSpecies(fish)) {
      this.winLegendPart(fish, hook.round);
      return;
    }
    const cm = drawFishSize(HARBOUR_DATA, fish, hook.repeated, this.rng);
    const caught = addCatch(this.save.harbour, fish.id, cm);
    this.setSave({ harbour: caught.save });
    const result: CaughtResult = { round: hook.round, outcome: 'caught', fish, cm, news: caught.news };
    if (!this.joked && isJokeTime(this.rng, 'hook')) this.openJoke(result);
    else this.showCatch(result);
  }

  private showCatch(result: CaughtResult): void {
    playSfx(this, result.news === null ? 'splash' : 'win');
    this.showResult(result);
  }

  /** Ryba jest już w koszu, więc żart niczego graczowi nie zabiera (W-176). */
  private openJoke(result: CaughtResult): void {
    this.token += 1;
    this.joked = true;
    this.reel = null;
    this.joke = { line: pickVisitorLine('hook', null, this.rng), result };
    playSfx(this, 'comic');
    this.setPhase('hooked', HOOKED_INPUT_DELAY_MS);
    this.visitorVoice.say('hook', this.joke.line);
  }

  private closeJoke(): void {
    const { joke } = this;
    if (joke === null || this.phase !== 'hooked') return;
    this.visitorVoice.stop();
    this.joke = null;
    this.showCatch(joke.result);
  }

  /** Pokazuje i czyta parę słów; „Dalej” pojawia się, gdy głos skończy. */
  private showResult(result: CastResult): void {
    this.token += 1;
    const { token } = this;
    this.result = result;
    this.reel = null;
    this.busy = true;
    this.trip =
      this.legend === null
        ? finishCast(
            this.trip,
            result.round,
            { heard: result.outcome !== 'missed', caught: result.outcome === 'caught' },
            HARBOUR_DATA,
          )
        : finishLegendCast(this.trip, result.round, result.outcome === 'tired');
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
    if (this.legend !== null) {
      this.nextLegendCast(this.legend);
      return;
    }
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
    playLog.ended('harbour');
    // W czasie wyprawy koszyk tylko rośnie, więc różnica to złowione ryby.
    const caught = basketValue(this.save.harbour, HARBOUR_DATA) - this.valueAtStart;
    const earned = caught + this.bottleCoins;
    const bonus = payKeyBonus(this.save, getChapter(), 'harbour', 'coins', earned);
    const award = this.saveWithAchievements(openLegends(bonus.save));
    playSfx(this, 'win');
    this.showPier(this.trip);
    this.achievementBanner.show(award);
    if (this.trip.results.some(Boolean)) this.dance.maybeShow(award);
    showKeyBonus(this, 'coins', bonus.amount, () => this.dance.isOpen());
    if (this.trip.results.some(Boolean)) {
      serveMeal(this, 'harbour', this.save, (save) => this.setSave(save), {
        isCovered: () => this.dance.isOpen(),
      });
    }
  }

  // --- Wielka ryba zestawu (W-195) ---

  private startLegend(): void {
    const chapter = getChapter();
    if (legendProgress(this.save, chapter).state !== 'ready') return;
    playLog.started('harbour');
    this.visitor?.hideBubble();
    this.visitorVoice.stop();
    this.achievementBanner.hide();
    this.legend = legendFish(chapter);
    this.trip = createLegendTrip();
    this.castLegend(this.legend);
  }

  /** Nowe pytanie; przy każdej odpowiedzi pływa cień tej samej wielkiej ryby. */
  private castLegend(legend: LegendFish): void {
    this.token += 1;
    this.clearCast();
    const round = createLegendRound(this.context(), this.trip);
    this.hook = { round, shoal: round.options.map(() => legend), repeated: false };
    this.written = this.isSilent();
    playSfx(this, 'splash');
    this.setPhase('listen');
    this.sayLater(round.spoken);
  }

  private winLegendPart(legend: LegendFish, round: HarbourRound): void {
    const n = this.trip.results.length + 1;
    const all = this.trip.casts;
    if (n < all) {
      playSfx(this, 'correct');
      this.showResult({ round, outcome: 'tired', title: text('harbour.legend.tired', { n, all }) });
      return;
    }
    this.token += 1;
    this.reel = null;
    playLog.ended('harbour');
    this.saveWithAchievements({
      ...this.save,
      legends: catchLegend(this.save.legends, legend.unit),
    });
    playSfx(this, 'win');
    this.setPhase('farewell', HOOKED_INPUT_DELAY_MS);
    this.sayFarewell(legend);
  }

  private farewellLine(legend: LegendFish): LegendLine {
    const last = nextChapter(this.save.legends, legend.unit) === null;
    return last ? LEGENDS_DATA.farewellLast : LEGENDS_DATA.farewell;
  }

  /** Najpierw wybrzmiewa fanfara, potem Czekuś się żegna. */
  private sayFarewell(legend: LegendFish): void {
    const { token } = this;
    this.time.delayedCall(FAREWELL_DELAY_MS, () => {
      if (token === this.token && !isMuted()) speakEnglish(this.farewellLine(legend).en);
    });
  }

  private nextLegendCast(legend: LegendFish): void {
    if (this.result?.outcome === 'escaped') {
      playLog.ended('harbour');
      this.showPier(null);
    } else {
      this.castLegend(legend);
    }
  }

  private openPostcard(): void {
    this.token += 1;
    cancelSpeech();
    this.visitor?.hideBubble();
    this.achievementBanner.hide();
    this.setPhase('postcard');
  }

  /** Czekuś zaprasza do następnego zestawu: gra wybiera go i wraca na mapę. */
  private goToSet(chapter: number): void {
    setChapter(chapter);
    this.scene.start('Menu');
  }

  // --- List w butelce ---

  private openBottle(): void {
    this.trip = { ...this.trip, bottleDone: true };
    this.bottle = createBottle(this.context());
    this.written = this.isSilent();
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
    if (next.result === 'won') this.bottleCoins = HARBOUR_DATA.bottle.coins;
    this.setSave({
      ...recordAnswers(this.save, {
        game: 'harbour',
        right: [next.sequence[next.found - 1]!.id],
        countsToday: true,
      }),
      coins: this.save.coins + this.bottleCoins,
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
    if (this.phase === 'hooked') return { ...hookedLineEnd(timeMs), float: false };
    return null;
  }

  protected drawScreen({ width, height, insets }: MiniGameScreen): void {
    const frame = layoutGameFrame(width, height, insets);
    this.frame = frame;
    this.backdrop.layout(frame, this.isPlaying() ? this.trip.time : 'day');

    this.visitor?.setPosition(frame.x + VISITOR_X, frame.y + SEA_LEVEL - 42);
    this.visitor?.setVisible(this.phase !== 'album' && this.phase !== 'hooked' && !this.isLegendScreen() && !this.dance.isOpen());

    const sketch = this.clearView();
    this.animate = null;
    if (this.phase === 'pier') this.drawPierScreen(sketch);
    else if (this.phase === 'album') this.drawAlbumScreen(sketch);
    else if (this.phase === 'farewell') this.drawFarewellScreen(sketch);
    else if (this.phase === 'postcard') this.drawPostcardScreen(sketch);
    else this.drawTrip(sketch);

    this.achievementBanner.setPosition(frame.x + 480, frame.y + 146);
  }

  /** Na tych ekranach Czekuś jest narysowany razem z wielką rybą. */
  private isLegendScreen(): boolean {
    return this.legend !== null || this.phase === 'postcard';
  }

  private drawFarewellScreen(sketch: Sketch): void {
    const { legend } = this;
    if (legend === null) return;
    this.animate = drawFarewell(
      sketch,
      this.frame,
      { fish: legend, hat: visitorHat(this.save.visitor), line: this.farewellLine(legend) },
      this.tapped(() => this.openPostcard()),
    );
    this.animate(this.time.now);
  }

  private drawPostcardScreen(sketch: Sketch): void {
    const chapter = getChapter();
    drawPostcard(
      sketch,
      this.frame,
      {
        fish: legendFish(chapter),
        hat: visitorHat(this.save.visitor),
        next: nextChapter(this.save.legends, chapter),
      },
      {
        onNext: this.tapped((next: number) => this.goToSet(next)),
        onBack: this.tapped(() => this.showPier(null)),
      },
    );
  }

  private drawPierScreen(sketch: Sketch): void {
    const chapter = getChapter();
    this.animate = drawPier(
      sketch,
      this.frame,
      {
        harbour: this.save.harbour,
        coins: this.save.coins,
        trip: this.lastTrip,
        legend: { fish: legendFish(chapter), progress: legendProgress(this.save, chapter) },
      },
      {
        onExit: this.tapped(() => this.scene.start('Menu')),
        onHelp: this.tapped(() => this.openTutorial()),
        onSell: this.tapped(() => this.sell()),
        onCook: this.tapped((meal: HarbourMeal) => this.cook(meal)),
        onStart: this.tapped(() => this.startTrip()),
        onAlbum: this.tapped(() => {
          this.achievementBanner.hide();
          this.setPhase('album');
        }),
        onShed: this.tapped(() => this.openShop()),
        onHunt: this.tapped(() => this.startLegend()),
        onPostcard: this.tapped(() => this.openPostcard()),
      },
    );
    this.animate(this.time.now);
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
        onSelect: this.tapped((id: string) => this.selectFish(id)),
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
        onMute: () => this.toggleMute(),
      },
    );
    if (this.legend !== null) drawNetHelper(sketch, frame, visitorHat(this.save.visitor));
    if (this.phase === 'choose') {
      const silent = this.isSilent();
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
      const animateReel = drawReel(sketch, frame, fish.id, this.legend === null ? undefined : LEGEND_SCALE);
      this.animate = (timeMs) => {
        if (this.reel !== null) animateReel(this.reel, timeMs);
      };
    } else if (this.phase === 'hooked' && this.joke !== null) {
      this.animate = drawHooked(
        sketch,
        frame,
        {
          texture: visitorTexture(this, visitorHat(this.save.visitor)),
          speech: this.joke.line[getEnemyLineLang()],
        },
        this.tapped(() => this.closeJoke()),
      );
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
