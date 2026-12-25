import Phaser from 'phaser';
import { awardAchievements } from '../systems/achievements';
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
import { ALL_WORDS, BAZAAR_DATA, HARBOUR_DATA, wordsUpToChapter } from '../systems/gameData';
import { layoutHarbour, type HarbourFrame } from '../systems/harbourLayout';
import {
  NEW_ROUND_INPUT_DELAY_MS,
  OVERLAY_INPUT_DELAY_MS,
  inputReadyAt,
  isInputReady,
} from '../systems/mineTiming';
import { createRng, type Rng } from '../systems/rng';
import { loadSave, writeSave, type SaveData } from '../systems/save';
import { getChapter } from '../systems/settings';
import { isMuted, toggleMuted } from '../systems/sfx';
import { cancelSpeech, speakEnglish } from '../systems/speech';
import { addRightAnswer } from '../systems/stats';
import { text } from '../systems/texts';
import { countMasteredWords, localDateKey, recordWordAnswer } from '../systems/wordStages';
import { AchievementBanner } from '../ui/achievementBanner';
import { BazaarBackdrop } from '../ui/bazaarBackdrop';
import { BazaarShop } from '../ui/bazaarShop';
import { BazaarTutorial } from '../ui/bazaarTutorial';
import {
  drawEvening,
  drawMorning,
  drawPaid,
  drawPrice,
  drawRegulars,
  drawServe,
  drawTopBar,
  earnedLabel,
} from '../ui/bazaarViews';
import { ExitConfirm } from '../ui/exitConfirm';
import { readSafeAreaInsets } from '../ui/safeArea';
import { playSfx } from '../ui/sfxPlayer';
import { Sketch } from '../ui/sketch';
import { speakThen } from '../ui/speakThen';
import { updateTextResolution } from '../ui/textResolution';
import { VisitorPeek } from '../ui/visitorPeek';

const BACKGROUND = 0x8a5236;
/** Pożegnanie widać co najmniej tyle, także przy wyciszonym dźwięku. */
const GOODBYE_MS = 1300;
/** Pętla przeglądarki po powrocie z tła potrafi podać ogromne delta. */
const MAX_DELTA_MS = 50;

/**
 * Ekrany bazaru. W dniu: `serve` (prośba), `price` (cena), `paid` (zapłata
 * i „Anything else?”), `extra` (dodatkowa prośba) i `bye` (pożegnanie).
 */
type Phase = 'morning' | 'regulars' | 'serve' | 'price' | 'paid' | 'extra' | 'bye' | 'evening';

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
export class BazaarScene extends Phaser.Scene {
  private save!: SaveData;
  private rng!: Rng;
  private phase: Phase = 'morning';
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

  private frame!: HarbourFrame;
  private backdrop!: BazaarBackdrop;
  private peek!: VisitorPeek;
  private view!: Phaser.GameObjects.Container;
  private tutorial!: BazaarTutorial;
  private shop!: BazaarShop;
  private exitConfirm!: ExitConfirm;
  private achievementBanner!: AchievementBanner;

  private dirty = true;
  private animate: ((patience: number) => void) | null = null;
  private readyAt = 0;
  /** Klient jeszcze mówi, więc cierpliwość stoi. */
  private speaking = false;
  /** Numer wypowiedzi: spóźniony koniec poprzedniej nic nie zmienia. */
  private token = 0;

  constructor() {
    super('Bazaar');
  }

