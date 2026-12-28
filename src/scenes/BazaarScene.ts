import { recordAnswers } from '../systems/answers';
import {
  addService,
  createDay,
  createExtraOrder,
  createMorning,
  createPrice,
  createTally,
  giveItem,
  handOver,
  isPicked,
  nextNote,
  numberWordId,
  packStall,
  patienceSeconds,
  payment,
  pickGood,
  practicedWords,
  sayHaveNot,
  startService,
  takeBack,
  type BazaarContext,
  type Customer,
  type DayTally,
  type MarketDay,
  type Morning,
  type MorningPicks,
  type Payment,
  type PriceRound,
  type Service,
  type ShelfItem,
} from '../systems/bazaar';
import type { BazaarUpgradeId, Regular } from '../systems/bazaarData';
import {
  addVisit,
  bazaarFishValue,
  bazaarUpgradeValue,
  buyBazaarUpgrade,
  finishDay,
  regularCustomers,
} from '../systems/bazaarSave';
import { BAZAAR_DATA, HARBOUR_DATA, wordsUpToChapter } from '../systems/gameData';
import { layoutGameFrame, type GameFrame } from '../systems/gameFrame';
import { payKeyBonus } from '../systems/gameKeys';
import { playLog } from '../systems/playLog';
import { getChapter, getEnemyLineLang } from '../systems/settings';
import { isMuted } from '../systems/sfx';
import { cancelSpeech, speakEnglish } from '../systems/speech';
import { text } from '../systems/texts';
import { isJokeTime, pickVisitorLine, visitorHat, type VisitorLine } from '../systems/visitor';
import { BazaarBackdrop } from '../ui/bazaarBackdrop';
import { BazaarShop } from '../ui/bazaarShop';
import { BazaarTutorial } from '../ui/bazaarTutorial';
import {
  drawEvening,
  drawGuest,
  drawMorning,
  drawPaid,
  drawPrice,
  drawRegulars,
  drawServe,
  drawTopBar,
  earnedLabel,
} from '../ui/bazaarViews';
import { showKeyBonus } from '../ui/keyBonusToast';
import { playSfx } from '../ui/sfxPlayer';
import { Sketch } from '../ui/sketch';
import { speakThen } from '../ui/speakThen';
import { visitorTexture } from '../ui/visitorArtTextures';
import { serveMeal } from '../ui/visitorMeal';
import { VisitorDance } from '../ui/visitorDance';
import { VisitorPeek } from '../ui/visitorPeek';
import { VisitorVoice, preloadVisitorVoice } from '../ui/visitorVoice';
import { MiniGameScene, type MiniGameScreen } from './MiniGameScene';

const BACKGROUND = 0x8a5236;
/** Pożegnanie widać co najmniej tyle, także przy wyciszonym dźwięku. */
/** Pasek premii obok tytułu „Koniec dnia” (W-185). */
const BONUS_OFFSET_X = 95;
const GOODBYE_MS = 1300;
/** Pętla przeglądarki po powrocie z tła potrafi podać ogromne delta. */
const MAX_DELTA_MS = 50;

/**
 * Ekrany bazaru. W dniu: `serve` (prośba), `price` (cena), `paid` (zapłata
 * i „Anything else?”), `extra` (dodatkowa prośba), `bye` (pożegnanie)
 * i `guest` (Czekuś w kolejce, W-177).
 */
type Phase = 'morning' | 'regulars' | 'serve' | 'price' | 'paid' | 'extra' | 'bye' | 'guest' | 'evening';

/** Wynik zakończonego dnia do podsumowania. */
interface DayResult {
  readonly newStar: boolean;
  readonly newRecord: boolean;
}

/**
 * Mini gra Bazar (W-100): poranne karteczki, klienci proszący po angielsku,
 * ceny i napiwki. Zasady liczą `systems/bazaar.ts` i `systems/bazaarSave.ts`,
 * a widoki rysują `ui/bazaar*.ts`. Po zmianie stanu ekran rysuje się od nowa
 * w najbliższej klatce.
 */
