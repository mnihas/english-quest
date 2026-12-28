import Phaser from 'phaser';
import { APP_VERSION, BUILD_ID, BUILD_NUMBER, COMMIT_SHA } from '../buildInfo';
import { ALL_WORDS, BAZAAR_DATA, FORGE_DATA, GAMES, HARBOUR_DATA, chapterWords } from '../systems/gameData';
import { gameLock, nextSentenceLesson, type GameLock } from '../systems/gameKeys';
import { GAME_SCENES } from '../systems/gameScenes';
import { localizedText } from '../systems/i18n';
import { introScroll } from '../systems/intro';
import { gameIconTextureKey } from '../systems/assets';
import { chapterName } from '../systems/chapterText';
import { legendProgress, openLegends } from '../systems/legends';
import { layoutMenu, scrollToCard, snapScroll, type MenuLayout } from '../systems/menuLayout';
import { bazaarMedal, regularsProgress } from '../systems/bazaarSave';
import { fishAlbumProgress } from '../systems/harbourSave';
import { albumProgress, forgeMedal } from '../systems/forgeAlbum';
import { mineForChapter } from '../systems/mine';
import type { Medal } from '../systems/mine';
import { playLog } from '../systems/playLog';
import { loadSave, writeSave } from '../systems/save';
import type { SaveData } from '../systems/save';
import { createRng, type Rng } from '../systems/rng';
import { schoolProgress } from '../systems/school';
import { getChapter, getUiLang } from '../systems/settings';
import { SEA_COLOR } from '../systems/worldMapArt';
import { text } from '../systems/texts';
import type { GameEntry } from '../systems/types';
import { formatVersionLabel } from '../systems/version';
import { isJokeTime, visitorHat } from '../systems/visitor';
import { ensureWish, isFull } from '../systems/visitorMeals';
import { countMasteredWords, countWordStages, localDateKey } from '../systems/wordStages';
import { ChapterPicker } from '../ui/chapterPicker';
import { ExitConfirm } from '../ui/exitConfirm';
import { GameCard, type GameCardMedal } from '../ui/gameCard';
import { IntroTour } from '../ui/introTour';
import { paintArrowIcon, paintGearIcon, paintProgressIcon } from '../ui/icons';
import { PixelButton } from '../ui/pixelButton';
import { pauseMenuMusic, updateMenuMusic } from '../ui/menuMusic';
import { takeOpened } from '../ui/openedLocks';
import { RealmBar } from '../ui/realmBar';
import { readSafeAreaInsets } from '../ui/safeArea';
import { StartPrompt } from '../ui/startPrompt';
import { playSfx } from '../ui/sfxPlayer';
import { SettingsOverlay } from '../ui/SettingsOverlay';
import { crispText, updateTextResolution } from '../ui/textResolution';
import { TEXT_COLORS, bodyStyle, fitTileLabel, titleSize, titleStyle } from '../ui/textStyles';
import { Visitor } from '../ui/visitor';
import { showPendingMeal } from '../ui/visitorMeal';
import { requestBubble } from '../ui/visitorRequest';
import { preloadVisitorVoice } from '../ui/visitorVoice';
import { VisitorNap } from '../ui/visitorNap';
import { WorldMap } from '../ui/worldMap';

const GEAR_SIZE = 56;
const PANEL_FILL = 0x14121f;
const PANEL_ALPHA = 0.88;
const BAR_RADIUS = 10;
const VERSION_RADIUS = 8;
/** Szerokość tła pod napisem wersji — tekst + zapas po obu stronach. */
const VERSION_PAD = 16;
/** Tyle pikseli musi przejechać palec, żeby przesuwał mapę zamiast wybierać grę. */
const DRAG_START = 14;
/** Nad polami gier, bo ich pole dotyku sięga aż na budynki. */
const VISITOR_DEPTH = 11;
const SCROLL_MS = 260;
/** Gra wybrana ostatnio: po powrocie mapa pokazuje jej pole (W-144). */
let lastGameId: string | null = null;
/** Gracz poprosił o wprowadzenie jeszcze raz w „Ustawieniach” (W-199). */
let replayIntro = false;

