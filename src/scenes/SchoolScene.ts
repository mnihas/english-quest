import Phaser from 'phaser';
import { GAMES } from '../systems/gameData';
import { CHAPTERS } from '../systems/chapters';
import { addKeyBonuses, givesKey, openedGames } from '../systems/gameKeys';
import { localizedText } from '../systems/i18n';
import type { Rect } from '../systems/layout';
import { earnedCards } from '../systems/potatoes';
import { playLog } from '../systems/playLog';
import { loadSave, writeSave, type SaveData } from '../systems/save';
import {
  LESSONS,
  MAX_STARS,
  findLesson,
  finishLesson,
  isLessonDone,
  isLessonReady,
  lessonStars,
  recommendedLesson,
  schoolProgress,
  type Lesson,
} from '../systems/school';
import { layoutSchool } from '../systems/schoolLayout';
import { getChapter, getUiLang } from '../systems/settings';
import { cancelSpeech, isSpeechSupported } from '../systems/speech';
import { text } from '../systems/texts';
import { localDateKey } from '../systems/wordStages';
import { GrammarLesson, type LessonResult } from '../ui/grammarLesson';
import { rememberOpened } from '../ui/openedLocks';
import { readSafeAreaInsets } from '../ui/safeArea';
import { playSfx } from '../ui/sfxPlayer';
import { Sketch } from '../ui/sketch';
import { updateTextResolution } from '../ui/textResolution';
import { serveMealLater, showPendingMeal } from '../ui/visitorMeal';
import { VisitorDance } from '../ui/visitorDance';
import { VisitorPeek } from '../ui/visitorPeek';

const BACKGROUND = 0x14121f;
const STAR_ON = 0xffd166;
const STAR_OFF = 0x5a5180;

export interface SchoolSceneData {
  /** Lekcja do otwarcia od razu, gdy gracz dotknął kłódki na mapie. */
  readonly lessonId?: string;
}

/**
 * Szkoła (W-155): siatka lekcji gramatyki z gwiazdkami. Dotknięcie otwiera
 * animowaną lekcję, a lekcje bez treści mają napis „Wkrótce”.
 */
export class SchoolScene extends Phaser.Scene {
  private save!: SaveData;
  private view!: Phaser.GameObjects.Container;
  private lesson!: GrammarLesson;
  private peek!: VisitorPeek;
  private dance!: VisitorDance;
  /** Gracz przeszedł lekcję bez nowej kartki, a okienko jest jeszcze otwarte. */
  private lessonDone = false;
  /** Lekcję otworzyła kłódka na mapie, więc po niej gracz wraca na mapę (W-184). */
  private fromMap = false;

  constructor() {
    super('School');
  }