export class BazaarScene extends MiniGameScene<Phase> {
  private morning!: Morning;
  private picks: MorningPicks = [];
  /** Karteczka, dla której gracz teraz wybiera towar. */
  private note = 0;
  private day: MarketDay | null = null;
  private index = 0;
  private service: Service | null = null;
  private price: PriceRound | null = null;
  private wrongPrices: number[] = [];
  private paid: Payment = { pay: 0, tip: 0 };
  private clean = false;
  private earned: string | null = null;
  private speech = '';
  private patience = 1;
  private teaLeft = 0;
  private tally: DayTally = createTally();
  private newRegulars: Regular[] = [];
  private result: DayResult = { newStar: false, newRecord: false };
  private selectedRegular = '';

  private frame!: GameFrame;
  private backdrop!: BazaarBackdrop;
  private peek!: VisitorPeek;
  private dance!: VisitorDance;
  private visitorVoice!: VisitorVoice;
  /** Przed którym klientem staje Czekuś; null = dziś nie przychodzi. */
  private guestBefore: number | null = null;
  /** Co odpowiedział; null = gracz jeszcze nie zapytał. */
  private guestLine: VisitorLine | null = null;

  private animate: ((patience: number) => void) | null = null;
  /** Klient jeszcze mówi, więc cierpliwość stoi. */
  private speaking = false;

  constructor() {
    super({
      key: 'Bazaar',
      background: BACKGROUND,
      texts: 'bazaar',
      tutorialSeen: 'bazaarTutorialSeen',
    });
  }

  create(): void {
    this.openGame();
    this.selectedRegular = BAZAAR_DATA.regulars[0]!.id;
    this.animate = null;

    this.backdrop = new BazaarBackdrop(this);
    this.createView();
    this.dance = new VisitorDance(this, {
      getSave: () => this.save,
      setSave: (save) => this.setSave(save),
    });
    this.visitorVoice = new VisitorVoice(this);
    preloadVisitorVoice(this, 'queue');
    this.peek = new VisitorPeek(this, {
      place: 'bazaar',
      getSave: () => this.save,
      setSave: (save) => this.setSave(save),
    });
    this.createOverlays({
      tutorial: new BazaarTutorial(this, () => this.closeTutorial()),
      shop: new BazaarShop(this, {
        getBazaar: () => this.save.bazaar,
        getCoins: () => this.save.coins,
        getMasteredWords: () => this.masteredWords(),
        onBuy: (id) => this.buyUpgrade(id),
        onExchange: () => this.exchange(),
        onClose: () => this.closeShop(),
      }),
      onLeave: () => this.startMorning(),
    });

    this.startMorning();
    if (!this.save.bazaarTutorialSeen) this.openTutorial();
    this.startDrawing();
  }

  override update(_time: number, delta: number): void {
    this.losePatience(delta);
    if (this.dirty) this.redraw();
    this.updatePatienceBar();
  }

  // --- Stan ---

  protected isPlaying(): boolean {
    return this.phase !== 'morning' && this.phase !== 'regulars' && this.phase !== 'evening';
  }

  private upgrade(id: BazaarUpgradeId): number {
    return bazaarUpgradeValue(BAZAAR_DATA, id, this.save.bazaar.upgrades[id]);
  }

  protected override setPhase(phase: Phase, delayMs?: number): void {
    this.peek.leave();
    super.setPhase(phase, delayMs);
  }

  private context(): BazaarContext {
    const chapter = getChapter();
    return {
      config: BAZAAR_DATA,
      chapter,
      words: wordsUpToChapter(chapter),
      progress: this.save.words,
      rng: this.rng,
      stars: this.save.bazaar.stars,
    };
  }

  private customer(): Customer {
    return this.day!.customers[this.index]!;
  }

  // --- Głos ---

  /** Klient mówi na głos i w dymku; `onDone` po końcu wymowy. */
  private say(english: string, onDone?: () => void): void {
    this.token += 1;
    const { token } = this;
    this.speech = english;
    this.speaking = true;
    this.dirty = true;
    speakThen(this, english, () => {
      if (token !== this.token) return;
      this.speaking = false;
      onDone?.();
    });
  }

  private hush(): void {
    this.token += 1;
    this.speaking = false;
    this.visitorVoice.stop();
    cancelSpeech();
  }

  private repeat(): void {
    // Pożegnanie samo przechodzi dalej, więc nie wolno mu zmienić numeru wypowiedzi.
    if (this.phase !== 'bye' && !isMuted()) speakEnglish(this.speech);
  }

  // --- Poranek ---