/**
 * Ekran główny (W-109): mapa wyspy z tytułem i paskiem krainy na górze,
 * wyborem rozdziału (W-116), wersją na dole, zębatką ustawień i polami gier z `games.json`
 * (Arena, Szkoła, Kuźnia, Bazar, Kopalnia i Przystań). Pola wskazują miejsca na mapie (W-104), a mapę
 * z polami przesuwa się palcem albo strzałką (W-144).
 */
export class MenuScene extends Phaser.Scene {
  private worldMap!: WorldMap;
  private visitor: Visitor | null = null;
  /** Czekuś oprowadza po mapie (W-199). */
  private intro: IntroTour | null = null;
  /** Czekuś śpiący na polu gry o tym numerze (W-180). */
  private nap: { readonly visitor: VisitorNap; readonly card: number } | null = null;
  private topBarPanel!: Phaser.GameObjects.Graphics;
  private title!: Phaser.GameObjects.Text;
  private mastered!: Phaser.GameObjects.Text;
  private realmBar!: RealmBar;
  private versionPanel!: Phaser.GameObjects.Graphics;
  private version!: Phaser.GameObjects.Text;
  private chapterButton!: PixelButton;
  private chapterPicker!: ChapterPicker;
  private progressButton!: PixelButton;
  private gearButton!: PixelButton;
  private settingsOverlay!: SettingsOverlay;
  private startPrompt!: StartPrompt;
  /** Zapowiedź lekcji po dotknięciu zamkniętej gry (W-186). */
  private keyNotice!: ExitConfirm;
  private wanted: { readonly entry: GameEntry; readonly lock: GameLock } | null = null;
  private cards: GameCard[] = [];
  private save!: SaveData;
  private starting = false;
  private menuLayout!: MenuLayout;
  private scrollLeftButton!: PixelButton;
  private scrollRightButton!: PixelButton;
  /** Przesunięcie mapy i pól gier w lewo (W-144). */
  private scroll = 0;
  private scrollTween: Phaser.Tweens.Tween | null = null;
  private drag: { startX: number; startScroll: number; moved: boolean } | null = null;

  constructor() {
    super('Menu');
  }