  create(): void {
    this.cameras.main.setBackgroundColor(BACKGROUND);
    this.save = loadSave();
    this.rng = createRng(Date.now() >>> 0);
    this.selectedRegular = BAZAAR_DATA.regulars[0]!.id;
    this.animate = null;

    this.backdrop = new BazaarBackdrop(this);
    this.view = this.add.container(0, 0).setDepth(10);
    this.peek = new VisitorPeek(this, {
      place: 'bazaar',
      getSave: () => this.save,
      setSave: (save) => this.setSave(save),
    });
    this.tutorial = new BazaarTutorial(this, () => this.closeTutorial());
    this.shop = new BazaarShop(this, {
      getBazaar: () => this.save.bazaar,
      getCoins: () => this.save.coins,
      getMasteredWords: () => this.masteredWords(),
      onBuy: (id) => this.buyUpgrade(id),
      onExchange: () => this.exchange(),
      onClose: () => {
        this.shop.close();
        this.resume();
      },
    });
    this.achievementBanner = new AchievementBanner(this);
    this.exitConfirm = new ExitConfirm(this, {
      texts: {
        title: 'bazaar.exit.title',
        body: 'bazaar.exit.body',
        stay: 'bazaar.exit.stay',
        leave: 'bazaar.exit.leave',
      },
      canOpen: () => this.isSelling() && !this.isOverlayOpen(),
      onLeave: () => {
        this.exitConfirm.close();
        this.startMorning();
      },
      onClose: () => this.resume(),
    });

    this.startMorning();
    if (!this.save.bazaarTutorialSeen) this.openTutorial();
    this.redraw();
    this.scale.on(Phaser.Scale.Events.RESIZE, this.redraw, this);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.scale.off(Phaser.Scale.Events.RESIZE, this.redraw, this);
      cancelSpeech();
    });
  }

  override update(_time: number, delta: number): void {
    this.losePatience(delta);
    if (this.dirty) this.redraw();
    this.updatePatienceBar();
  }

  // --- Stan ---

  private isSelling(): boolean {
    return this.phase !== 'morning' && this.phase !== 'regulars' && this.phase !== 'evening';
  }

  private isOverlayOpen(): boolean {
    return this.tutorial.isOpen() || this.shop.isOpen() || this.exitConfirm.isOpen();
  }

  private canTap(): boolean {
    return !this.isOverlayOpen() && isInputReady(this.time.now, this.readyAt);
  }

  /** Dotknięcie działa tylko bez okienka i po krótkiej chwili od zmiany ekranu. */
  private tapped(action: () => void): () => void {
    return () => {
      if (this.canTap()) action();
    };
  }

  private masteredWords(): number {
    return countMasteredWords(this.save.words, ALL_WORDS);
  }

  private upgrade(id: BazaarUpgradeId): number {
    return bazaarUpgradeValue(BAZAAR_DATA, id, this.save.bazaar.upgrades[id]);
  }

  private setSave(change: Partial<SaveData>): void {
    this.save = { ...this.save, ...change };
    writeSave(this.save);
    this.dirty = true;
  }

  private setPhase(phase: Phase): void {
    this.peek.leave();
    this.phase = phase;
    this.readyAt = inputReadyAt(this.time.now, NEW_ROUND_INPUT_DELAY_MS);
    this.dirty = true;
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
    this.achievementBanner.hide();
    const context = this.context();
    this.day = createDay(context, this.morning, packStall(context, this.morning, this.picks));
    this.tally = createTally();
    this.newRegulars = [];
    this.index = 0;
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

  private openTutorial(): void {
    if (this.isOverlayOpen()) return;
    this.hush();
    this.tutorial.open();
    this.dirty = true;
  }

  private closeTutorial(): void {
    this.tutorial.close();
    if (!this.save.bazaarTutorialSeen) this.setSave({ bazaarTutorialSeen: true });
    this.resume();
  }

  private resume(): void {
    this.readyAt = inputReadyAt(this.time.now, OVERLAY_INPUT_DELAY_MS);
    this.dirty = true;
    // Okienko uciszyło klienta, więc mówi jeszcze raz.
    if (this.phase === 'bye') this.sayGoodbye(this.speech);
    else if (this.isSelling()) this.say(this.speech);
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
    const today = localDateKey(new Date());
    // Liczby pojawiają się od pierwszego rozdziału; późniejszych słówek nie zapisujemy.
    const known = new Set(wordsUpToChapter(getChapter()).map(({ id }) => id));
    let { words } = this.save;
    for (const [ids, good] of [[right, true], [wrong, false]] as const) {
      for (const id of ids) {
        if (known.has(id)) words = recordWordAnswer(words, id, good, 'bazaar', today);
      }
    }
    this.setSave({ words });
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
    let { bazaar, days } = this.save;
    if (this.clean) {
      const visit = addVisit(bazaar, BAZAAR_DATA, regular.id);
      bazaar = visit.save;
      if (visit.gift) this.newRegulars = [...this.newRegulars, regular];
    }
    if (withoutMistakes) days = addRightAnswer(days, localDateKey(new Date()));
    this.setSave({ bazaar, days, coins: this.save.coins + this.paid.pay + this.paid.tip });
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
      coins: Math.max(0, this.save.coins + change),
      ...(success ? { days: addRightAnswer(this.save.days, localDateKey(new Date())) } : {}),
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
    if (this.index < this.day!.customers.length) this.greet();
    else this.endDay();
  }

  private endDay(): void {
    const clean = this.tally.results.filter(Boolean).length;
    const { save, newStar, newRecord } = finishDay(this.save.bazaar, BAZAAR_DATA, {
      clean,
      bestStreak: this.tally.bestStreak,
    });
    this.result = { newStar, newRecord };
    const award = awardAchievements({ ...this.save, bazaar: save }, localDateKey(new Date()));
    this.setSave(award.save);
    playSfx(this, 'win');
    this.setPhase('evening');
    this.achievementBanner.show(award);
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

  private redraw(): void {
    this.dirty = false;
    const { width, height } = this.scale;
    const insets = readSafeAreaInsets();
    updateTextResolution(this);
    const frame = layoutHarbour(width, height, insets);
    this.frame = frame;
    this.backdrop.layout(frame);
    this.backdrop.showGifts(regularCustomers(this.save.bazaar, BAZAAR_DATA));
    const customers = this.isSelling() ? this.day!.customers.map(({ regular }) => regular) : [];
    this.backdrop.showPeople(customers[this.index] ?? null, customers.slice(this.index + 1));

    this.view.removeAll(true);
    this.animate = null;
    const sketch = new Sketch(this, this.view);
    if (this.phase === 'morning') this.drawMorningScreen(sketch);
    else if (this.phase === 'regulars') this.drawRegularsScreen(sketch);
    else if (this.phase === 'evening') this.drawEveningScreen(sketch);
    else this.drawStall(sketch);
    this.updatePatienceBar();

    this.achievementBanner.setPosition(frame.x + 480, frame.y + 146);
    this.tutorial.layout(width, height, insets);
    this.shop.layout(width, height, insets);
    this.exitConfirm.layout(Math.round(width / 2), width, height);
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
        onShop: this.tapped(() => {
          this.shop.open();
          this.dirty = true;
        }),
        onPick: (index) => {
          if (this.canTap()) this.pickForNote(index);
        },
        onNote: (index) => {
          if (this.canTap()) this.selectNote(index);
        },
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
        onSelect: (id) => {
          if (!this.canTap()) return;
          this.selectedRegular = id;
          this.dirty = true;
        },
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
        onExit: () => {
          if (!this.canTap()) return;
          this.hush();
          this.exitConfirm.open();
        },
        onHelp: this.tapped(() => this.openTutorial()),
        onMute: () => {
          if (this.isOverlayOpen()) return;
          if (toggleMuted()) cancelSpeech();
          this.dirty = true;
        },
      },
    );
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
          onGive: (item) => {
            if (this.canTap()) this.applyService(giveItem(this.service!, item));
          },
          onTakeBack: (index) => {
            if (this.canTap()) this.applyService(takeBack(this.service!, index));
          },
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
          onPick: (index) => {
            if (this.canTap()) this.pickPrice(index);
          },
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