  private startMorning(): void {
    this.hush();
    this.day = null;
    this.service = null;
    this.morning = createMorning(this.context());
    this.picks = this.morning.notes.map(() => null);
    this.note = 0;
    this.setPhase('morning');
  }

  private pickForNote(index: number): void {
    this.picks = pickGood(this.picks, this.note, index);
    this.note = nextNote(this.picks, this.note);
    playSfx(this, 'hitDull');
    this.dirty = true;
  }

  /** Dotknięcie karteczki czyta ją na głos i wybiera klienta. */
  private selectNote(index: number): void {
    this.note = index;
    this.dirty = true;
    if (!isMuted()) speakEnglish(this.morning.notes[index]!.text);
  }

  private openStall(): void {
    if (!isPicked(this.picks)) return;
    playLog.started('bazaar');
    this.achievementBanner.hide();
    const context = this.context();
    this.day = createDay(context, this.morning, packStall(context, this.morning, this.picks));
    this.tally = createTally();
    this.newRegulars = [];
    this.index = 0;
    // Nigdy pierwszy, żeby dzień zaczynał się zwykłym klientem.
    this.guestBefore = isJokeTime(this.rng, 'queue')
      ? this.rng.int(1, this.day.customers.length - 1)
      : null;
    this.teaLeft = this.upgrade('tea');
    playSfx(this, 'stars');
    this.greet();
  }

  private buyUpgrade(id: BazaarUpgradeId): boolean {
    const bought = buyBazaarUpgrade(
      this.save.bazaar,
      BAZAAR_DATA,
      id,
      this.save.coins,
      this.masteredWords(),
    );
    if (bought.purchased) this.setSave({ bazaar: bought.save, coins: bought.coins });
    return bought.purchased;
  }

  private exchange(): void {
    const { coins, ore } = BAZAAR_DATA.exchange;
    if (this.save.coins < coins) return;
    playSfx(this, 'correct');
    this.setSave({
      coins: this.save.coins - coins,
      mine: { ...this.save.mine, ore: this.save.mine.ore + ore },
    });
  }

  // --- Okienka ---

  protected override openTutorial(): void {
    if (this.isOverlayOpen()) return;
    this.hush();
    super.openTutorial();
  }

  /** Okienko uciszyło klienta, więc mówi jeszcze raz. */
  protected override afterOverlay(): void {
    if (this.phase === 'bye') this.sayGoodbye(this.speech);
    else if (this.isPlaying() && this.phase !== 'guest') this.say(this.speech);
  }

  // --- Klient ---

  private greet(): void {
    const { order } = this.customer();
    this.service = startService(order, this.save.bazaar.stars >= 3);
    this.price = null;
    this.wrongPrices = [];
    this.patience = 1;
    this.clean = false;
    this.earned = null;
    this.setPhase('serve');
    this.say(order.text);
  }

  private losePatience(delta: number): void {
    if (this.phase !== 'serve' && this.phase !== 'price') return;
    if (this.speaking || this.isOverlayOpen() || document.hidden) return;
    const seconds = Math.min(Math.max(0, delta), MAX_DELTA_MS) / 1000;
    this.patience = Math.max(
      0,
      this.patience - seconds / patienceSeconds(BAZAAR_DATA, this.upgrade('awning')),
    );
  }

  private pourTea(): void {
    if (this.teaLeft === 0 || this.phase !== 'serve') return;
    this.teaLeft -= 1;
    this.patience = 1;
    playSfx(this, 'quench');
    this.dirty = true;
  }

  /** Przyjmuje nowy stan obsługi po dotknięciu towaru albo odpowiedzi. */
  private applyService(next: Service): void {
    const { service } = this;
    if (service === null || next === service) return;
    this.service = next;
    this.dirty = true;
    const failed = next.mistakes > service.mistakes;
    if (this.phase === 'extra') {
      if (failed || next.done) this.finishExtra(next.done);
      return;
    }
    if (failed) {
      playSfx(this, 'wrong');
      this.patience = Math.max(0, this.patience - BAZAAR_DATA.mistakePatience);
      this.say(next.complaint ?? next.order.text);
      return;
    }
    if (!next.done) {
      playSfx(this, 'hitDull');
      return;
    }
    this.recordWords(practicedWords(next));
    if (next.order.available && this.save.bazaar.stars >= 3) this.askPrice(next);
    else this.finishService(next.mistakes === 0);
  }