  create(): void {
    this.cameras.main.setBackgroundColor(SEA_COLOR);
    updateTextResolution(this);
    this.starting = false;
    this.save = loadSave();
    // Każda gra wraca na mapę, więc tu gra zauważa, że wielka ryba zaczęła brać (W-194).
    const withLegends = openLegends(this.save);
    if (withLegends !== this.save) writeSave(withLegends);
    this.save = withLegends;

    this.worldMap = new WorldMap(this);
    this.visitor = null;
    this.nap = null;
    this.topBarPanel = this.add.graphics().setDepth(9);
    this.title = crispText(this, 0, 0, text('app.title'), titleStyle(24, TEXT_COLORS.title, {
        align: 'left',
      }))
      .setOrigin(0, 0)
      .setPadding(3)
      .setDepth(10);
    this.mastered = crispText(this, 0, 0, '', bodyStyle(24, TEXT_COLORS.body, {
        align: 'right',
      }))
      .setOrigin(1, 0)
      .setPadding(2)
      .setDepth(10);
    this.realmBar = new RealmBar(this, 10, { showLabel: false, barHeight: 18 });

    this.versionPanel = this.add.graphics().setDepth(9);
    this.version = crispText(
      this,
      0,
      0,
      formatVersionLabel(APP_VERSION, BUILD_NUMBER, COMMIT_SHA, BUILD_ID),
      bodyStyle(20, TEXT_COLORS.version, { align: 'center' }),
    )
      .setOrigin(0.5)
      .setPadding(2)
      .setDepth(10);

    this.settingsOverlay = new SettingsOverlay(
      this,
      () => {
        this.refreshTexts();
        updateMenuMusic(this);
      },
      // Po „Zacznij od nowa” (W-112) przeładowujemy stronę: każda scena i moduł
      // startują od czystego zapisu, bez resztek starego stanu w pamięci.
      () => window.location.reload(),
      () => {
        replayIntro = true;
        this.scene.restart();
      },
    );
    this.intro = null;
    this.startPrompt = new StartPrompt(this, () => this.openIntro());
    this.wanted = null;
    this.keyNotice = new ExitConfirm(this, {
      texts: {
        title: 'keys.needed.title',
        body: 'keys.needed.body',
        stay: 'keys.needed.stay',
        leave: 'keys.needed.go',
      },
      leaveTone: 'accent',
      params: () => this.keyNoticeParams(),
      canOpen: () => !this.isBusy(),
      onLeave: () => this.goToLesson(),
      onClose: () => undefined,
    });
    this.chapterPicker = new ChapterPicker(this, () => this.refreshTexts());
    this.chapterButton = new PixelButton(this, { onClick: () => this.openChapterPicker() });
    this.chapterButton.setTone('accent');
    this.chapterButton.root.setDepth(20);
    this.progressButton = new PixelButton(this, {
      icon: paintProgressIcon,
      label: text('stats.title'),
      onClick: () => this.openProgress(),
    });
    this.progressButton.root.setDepth(20);
    this.gearButton = new PixelButton(this, {
      icon: paintGearIcon,
      onClick: () => this.openSettings(),
    });
    this.gearButton.root.setDepth(20);

    this.cards = GAMES.map(
      (entry) =>
        new GameCard(this, {
          entry,
          iconTexture: gameIconTextureKey(entry.id),
          onClick: () => this.chooseGame(entry),
        }),
    );
    for (const card of this.cards) card.setDepth(10);

    this.scrollLeftButton = new PixelButton(this, {
      icon: paintArrowIcon(-1),
      onClick: () => this.scrollBy(-1),
    });
    this.scrollRightButton = new PixelButton(this, {
      icon: paintArrowIcon(1),
      onClick: () => this.scrollBy(1),
    });
    for (const button of [this.scrollLeftButton, this.scrollRightButton]) button.root.setDepth(20);
    this.scrollTween = null;
    this.drag = null;
    this.scroll = 0;

    this.refreshTexts();
    const opened = takeOpened(this);
    const last = GAMES.findIndex((entry) => entry.id === (opened[0] ?? lastGameId));
    this.setScroll(scrollToCard(this.menuLayout, Math.max(0, last), 0));
    if (!this.needsIntro()) this.inviteCzekus();
    else if (!this.startPrompt.isOpen()) this.openIntro();
    this.cards.forEach((card, index) => {
      const first = GAMES[index]!.id === opened[0];
      if (opened.includes(GAMES[index]!.id)) card.breakLock(() => first && playSfx(this, 'special'));
    });

    showPendingMeal(this);

    // Muzyka gra tylko na tym ekranie (W-153).
    updateMenuMusic(this);

    // iOS odblokowuje mowę dopiero po dotknięciu. Robimy to raz po wczytaniu
    // strony: przy pierwszym POINTER_DOWN i jeszcze raz przy pierwszym POINTER_UP
    // (dotknięcie od razu pola gry też się liczy).
    this.input.on(Phaser.Input.Events.POINTER_DOWN, this.onPointerDown, this);
    this.input.on(Phaser.Input.Events.POINTER_MOVE, this.onPointerMove, this);
    this.input.on(Phaser.Input.Events.POINTER_UP, this.onPointerUp, this);
    this.input.on(Phaser.Input.Events.POINTER_UP_OUTSIDE, this.onPointerUp, this);

    this.scale.on(Phaser.Scale.Events.RESIZE, this.layout, this);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      pauseMenuMusic();
      this.scale.off(Phaser.Scale.Events.RESIZE, this.layout, this);
      this.input.off(Phaser.Input.Events.POINTER_DOWN, this.onPointerDown, this);
      this.input.off(Phaser.Input.Events.POINTER_MOVE, this.onPointerMove, this);
      this.input.off(Phaser.Input.Events.POINTER_UP, this.onPointerUp, this);
      this.input.off(Phaser.Input.Events.POINTER_UP_OUTSIDE, this.onPointerUp, this);
    });
  }

  private layout(): void {
    updateTextResolution(this);
    const width = this.scale.width;
    const height = this.scale.height;
    for (const game of GAMES) {
      const key = gameIconTextureKey(game.id);
      if (this.textures.exists(key)) {
        this.textures.get(key).setFilter(Phaser.Textures.FilterMode.NEAREST);
      }
    }
    const l = layoutMenu(width, height, readSafeAreaInsets(), GAMES.length);

    this.menuLayout = l;

    this.topBarPanel.clear();
    this.topBarPanel.fillStyle(PANEL_FILL, PANEL_ALPHA);
    this.topBarPanel.fillRoundedRect(
      l.topBar.x,
      l.topBar.y,
      l.topBar.width,
      l.topBar.height,
      BAR_RADIUS,
    );
    this.title
      .setFontSize(titleSize(l.titleSize))
      .setPosition(l.title.x, l.title.y + Math.round((24 - l.titleSize) / 2));
    this.mastered.setPosition(l.mastered.x + l.mastered.width, l.mastered.y);
    this.realmBar.setRect(l.realm.x, l.realm.y, l.realm.width, l.realm.height);

    const versionBgWidth = Math.min(l.version.width, Math.ceil(this.version.width) + VERSION_PAD);
    const versionCenterX = Math.round(l.version.x + l.version.width / 2);
    this.versionPanel.clear();
    this.versionPanel.fillStyle(PANEL_FILL, PANEL_ALPHA);
    this.versionPanel.fillRoundedRect(
      Math.round(versionCenterX - versionBgWidth / 2),
      l.version.y,
      versionBgWidth,
      l.version.height,
      VERSION_RADIUS,
    );
    this.version.setPosition(versionCenterX, l.version.y + l.version.height / 2);

    const chapterLabel = fitTileLabel(chapterName(getChapter()), l.chapter.width - 16, 26);
    this.chapterButton.setLabel(chapterLabel.text);
    this.chapterButton.setRect(
      l.chapter.x + l.chapter.width / 2,
      l.chapter.y + l.chapter.height / 2,
      l.chapter.width,
      l.chapter.height,
      chapterLabel.size,
    );
    this.progressButton.setRect(
      l.progress.x + l.progress.width / 2,
      l.progress.y + l.progress.height / 2,
      l.progress.width,
      l.progress.height,
      26,
    );
    this.gearButton.setRect(
      l.gear.x + GEAR_SIZE / 2,
      l.gear.y + GEAR_SIZE / 2,
      GEAR_SIZE,
      GEAR_SIZE,
      24,
    );
    for (const [button, place] of [
      [this.scrollLeftButton, l.scrollLeft],
      [this.scrollRightButton, l.scrollRight],
    ] as const) {
      button.setRect(
        place.x + place.width / 2,
        place.y + place.height / 2,
        place.width,
        place.height,
        24,
      );
    }
    this.scrollTween?.stop();
    if (this.intro !== null) this.scroll = introScroll(this.intro.step(), l);
    this.setScroll(this.drag === null ? snapScroll(this.scroll, l) : this.scroll);
    if (this.settingsOverlay.isOpen()) this.settingsOverlay.layout();
    this.chapterPicker.layout();
    this.startPrompt.layout();
    this.keyNotice.layout(Math.round(width / 2), width, height);
  }

  /** Odświeża napisy, rekordy i pasek krainy po zmianie języka gry (W-93). */
  private refreshTexts(): void {
    this.save = loadSave();
    const counts = countWordStages(this.save.words, chapterWords(getChapter()));
    this.title.setText(text('app.title'));
    this.progressButton.setLabel(text('stats.title'));
    this.mastered.setText(text('realm.label', { n: counts.mastered, total: counts.total }));
    this.realmBar.update(counts);
    playLog.opened(
      GAMES.filter((game) => gameLock(game, this.save.school, getChapter()) === null).map(
        (game) => game.id,
      ),
    );
    for (let index = 0; index < this.cards.length; index += 1) {
      const entry = GAMES[index];
      if (entry === undefined) continue;
      const lock = gameLock(entry, this.save.school, getChapter());
      if (lock === null) {
        const next = nextSentenceLesson(entry.id, this.save.school, getChapter());
        const title = next === null ? null : (localizedText(next.title, getUiLang()) ?? '');
        this.cards[index]!.refresh(
          this.detailFor(entry),
          this.medalFor(entry),
          false,
          this.isLegendWaiting(entry)
            ? text('menu.legendReady')
            : title === null
              ? ''
              : text('menu.newSentences', { title }),
        );
        continue;
      }
      const title = localizedText(lock.lesson.title, getUiLang()) ?? '';
      this.cards[index]!.refresh(
        text('menu.lock.lesson', { title }),
        { id: 'lock', label: text('menu.lock.count', { n: lock.n, total: lock.total }) },
        true,
      );
    }
    // Inny zestaw albo język zmienia lekcję i słowa w prośbie Czekusia.
    this.visitor?.refreshIdle();
    this.layout();
  }

  /** Wielka ryba zestawu czeka w otwartej przystani (W-194). */
  private isLegendWaiting(entry: GameEntry): boolean {
    return entry.id === 'harbour' && legendProgress(this.save, getChapter()).state === 'ready';
  }

  private detailFor(entry: GameEntry): string {
    if (entry.id === 'bazaar') {
      return text(entry.detailKey, regularsProgress(this.save.bazaar, BAZAAR_DATA));
    }
    if (entry.id === 'harbour') {
      return text(entry.detailKey, fishAlbumProgress(this.save.harbour, HARBOUR_DATA));
    }
    if (entry.id === 'forge') {
      return text(entry.detailKey, albumProgress(this.save.forge, FORGE_DATA));
    }
    if (entry.id === 'school') return text(entry.detailKey, schoolProgress(this.save.school));
    if (entry.id === 'mine') {
      const deepest = mineForChapter(this.save.mine, getChapter()).deepestLevel;
      return deepest > 0
        ? text('menu.mineDetail', { n: deepest })
        : text('menu.mineNoRecord');
    }
    return text(entry.detailKey, { n: this.save.records.longestCombo });
  }

  private medalFor(entry: GameEntry): GameCardMedal | null {
    // Szkoła zamiast medalu ma gwiazdki lekcji (W-155).
    if (entry.id === 'school') {
      return { id: 'stars', label: text('school.stars', schoolProgress(this.save.school)) };
    }
    let id: Medal;
    if (entry.id === 'forge') id = forgeMedal(this.save.forge, FORGE_DATA);
    else if (entry.id === 'mine') id = mineForChapter(this.save.mine, getChapter()).bestMedal;
    else if (entry.id === 'bazaar') {
      id = bazaarMedal(this.save.bazaar, BAZAAR_DATA, countMasteredWords(this.save.words, ALL_WORDS));
    } else return null;
    return { id, label: text(`menu.medal.${id}`) };
  }

  private needsIntro(): boolean {
    return replayIntro || !this.save.introSeen;
  }

  /** Wprowadzenie dla nowego gracza, po napisie „Dotknij, aby zacząć” (W-199). */
  private openIntro(): void {
    if (!this.needsIntro() || this.intro !== null) return;
    // Pierwsza lekcja otwiera przystań, którą Czekuś przed chwilą pokazał.
    const entry = GAMES.find((game) => game.id === 'harbour')!;
    const lock = gameLock(entry, this.save.school, getChapter());
    this.intro = new IntroTour(this, {
      hasLesson: lock !== null,
      hat: visitorHat(this.save.visitor),
      onStep: (step) => {
        this.scrollTween?.stop();
        this.setScroll(introScroll(step, this.menuLayout));
      },
      onEnd: (learn) => {
        this.intro = null;
        replayIntro = false;
        this.save = { ...this.save, introSeen: true };
        writeSave(this.save);
        if (!learn || lock === null) {
          this.inviteCzekus();
          return;
        }
        this.wanted = { entry, lock };
        this.goToLesson();
      },
    });
    this.intro.start();
  }

  /** Czekuś siedzi na mapie z prośbą (W-200); najedzony śpi, a czasem na polu gry (W-180). */
  private inviteCzekus(): void {
    const rng = createRng(Date.now() >>> 0);
    if (!isFull(this.save, localDateKey(new Date())) || !isJokeTime(rng, 'nap')) {
      this.inviteVisitor();
      return;
    }
    const { cards, safeLeft, safeRight } = this.menuLayout;
    const visible = cards.flatMap(({ x, width }, index) => {
      const left = x - this.scroll;
      const free = !this.cards[index]!.hasNote();
      return free && left >= safeLeft && left + width <= safeRight ? [index] : [];
    });
    const visitor = new VisitorNap(this, {
      hat: visitorHat(this.save.visitor),
      depth: VISITOR_DEPTH,
      rng,
      canWake: () => this.canTouchCzekus(),
      onGone: () => {
        this.nap = null;
        this.inviteVisitor();
      },
    });
    this.nap = { visitor, card: visible.length > 0 ? rng.pick(visible) : 0 };
    this.setScroll(this.scroll);
  }

  private inviteVisitor(): void {
    const rng = createRng(Date.now() >>> 0);
    preloadVisitorVoice(this, 'map');
    this.visitor = new Visitor(
      this,
      {
        place: 'map',
        depth: VISITOR_DEPTH,
        asleep: isFull(this.save, localDateKey(new Date())),
        idleBubble: () => this.askForFood(rng),
        canTalk: () => this.canTouchCzekus(),
        getSave: () => this.save,
        setSave: (save) => {
          this.save = save;
          writeSave(save);
        },
      },
      rng,
    );
    this.setScroll(this.scroll);
  }

  /** Dymek z prośbą; dotknięty prowadzi do gry albo do brakującej lekcji (W-200). */
  private askForFood(rng: Rng): Phaser.GameObjects.Container {
    const { save, wish } = ensureWish(this.save, getChapter(), localDateKey(new Date()), rng);
    if (save !== this.save) {
      this.save = save;
      writeSave(save);
    }
    return requestBubble(this, wish, save.visitor.meal.bites, () => {
      if (wish !== null && this.canTouchCzekus()) this.chooseGame(wish.game);
    }).setDepth(VISITOR_DEPTH);
  }

  private canTouchCzekus(): boolean {
    return !this.isBusy() && this.drag?.moved !== true;
  }

  // --- Przesuwanie mapy (W-144) ---

  private setScroll(scroll: number): void {
    const l = this.menuLayout;
    this.scroll = Math.min(l.scrollMax, Math.max(0, scroll));
    const centers = l.cards.map((card) => card.x + card.width / 2 - this.scroll);
    this.worldMap.layout(
      GAMES.map((game) => game.id),
      centers,
      l.cards[0]?.y ?? l.height / 2,
      (l.safeLeft + l.safeRight) / 2,
    );
    // Czekuś idzie za graczem: siedzi w przerwie za środkowym z widocznych pól (W-200).
    const gap = Math.min(l.cards.length - 2, Math.round(this.scroll / l.cardStep) + 1);
    const beside = l.cards[gap]!;
    const gapX = beside.x + (beside.width + l.cardStep) / 2 - this.scroll;
    this.visitor?.setPosition(gapX, this.worldMap.visitorGroundY());
    this.cards.forEach((card, index) => {
      const place = l.cards[index]!;
      card.setRect(place.x - this.scroll, place.y, place.width, place.height);
      if (index === this.nap?.card) this.nap.visitor.setCard({ ...place, x: place.x - this.scroll });
    });
    this.scrollLeftButton.setVisible(this.intro === null && this.scroll > 1);
    this.scrollRightButton.setVisible(this.intro === null && this.scroll < l.scrollMax - 1);
    this.intro?.place(l, this.scroll);
  }

  private glideTo(target: number): void {
    this.scrollTween?.stop();
    this.scrollTween = this.tweens.addCounter({
      from: this.scroll,
      to: target,
      duration: SCROLL_MS,
      ease: 'Quad.easeOut',
      onUpdate: (tween) => {
        if (this.drag === null) this.setScroll(tween.getValue() ?? target);
      },
    });
  }

  private scrollBy(direction: 1 | -1): void {
    if (this.isBusy()) return;
    this.glideTo(snapScroll(this.scroll + direction * this.menuLayout.cardStep, this.menuLayout));
  }

  private onPointerDown(pointer: Phaser.Input.Pointer): void {
    const { cards, scrollMax } = this.menuLayout;
    if (this.isBusy() || scrollMax === 0 || pointer.y < (cards[0]?.y ?? 0)) return;
    this.drag = { startX: pointer.x, startScroll: this.scroll, moved: false };
  }

  private onPointerMove(pointer: Phaser.Input.Pointer): void {
    const { drag } = this;
    if (drag === null || !pointer.isDown) return;
    const distance = pointer.x - drag.startX;
    if (!drag.moved && Math.abs(distance) < DRAG_START) return;
    if (!drag.moved) {
      drag.moved = true;
      for (const card of this.cards) card.cancelPress();
    }
    this.setScroll(drag.startScroll - distance);
  }

  private onPointerUp(): void {
    const { drag } = this;
    this.drag = null;
    if (drag?.moved !== true) return;
    const moved = this.scroll - drag.startScroll;
    // Krótkie machnięcie palcem też przesuwa mapę o jedno pole.
    const push = Math.abs(moved) > 40 ? Math.sign(moved) * this.menuLayout.cardStep * 0.4 : 0;
    this.glideTo(snapScroll(this.scroll + push, this.menuLayout));
  }

  private openSettings(): void {
    if (this.isBusy()) return;
    this.settingsOverlay.show();
  }

  private openChapterPicker(): void {
    if (this.isBusy()) return;
    this.chapterPicker.show(this.save);
  }

  /** Trwa przejście do gry albo otwarte jest okienko: reszta ekranu nie reaguje. */
  private isBusy(): boolean {
    return (
      this.starting ||
      this.startPrompt.isOpen() ||
      this.intro !== null ||
      this.settingsOverlay.isOpen() ||
      this.keyNotice.isOpen() ||
      this.chapterPicker.isOpen()
    );
  }

  /** Otwiera ekran „Postępy” (W-110). */
  private openProgress(): void {
    if (this.isBusy()) return;
    this.starting = true;
    this.scene.start('Stats');
  }

  private chooseGame(entry: GameEntry): void {
    if (this.isBusy()) return;
    const scene = GAME_SCENES[entry.id];
    // Nieznana gra z danych: zostajemy na ekranie, żeby nic nie zablokowało gry.
    if (scene === undefined) return;
    // Zamknięta gra najpierw mówi, czego trzeba się nauczyć (W-184, W-186).
    const lock = gameLock(entry, this.save.school, getChapter());
    if (lock !== null) {
      playLog.lockTapped(entry.id);
      this.wanted = { entry, lock };
      this.keyNotice.open();
      return;
    }
    playLog.chosen(entry.id);
    this.starting = true;
    lastGameId = entry.id;
    pauseMenuMusic();
    // Phaser pamięta dane z poprzedniego startu sceny, więc zawsze podajemy nowe.
    this.worldMap.walkTo(entry.id, () => this.scene.start(scene, {}));
  }

  private keyNoticeParams(): Record<string, string | number> {
    const { wanted } = this;
    if (wanted === null) return {};
    const { lesson, n, total } = wanted.lock;
    const left = total - n;
    const title = localizedText(lesson.title, getUiLang()) ?? '';
    return {
      game: text(wanted.entry.titleKey),
      how: text(left > 1 ? 'keys.needed.many' : 'keys.needed.one', { n: left, lesson: title }),
    };
  }

  /** „Do Szkoły”: bohater idzie do Szkoły, a tam od razu otwiera się potrzebna lekcja. */
  private goToLesson(): void {
    const { wanted } = this;
    if (wanted === null) return;
    this.keyNotice.close();
    playLog.sentToLesson();
    this.starting = true;
    lastGameId = wanted.entry.id;
    pauseMenuMusic();
    const lessonId = wanted.lock.lesson.id;
    this.worldMap.walkTo('school', () => this.scene.start('School', { lessonId }));
  }
}
