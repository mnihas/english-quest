import { withAchievementFlag } from '../systems/achievements';
import { recordAnswers } from '../systems/answers';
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
  raiseQuality,
  recordSentence,
  type CardQuality,
  type ForgeUpgradeId,
} from '../systems/forgeAlbum';
import { layoutForgeFrame } from '../systems/forgeLayout';
import { FORGE_DATA, forgeSentencesUpToChapter, sentencesUpToChapter } from '../systems/gameData';
import {
  AFTER_SPEECH_PAUSE_MS,
  HIT_FOLLOWUP_MS,
  HIT_SPEECH_DELAY_MS,
  OVERLAY_INPUT_DELAY_MS,
} from '../systems/timing';
import { payKeyBonus } from '../systems/gameKeys';
import { playLog } from '../systems/playLog';
import { learnedSentences } from '../systems/school';
import { getChapter, getEnemyLineLang } from '../systems/settings';
import { isMuted } from '../systems/sfx';
import { cancelSpeech } from '../systems/speech';
import { isJokeTime, pickVisitorLine, visitorHat, type VisitorLine } from '../systems/visitor';
import type { DeckCard, ForgeQualityData, ForgeSentence, SentenceForm } from '../systems/types';
import { BANNER_HEIGHT } from '../ui/achievementBanner';
import { drawForgeAlbum, forgeCardById } from '../ui/forgeAlbumView';
import { ForgeBackdrop } from '../ui/forgeBackdrop';
import { drawForgeJoke } from '../ui/forgeJokeView';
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
import { showKeyBonus } from '../ui/keyBonusToast';
import { playSfx } from '../ui/sfxPlayer';
import { Sketch } from '../ui/sketch';
import { speakThen } from '../ui/speakThen';
import { serveMeal } from '../ui/visitorMeal';
import { VisitorDance } from '../ui/visitorDance';
import { visitorTexture } from '../ui/visitorArtTextures';
import { VisitorPeek } from '../ui/visitorPeek';
import { VisitorVoice, preloadVisitorVoice } from '../ui/visitorVoice';
import { waitForWordPairReveal } from '../ui/wordPairReveal';
import { MiniGameScene, type MiniGameScreen } from './MiniGameScene';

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

type Phase = 'album' | 'forging' | 'quench' | 'joke' | 'result';

/**
 * Mini gra Kuźnia (W-101): album kart, kucie zdań, hartowanie i wynik.
 * Zasady liczą `systems/forge.ts` i `systems/forgeAlbum.ts`, a widoki rysują
 * `ui/forge*.ts`. Po każdej zmianie ekran rysuje się od nowa w najbliższej
 * klatce; w czasie stygnięcia odświeża się tylko pasek ciepła.
 */
export class ForgeScene extends MiniGameScene<Phase> {
  private selectedId = '';
  private forging: Forging | null = null;
  private result: ForgeResult | null = null;

  private backdrop!: ForgeBackdrop;
  private peek!: VisitorPeek;
  private dance!: VisitorDance;
  private visitorVoice!: VisitorVoice;
  /** Karta z Czekusiem i to, co zobaczy gracz po niej (W-182). */
  private joke: { readonly line: VisitorLine; readonly onNext: () => void } | null = null;

  private effects: ForgeEffects = NO_EFFECTS;
  private updateHeat: ((heat: number) => void) | null = null;
  /** Gra czyta albo pokazuje wynik zdania: dotknięcia i czas stoją. */
  private busy = false;
  /** Pierwsze kucie w życiu: żelazo stygnie dopiero od pierwszej płytki (W-124). */
  private heatRunning = false;
  /** Krok, który czeka na zamknięcie okienka. */
  private waiting: (() => void) | null = null;

  constructor() {
    super({
      key: 'Forge',
      background: BACKGROUND,
      texts: 'forge',
      tutorialSeen: 'forgeTutorialSeen',
    });
  }

  create(): void {
    this.openGame();
    this.setPhase('album');
    this.forging = null;
    this.result = null;
    this.busy = false;
    this.waiting = null;
    this.effects = NO_EFFECTS;
    this.updateHeat = null;
    this.token += 1;
    this.selectedId = this.firstCard();

    this.backdrop = new ForgeBackdrop(this);
    this.createView();
    this.dance = new VisitorDance(this, {
      getSave: () => this.save,
      setSave: (save) => this.setSave(save),
    });
    this.peek = new VisitorPeek(this, {
      place: 'forge',
      getSave: () => this.save,
      setSave: (save) => this.setSave(save),
    });
    preloadVisitorVoice(this, 'card');
    this.visitorVoice = new VisitorVoice(this);
    this.joke = null;
    this.createOverlays({
      tutorial: new ForgeTutorial(this, () => this.closeTutorial()),
      shop: new ForgeWorkshop(this, {
        getForge: () => this.save.forge,
        getOre: () => this.save.mine.ore,
        getMasteredWords: () => this.masteredWords(),
        onBuy: (id) => this.buyUpgrade(id),
        onClose: () => this.closeShop(),
      }),
      onLeave: () => this.showAlbum(),
    });
    this.startDrawing();
  }