  private recordWords({ right, wrong }: { right: readonly string[]; wrong: readonly string[] }): void {
    // Liczby pojawiają się od pierwszego rozdziału; późniejszych słówek nie zapisujemy.
    const known = new Set(wordsUpToChapter(getChapter()).map(({ id }) => id));
    const isKnown = (id: string): boolean => known.has(id);
    this.setSave(
      recordAnswers(this.save, {
        game: 'bazaar',
        right: right.filter(isKnown),
        wrong: wrong.filter(isKnown),
      }),
    );
  }

  private askPrice(service: Service): void {
    playSfx(this, 'correct');
    this.price = createPrice(this.rng, service.order);
    this.setPhase('price');
    this.say(this.price.question);
  }

  private pickPrice(index: number): void {
    const { price, service } = this;
    if (price === null || service === null || this.phase !== 'price') return;
    const right = index === price.correct;
    const id = numberWordId(price.total);
    if (id !== null && this.wrongPrices.length === 0) {
      this.recordWords({ right: right ? [id] : [], wrong: right ? [] : [id] });
    }
    if (right) {
      this.finishService(service.mistakes === 0 && this.wrongPrices.length === 0);
      return;
    }
    playSfx(this, 'wrong');
    this.wrongPrices = [...this.wrongPrices, index];
    this.patience = Math.max(0, this.patience - BAZAAR_DATA.mistakePatience);
    this.say('Sorry? Look at the price again, please.');
  }

  /** Klient płaci. Monety i serce trafiają do zapisu od razu. */
  private finishService(withoutMistakes: boolean): void {
    const { regular, order } = this.customer();
    const { stars } = this.save.bazaar;
    this.clean = withoutMistakes && this.patience > 0;
    this.paid = payment(BAZAAR_DATA, stars, this.patience, this.upgrade('sign'), order.available);
    this.earned = earnedLabel(this.paid);
    let { bazaar } = this.save;
    if (this.clean) {
      const visit = addVisit(bazaar, BAZAAR_DATA, regular.id);
      bazaar = visit.save;
      if (visit.gift) this.newRegulars = [...this.newRegulars, regular];
    }
    this.setSave({
      ...recordAnswers(this.save, { game: 'bazaar', countsToday: withoutMistakes }),
      bazaar,
      coins: this.save.coins + this.paid.pay + this.paid.tip,
    });
    playSfx(this, 'correct');
    if (!order.available) {
      this.sayGoodbye("Oh, that's a pity. Goodbye!");
      return;
    }
    // Bez napiwku nie ma czego podwajać.
    if (this.paid.tip === 0) {
      this.sayGoodbye('Here you are. Goodbye!');
      return;
    }
    this.setPhase('paid');
    // Cierpliwość już się nie liczy, więc Czekuś nikomu nie przeszkadza (W-169).
    this.say('Here you are. Thank you!', () => {
      if (!this.isOverlayOpen()) this.peek.maybeShow();
    });
  }

  private askExtra(): void {
    if (this.phase !== 'paid') return;
    const order = createExtraOrder(this.context(), this.day!.shelf, this.customer().order);
    this.service = startService(order, false);
    this.setPhase('extra');
    this.say(order.text);
  }

  private finishExtra(success: boolean): void {
    const { tip } = this.paid;
    this.recordWords(practicedWords(this.service!));
    const change = success ? tip * (BAZAAR_DATA.extraTipFactor - 1) : -tip;
    this.paid = { pay: this.paid.pay, tip: tip + change };
    this.setSave({
      ...recordAnswers(this.save, { game: 'bazaar', countsToday: success }),
      coins: Math.max(0, this.save.coins + change),
    });
    this.earned = success ? text('bazaar.tipDoubled', { tip: change }) : text('bazaar.tipLost');
    playSfx(this, success ? 'win' : 'wrong');
    const reminder = this.service!.order.lines[0]!.good.en;
    this.sayGoodbye(success ? 'Great! Thank you! Goodbye!' : `No, I want the ${reminder}. Oh well, goodbye!`);
  }