  create(data: SchoolSceneData): void {
    this.cameras.main.setBackgroundColor(BACKGROUND);
    this.save = loadSave();
    this.view = this.add.container(0, 0);
    this.lessonDone = false;
    this.fromMap = data.lessonId !== undefined;
    this.dance = new VisitorDance(this, {
      getSave: () => this.save,
      setSave: (save) => {
        this.save = save;
        writeSave(save);
      },
    });
    this.peek = new VisitorPeek(this, {
      place: 'school',
      getSave: () => this.save,
      setSave: (save) => {
        this.save = save;
        writeSave(save);
      },
    });
    this.lesson = new GrammarLesson(this, {
      getSave: () => this.save,
      onStart: () => playLog.started('school'),
      onFinish: (id, clean) => this.finish(id, clean),
      onClose: () => {
        this.lesson.close();
        if (this.fromMap) {
          this.scene.start('Menu');
          return;
        }
        this.redraw();
        const done = this.lessonDone;
        this.lessonDone = false;
        if (!done || !this.dance.maybeShow()) this.peek.maybeShow();
        showPendingMeal(this, () => this.dance.isOpen());
      },
    });
    this.redraw();
    if (data.lessonId !== undefined) this.openLesson(findLesson(data.lessonId));
    else this.peek.maybeShow();
    this.scale.on(Phaser.Scale.Events.RESIZE, this.redraw, this);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.scale.off(Phaser.Scale.Events.RESIZE, this.redraw, this);
      if (isSpeechSupported()) cancelSpeech();
    });
  }

  private finish(id: string, clean: boolean): LessonResult {
    playLog.ended('school');
    const school = finishLesson(this.save.school, id, clean, localDateKey(new Date()));
    const cards = earnedCards(this.save.school, school);
    const chapter = getChapter();
    // Lekcja może otworzyć grę także w innym zestawie: premia czeka tam na gracza.
    const keyBonuses = CHAPTERS.reduce(
      (bonuses, item) =>
        addKeyBonuses(bonuses, item, openedGames(this.save.school, school, item)),
      this.save.keyBonuses,
    );
    const opened = openedGames(this.save.school, school, chapter);
    this.save = serveMealLater(this, { ...this.save, school, keyBonuses });
    rememberOpened(this, opened);
    writeSave(this.save);
    playSfx(this, 'stars');
    // Po nowej kartce Czekuś już nie tańczy, żeby na końcu nie było za dużo okienek.
    this.lessonDone = cards.length === 0;
    return {
      cards,
      stars: lessonStars(school, id),
      keyWaits: givesKey(school, chapter, id),
      opened: GAMES.filter((game) => opened.includes(game.id)).map((game) => text(game.titleKey)),
    };
  }

  private openLesson(lesson: Lesson): void {
    if (this.lesson.isOpen()) return;
    this.peek.leave();
    this.lesson.open(lesson.id);
    this.lesson.layout(this.scale.width, this.scale.height, readSafeAreaInsets());
  }

  private redraw(): void {
    updateTextResolution(this);
    const { width, height } = this.scale;
    const insets = readSafeAreaInsets();
    this.view.removeAll(true);
    const sketch = new Sketch(this, this.view);
    const l = layoutSchool(width, height, insets, LESSONS.length);
    const { back, title, count } = l;
    sketch.button(back.x, back.y, back.width, back.height, text('achievements.back'), () =>
      this.scene.start('Menu'),
    );
    sketch.text(title.x, title.y, title.width, title.height, text('menu.school'), {
      size: 24,
      color: '#ffd166',
      align: 'center',
      title: true,
    });
    const progress = schoolProgress(this.save.school);
    sketch.text(count.x, count.y, count.width, count.height, text('school.stars', progress), {
      size: 26,
      align: 'right',
    });
    const recommended = recommendedLesson(this.save.school, getChapter());
    LESSONS.forEach((lesson, index) => {
      this.drawTile(sketch, l.tiles[index]!, lesson, lesson.id === recommended);
    });
    this.lesson.layout(width, height, insets);
  }

  private drawTile(sketch: Sketch, tile: Rect, lesson: Lesson, recommended: boolean): void {
    const { x, y, width, height } = tile;
    const ready = isLessonReady(lesson);
    sketch.box(x, y, width, height, {
      fill: recommended ? 0x3a3060 : ready ? 0x2a2545 : 0x1b1730,
      stroke: recommended ? STAR_ON : ready ? 0x8b7fd0 : 0x4a4270,
      radius: 8,
    });
    const inner = width - 24;
    sketch.text(x + 12, y + 8, inner, 28, localizedText(lesson.title, getUiLang()) ?? '', {
      size: 26,
      color: ready ? '#ffffff' : '#b4abd8',
    });
    sketch.text(x + 12, y + 36, inner, 24, lesson.sample, {
      size: 21,
      color: ready ? '#c9c1f0' : '#a59ad6',
    });
    const footY = y + height - 22;
    if (!ready) {
      sketch.text(x + 12, footY - 12, inner, 24, text('school.soon'), {
        size: 21,
        color: '#a59ad6',
      });
      return;
    }
    const stars = lessonStars(this.save.school, lesson.id);
    for (let index = 0; index < MAX_STARS; index += 1) {
      const color = index < stars ? STAR_ON : STAR_OFF;
      sketch.add(this.add.star(x + 22 + index * 26, footY, 5, 5, 11, color));
    }
    const key = givesKey(this.save.school, getChapter(), lesson.id);
    if (recommended || key) {
      const label = text(key ? 'school.key' : 'school.recommended');
      sketch.text(x + 100, footY - 12, width - 112, 24, label, {
        size: 21,
        color: '#ffd166',
        align: 'right',
      });
    } else if (stars === 0 && isLessonDone(this.save.school, lesson.id)) {
      // Lekcja przerobiona z pomyłkami przed W-206: ma klucz, ale nie ma gwiazdki.
      sketch.text(x + 100, footY - 12, width - 112, 24, text('school.done'), {
        size: 21,
        color: '#c9c1f0',
        align: 'right',
      });
    }
    sketch.tap(x, y, width, height, () => this.openLesson(lesson));
  }
}