  override update(_time: number, delta: number): void {
    this.cool(delta);
    if (this.dirty) this.redraw();
  }

  // --- Stan ---

  protected isPlaying(): boolean {
    return this.phase === 'forging' || this.phase === 'quench';
  }

  protected override canTap(): boolean {
    return !this.busy && super.canTap();
  }

  private offerFor(cardId: string): ReturnType<typeof forgeOffer> {
    return forgeOffer(
      this.save.forge,
      FORGE_DATA,
      cardId,
      this.save.mine.ore,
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
    this.peek.leave();
    this.token += 1;
    cancelSpeech();
    this.forging = null;
    this.result = null;
    this.busy = false;
    this.waiting = null;
    this.setPhase('album');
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

  protected override countsTutorial(): boolean {
    return this.isPlaying();
  }

  /** Krok, który czekał na zamknięcie okienka. */
  protected override afterOverlay(): void {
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
    playLog.started('forge');
    const card = forgeCardById(cardId);
    const form = FORGE_DATA.forms[card.faction];
    const chapter = getChapter();
    const sentences = pickForgeSentences({
      sentences: learnedSentences(this.save.school, forgeSentencesUpToChapter(chapter)),
      form,
      chapter,
      retry: this.save.forge.retry,
      recent: this.save.forge.recent,
      config: FORGE_DATA,
      rng: this.rng,
    });
    this.token += 1;
    this.achievementBanner.hide();
    this.peek.leave();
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
      quench: createQuench(
        learnedSentences(this.save.school, sentencesUpToChapter(chapter)),
        chapter,
        this.rng,
      ),
      results: [],
      round: this.makeRound(sentences[0]!, offer.next),
      bellowsLeft: forgeUpgradeValue(FORGE_DATA, 'bellows', this.save.forge.upgrades.bellows),
      glow: false,
      slagNote: false,
      chosen: null,
    };
    this.heatRunning = this.save.forgeTutorialSeen;
    this.setPhase('forging');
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
    const silent = this.isSilent();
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
    this.busy = true;
    forging.results.push(hot);
    forging.slagNote = false;
    this.setSave({
      ...recordAnswers(this.save, {
        game: 'forge',
        right: isClean(round) ? round.sentence.words : [],
        countsToday: hot,
      }),
      forge: recordSentence(this.save.forge, FORGE_DATA, round.sentence.id, hot),
    });
    if (hot) playSfx(this, 'stars', HIT_FOLLOWUP_MS);
    this.speakAnd(finishedSentence(round), HIT_SPEECH_DELAY_MS, () => this.nextStep(forging));
  }

  /** Czyta zdanie do końca, a bez głosu zostawia je na ekranie na chwilę. */
  private speakAnd(english: string, delayMs: number, onDone: () => void): void {
    const step = this.later(onDone);
    const silent = this.isSilent();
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
    this.busy = false;
    if (next === undefined) {
      this.setPhase('quench');
      // Hartowanie jest bez czasu, więc Czekuś może zagadać (W-169).
      this.peek.maybeShow();
    } else {
      forging.round = this.makeRound(next, forging.target);
      forging.glow = false;
      this.setPhase('forging');
    }
  }

  private onQuenchAnswer(index: number): void {
    const { forging } = this;
    if (forging === null || this.phase !== 'quench' || !this.canTap()) return;
    const { quench } = forging;
    this.peek.leave();
    const right = quench.answers[index] === quench.sentence.answer;
    this.busy = true;
    forging.chosen = index;
    forging.results.push(right);
    this.effects = { ...NO_EFFECTS, swing: true };
    this.dirty = true;
    const finish = (): void => this.finishForging(forging);
    if (right) {
      this.setSave(recordAnswers(this.save, { game: 'forge', countsToday: true }));
      playSfx(this, 'quench');
      this.speakAnd(quenchSentence(quench), QUENCH_SPEECH_DELAY_MS, finish);
    } else {
      playSfx(this, 'wrong');
      waitForWordPairReveal(this, quenchSentence(quench), this.later(finish));
    }
  }

  /** Rudę zabiera dopiero udane kucie (W-101). */
  private finishForging(forging: Forging): void {
    playLog.ended('forge');
    const { card, target, results, sentences } = forging;
    const hot = results.filter(Boolean).length;
    const success = hot >= target.hotNeeded;
    if (success) {
      this.setSave({
        forge: raiseQuality(this.save.forge, card.id),
        mine: { ...this.save.mine, ore: this.save.mine.ore - target.cost },
      });
    }
    // Kuźnia nic nie zarabia, więc premią jest zwrot rudy za pierwszą kartę (W-185).
    const refund = success ? target.cost : 0;
    const bonus = payKeyBonus(this.save, getChapter(), 'forge', 'ore', refund);
    const earnedSave =
      hot === results.length ? withAchievementFlag(bonus.save, 'allHot') : bonus.save;
    const award = this.saveWithAchievements(earnedSave);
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
    this.busy = false;
    const joke = success && isJokeTime(this.rng, 'card');
    const showResult = (): void => {
      this.achievementBanner.show(award);
      playSfx(this, success ? 'win' : 'hitDull');
      this.setPhase('result', OVERLAY_INPUT_DELAY_MS);
      // Albo był już na karcie, albo tańczy, albo tylko zagląda (W-175).
      if (!joke && (!success || !this.dance.maybeShow(award))) this.peek.maybeShow();
      showKeyBonus(this, 'ore', bonus.amount, () => this.dance.isOpen());
      if (success) {
        serveMeal(this, 'forge', this.save, (save) => this.setSave(save), {
          isCovered: () => this.dance.isOpen(),
        });
      }
    };
    if (joke) this.openJoke(showResult);
    else showResult();
  }

  /** Prawdziwa karta jest już zapisana, więc żart niczego nie zabiera (W-182). */
  private openJoke(onNext: () => void): void {
    this.joke = { line: pickVisitorLine('card', null, this.rng), onNext };
    playSfx(this, 'comic');
    this.setPhase('joke', OVERLAY_INPUT_DELAY_MS);
    this.visitorVoice.say('card', this.joke.line);
  }

  private closeJoke(): void {
    const { joke } = this;
    if (joke === null) return;
    this.joke = null;
    this.visitorVoice.stop();
    joke.onNext();
  }

  // --- Rysowanie ---

  protected drawScreen({ width, height, insets }: MiniGameScreen): void {
    const frame = layoutForgeFrame(width, height, insets);
    const shade = this.phase === 'album' ? 0.72 : this.phase === 'result' || this.phase === 'joke' ? 0.6 : 0;
    this.backdrop.layout(width, height, frame.centerX, shade);

    for (const child of this.view.list) this.tweens.killTweensOf(child);
    const sketch = this.clearView();
    this.updateHeat = null;
    const { effects } = this;
    this.effects = NO_EFFECTS;

    if (this.phase === 'result' && this.result !== null) {
      const { result } = this;
      drawForgeResult(sketch, frame, result, {
        onAgain: this.tapped(() => this.startForging(result.card.id)),
        onAlbum: this.tapped(() => this.showAlbum()),
      });
    } else if (this.phase === 'joke' && this.joke !== null) {
      drawForgeJoke(
        sketch,
        frame,
        {
          texture: visitorTexture(this, visitorHat(this.save.visitor)),
          speech: this.joke.line[getEnemyLineLang()],
        },
        this.tapped(() => this.closeJoke()),
      );
    } else if (this.forging !== null && this.isPlaying()) {
      this.drawWork(sketch, frame, this.forging, effects);
    } else {
      this.drawAlbum(sketch, frame);
    }

    // Obok karty, nad przyciskami wyniku kucia.
    this.achievementBanner.setPosition(
      frame.centerX + 112,
      frame.middleTop + 398 - BANNER_HEIGHT,
    );
  }

  private drawAlbum(sketch: Sketch, frame: ReturnType<typeof layoutForgeFrame>): void {
    drawForgeAlbum(
      sketch,
      frame,
      {
        forge: this.save.forge,
        ore: this.save.mine.ore,
        selectedId: this.selectedId,
      },
      {
        onExit: this.tapped(() => this.scene.start('Menu')),
        onHelp: this.tapped(() => this.openTutorial()),
        onWorkshop: this.tapped(() => this.openShop()),
        onSelect: this.tapped((cardId: string) => {
          this.selectedId = cardId;
          this.dirty = true;
        }),
        onForge: this.tapped(() => this.startForging(this.selectedId)),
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
      onExit: () => this.exitConfirm.open(),
      onHelp: this.tapped(() => this.openTutorial()),
      onMute: () => this.toggleMute(),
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