  /** Pożegnanie, a po nim następny klient albo koniec dnia. */
  private sayGoodbye(english: string): void {
    this.setPhase('bye');
    let waited = false;
    let spoken = false;
    const next = (): void => {
      if (waited && spoken) this.nextCustomer();
    };
    this.say(english, () => {
      spoken = true;
      next();
    });
    const { token } = this;
    this.time.delayedCall(GOODBYE_MS, () => {
      if (token !== this.token) return;
      waited = true;
      next();
    });
  }

  private nextCustomer(): void {
    this.hush();
    this.tally = addService(this.tally, this.clean, this.paid);
    this.index += 1;
    if (this.index === this.guestBefore) this.openGuest();
    else if (this.index < this.day!.customers.length) this.greet();
    else this.endDay();
  }

  // --- Czekuś w kolejce (W-177) ---

  /** Bez cierpliwości i pomyłek: dzień i wynik się nie zmieniają. */
  private openGuest(): void {
    this.guestLine = null;
    playSfx(this, 'comic');
    this.setPhase('guest');
  }

  private askGuest(): void {
    if (this.phase !== 'guest' || this.guestLine !== null) return;
    this.guestLine = pickVisitorLine('queue', null, this.rng);
    this.setPhase('guest');
    this.sayGuest();
  }

  private sayGuest(): void {
    if (this.guestLine !== null) this.visitorVoice.say('queue', this.guestLine);
  }

  private leaveGuest(): void {
    if (this.phase !== 'guest') return;
    this.visitorVoice.stop();
    this.greet();
  }

  private endDay(): void {
    playLog.ended('bazaar');
    const clean = this.tally.results.filter(Boolean).length;
    const { save, newStar, newRecord } = finishDay(this.save.bazaar, BAZAAR_DATA, {
      clean,
      bestStreak: this.tally.bestStreak,
    });
    this.result = { newStar, newRecord };
    const day = { ...this.save, bazaar: save };
    const bonus = payKeyBonus(day, getChapter(), 'bazaar', 'coins', this.tally.coins);
    const award = this.saveWithAchievements(bonus.save);
    playSfx(this, 'win');
    this.setPhase('evening');
    this.achievementBanner.show(award);
    if (clean > 0) this.dance.maybeShow(award);
    showKeyBonus(this, 'coins', bonus.amount, () => this.dance.isOpen(), BONUS_OFFSET_X);
    if (clean > 0) {
      serveMeal(this, 'bazaar', this.save, (save) => this.setSave(save), {
        isCovered: () => this.dance.isOpen(),
        offsetX: BONUS_OFFSET_X,
      });
    }
  }

  private fishCoins(): number {
    return bazaarFishValue(this.save.harbour, HARBOUR_DATA, BAZAAR_DATA);
  }

  private sellFish(): void {
    const coins = this.fishCoins();
    if (coins === 0) return;
    playSfx(this, 'correct');
    this.setSave({
      harbour: { ...this.save.harbour, basket: {} },
      coins: this.save.coins + coins,
    });
  }

  // --- Rysowanie ---

  /** Bieżący pasek cierpliwości, jeśli ten ekran go ma. */
  private updatePatienceBar(): void {
    this.animate?.(this.patience);
  }

  protected drawScreen({ width, height, insets }: MiniGameScreen): void {
    const frame = layoutGameFrame(width, height, insets);
    this.frame = frame;
    this.backdrop.layout(frame);
    this.backdrop.showGifts(regularCustomers(this.save.bazaar, BAZAAR_DATA));
    const customers = this.isPlaying() ? this.day!.customers.map(({ regular }) => regular) : [];
    if (this.phase === 'guest') {
      const guest = visitorTexture(this, visitorHat(this.save.visitor));
      this.backdrop.showPeople(null, customers.slice(this.index), guest);
    } else {
      this.backdrop.showPeople(customers[this.index] ?? null, customers.slice(this.index + 1));
    }

    const sketch = this.clearView();
    this.animate = null;
    if (this.phase === 'morning') this.drawMorningScreen(sketch);
    else if (this.phase === 'regulars') this.drawRegularsScreen(sketch);
    else if (this.phase === 'evening') this.drawEveningScreen(sketch);
    else this.drawStall(sketch);
    this.updatePatienceBar();

    this.achievementBanner.setPosition(frame.x + 480, frame.y + 146);
  }

  private drawMorningScreen(sketch: Sketch): void {
    drawMorning(
      sketch,
      this.frame,
      {
        morning: this.morning,
        picks: this.picks,
        note: this.note,
        bazaar: this.save.bazaar,
        coins: this.save.coins,
      },
      {
        onExit: this.tapped(() => this.scene.start('Menu')),
        onHelp: this.tapped(() => this.openTutorial()),
        onRegulars: this.tapped(() => this.setPhase('regulars')),
        onShop: this.tapped(() => this.openShop()),
        onPick: this.tapped((index: number) => this.pickForNote(index)),
        onNote: this.tapped((index: number) => this.selectNote(index)),
        onOpen: this.tapped(() => this.openStall()),
      },
    );
  }

  private drawRegularsScreen(sketch: Sketch): void {
    drawRegulars(
      sketch,
      this.frame,
      { bazaar: this.save.bazaar, selectedId: this.selectedRegular },
      {
        onBack: this.tapped(() => this.setPhase('morning')),
        onSelect: this.tapped((id: string) => {
          this.selectedRegular = id;
          this.dirty = true;
        }),
      },
    );
  }

  private drawEveningScreen(sketch: Sketch): void {
    drawEvening(
      sketch,
      this.frame,
      {
        tally: this.tally,
        guests: this.day!.customers.map(({ regular }) => regular),
        bazaar: this.save.bazaar,
        ...this.result,
        newRegulars: this.newRegulars,
        fishCoins: this.fishCoins(),
      },
      {
        onSellFish: this.tapped(() => this.sellFish()),
        onNextDay: this.tapped(() => {
          this.achievementBanner.hide();
          this.startMorning();
        }),
        onBack: this.tapped(() => this.scene.start('Menu')),
      },
    );
  }

  private drawStall(sketch: Sketch): void {
    const { frame, service, price, speech } = this;
    const { regular: customer } = this.customer();
    const { shelf } = this.day!;
    drawTopBar(
      sketch,
      frame,
      {
        number: this.index + 1,
        tally: this.tally,
        stars: this.save.bazaar.stars,
        coins: this.save.coins,
        muted: isMuted(),
      },
      {
        onExit: this.tapped(() => {
          this.hush();
          this.exitConfirm.open();
        }),
        onHelp: this.tapped(() => this.openTutorial()),
        onMute: () => this.toggleMute(),
      },
    );
    if (this.phase === 'guest') {
      drawGuest(
        sketch,
        frame,
        {
          name: text('visitor.name'),
          speech: this.guestLine?.[getEnemyLineLang()] ?? null,
        },
        {
          onListen: this.tapped(() => this.sayGuest()),
          onAsk: this.tapped(() => this.askGuest()),
          onBye: this.tapped(() => this.leaveGuest()),
        },
      );
      return;
    }
    const onListen = this.tapped(() => this.repeat());
    if ((this.phase === 'serve' || this.phase === 'extra') && service !== null) {
      this.animate = drawServe(
        sketch,
        frame,
        {
          customer,
          speech,
          shelf,
          service,
          extra: this.phase === 'extra',
          teaLeft: this.teaLeft,
          teaAll: this.upgrade('tea'),
        },
        {
          onListen,
          onGive: this.tapped((item: ShelfItem) => {
            this.applyService(giveItem(this.service!, item));
          }),
          onTakeBack: this.tapped((index: number) => {
            this.applyService(takeBack(this.service!, index));
          }),
          onHandOver: this.tapped(() => this.applyService(handOver(this.service!))),
          onHaveNot: this.tapped(() => this.applyService(sayHaveNot(this.service!))),
          onTea: this.tapped(() => this.pourTea()),
        },
      );
    } else if (this.phase === 'price' && price !== null && service !== null) {
      this.animate = drawPrice(
        sketch,
        frame,
        { customer, speech, price, service, shelf, wrong: this.wrongPrices },
        {
          onListen,
          onPick: this.tapped((index: number) => this.pickPrice(index)),
        },
      );
    } else {
      drawPaid(
        sketch,
        frame,
        { customer, speech, earned: this.earned, offer: this.phase === 'paid' },
        {
          onListen,
          onExtra: this.tapped(() => this.askExtra()),
          onBye: this.tapped(() => {
            this.sayGoodbye('Goodbye!');
          }),
        },
      );
    }
  }
}
