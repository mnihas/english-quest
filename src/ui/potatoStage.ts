import type Phaser from 'phaser';
import { DEFAULT_LANG, localizedText } from '../systems/i18n';
import {
  POTATO_CARDS,
  POTATO_DATA,
  cardVoiceFile,
  findPotato,
  isPotatoJokeTime,
  potatoFrame,
  potatoVoiceFile,
  type EarnedCard,
  type PotatoLineGroup,
} from '../systems/potatoes';
import { createRng, type Rng } from '../systems/rng';
import type { SaveData } from '../systems/save';
import { getEnemyLineLang, getUiLang } from '../systems/settings';
import { VISITOR_DATA, visitorHat, visitorVoiceFile } from '../systems/visitor';
import { LineVoice, preloadVoiceFiles } from './lineVoice';
import { POTATO_X, POTATO_Y, potatoBackground, potatoImage, potatoPicture } from './potatoArt';
import { Sketch } from './sketch';
import { visitorTexture } from './visitorArtTextures';
import { speechBubble, speechRow } from './visitorBubble';

/** Scena lekcji 680×248 to tło ziemniaka 170×62 razy 4. */
const SCENE = { width: 680, height: 248 };
const SCALE = 4;
/** Środek stóp ziemniaka. */
const FEET_X = (POTATO_X + 22) * SCALE;
const FEET_Y = (POTATO_Y + 44) * SCALE;
/** Prawa część sceny, na dymek i gwiazdki. */
const SIDE = { x: 284, width: 384 };
const BUBBLE_TEXT = 340;
const BUBBLE_TOP = 14;
const SHADE = 0x14121f;
/** Czekuś stoi po prawej, trochę niżej od dymka. */
const GUEST = { x: 600, scale: 5 };
/** Bez dźwięku ziemniak odpowiada Czekusiowi po takiej przerwie. */
const REPLY_MS = 1600;

/** Miejsce gwiazdek na końcu lekcji, od lewego górnego rogu sceny. */
export const STARS_SPOT = { x: SIDE.x + SIDE.width / 2, y: 190 };

/**
 * Magiczny ziemniak w okienku lekcji (W-202–W-205): powitanie na swoim tle, rozmowa
 * z Czekusiem, pochwała na końcu i nowa kartka. Rysuje w kontenerze od lewego górnego rogu sceny.
 */
export class PotatoStage {
  readonly root: Phaser.GameObjects.Container;
  private readonly voice: LineVoice;
  private readonly rng: Rng = createRng(Date.now() >>> 0);
  /** Rośnie przy każdej zmianie obrazu; spóźniona odpowiedź nie trafi do nowego. */
  private turn = 0;
  private joked = false;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly getSave: () => SaveData,
  ) {
    this.root = scene.add.container(0, 0);
    this.voice = new LineVoice(scene);
  }

  /** Pobiera z góry nagrania tej lekcji. */
  preload(id: string): void {
    const lang = getEnemyLineLang();
    preloadVoiceFiles(this.scene, [potatoVoiceFile(id, lang), cardVoiceFile(id)]);
  }

  clear(): void {
    this.turn += 1;
    this.voice.stop();
    this.stopTweens();
    this.root.removeAll(true);
  }

  /** Ziemniak wskakuje na scenę i wita gracza. */
  hello(id: string): void {
    const potato = this.setup(id);
    potato.setPosition(FEET_X, FEET_Y - SCENE.height);
    this.scene.tweens.add({
      targets: potato,
      y: FEET_Y,
      duration: 500,
      ease: 'Bounce.easeOut',
      onComplete: () => this.wobble(potato),
    });
    const { hello } = findPotato(id);
    this.say(hello[getEnemyLineLang()]);
    this.voice.sayFile(potatoVoiceFile(id, getEnemyLineLang()));
  }

  /** Czasem, najwyżej raz na wizytę w Szkole, zagląda głodny Czekuś (W-203). */
  wantsJoke(): boolean {
    if (this.joked || !isPotatoJokeTime(this.rng)) return false;
    this.joked = true;
    return true;
  }

  joke(id: string): void {
    const potato = this.setup(id);
    const lang = getEnemyLineLang();
    const index = this.rng.int(0, POTATO_DATA.replies.length - 1);
    const question = VISITOR_DATA.lines.potato[index]!;
    const guest = this.scene.add
      .image(SCENE.width + 80, FEET_Y, visitorTexture(this.scene, visitorHat(this.getSave().visitor)))
      .setOrigin(0.5, 1)
      .setScale(GUEST.scale);
    this.root.add(guest);
    this.scene.tweens.add({ targets: guest, x: GUEST.x, duration: 400, ease: 'Quad.easeOut' });
    const asked = this.say(question[lang], { x: 505, width: 270 }, 1);
    const { turn } = this;
    const reply = (): void => {
      if (turn !== this.turn) return;
      asked.destroy(true);
      this.say(POTATO_DATA.replies[index]![lang], { x: 330, width: 250 });
      this.hop(potato);
      this.voice.sayFile(potatoVoiceFile('replies', lang, index));
    };
    // Odpowiedź po pytaniu, ale nie szybciej, niż da się je przeczytać.
    let ready = 0;
    const step = (): void => {
      ready += 1;
      if (ready === 2) reply();
    };
    this.scene.time.delayedCall(REPLY_MS, step);
    this.voice.sayFile(visitorVoiceFile('potato', question, lang), step);
  }

  /** Koniec lekcji: pochwała albo zachęta do próby bez pomyłki. */
  verdict(id: string, group: Exclude<PotatoLineGroup, 'replies'>): void {
    const potato = this.setup(id);
    if (group === 'won') this.hop(potato);
    else this.wobble(potato);
    const lang = getEnemyLineLang();
    const index = this.rng.int(0, POTATO_DATA[group].length - 1);
    this.say(POTATO_DATA[group][index]![lang]);
    this.voice.sayFile(potatoVoiceFile(group, lang, index));
  }

  /** Nowa kartka: obrazek, zdanie po angielsku i tłumaczenie (W-203). */
  card({ id, gold }: EarnedCard): void {
    this.clear();
    const { scene } = this;
    const back = potatoBackground(scene, id, SCALE);
    this.root.add(back);
    const sketch = new Sketch(scene, this.root);
    sketch.box(0, 0, SCENE.width, SCENE.height, { fill: SHADE, alpha: 0.72 });

    const item = POTATO_CARDS[potatoFrame(id)]!;
    const holder = scene.add.container(140, SCENE.height / 2);
    this.root.add(holder);
    const face = new Sketch(scene, holder);
    const width = 236;
    const height = 236;
    face.box(-width / 2, -height / 2, width, height, { fill: 0x2a2545 });
    const picture = { x: -width / 2 + 4, y: -height / 2 + 4, width: width - 8, height: 192 };
    for (const image of potatoPicture(scene, id, picture, SCALE, gold ? 'gold' : 'normal')) {
      face.add(image);
    }
    face.box(-width / 2, -height / 2, width, height, {
      stroke: gold ? 0xffd166 : 0x8b7fd0,
      strokeWidth: gold ? 6 : 4,
    });
    face.text(-width / 2 + 8, height / 2 - 40, width - 16, 34, localizedText(item.name, getUiLang()) ?? '', {
      size: 26,
      color: '#ffd166',
      align: 'center',
    });
    holder.setScale(0);
    scene.tweens.add({ targets: holder, scale: 1, duration: 450, ease: 'Back.easeOut' });

    const english = { size: 34, color: '#ffd166', align: 'center' as const, wrap: true };
    sketch.text(SIDE.x, 24, SIDE.width - 12, 110, item.card.en, english);
    if (getUiLang() === DEFAULT_LANG) {
      const polish = { size: 25, align: 'center' as const, wrap: true };
      sketch.text(SIDE.x, 144, SIDE.width - 12, 84, item.card.pl, polish);
    }
    this.voice.sayFile(cardVoiceFile(id));
  }

  /** Tło i ziemniak; zwraca ziemniaka stojącego na swoim miejscu. */
  private setup(id: string): Phaser.GameObjects.Image {
    this.clear();
    const potato = potatoImage(this.scene, id, SCALE).setOrigin(0.5, 1).setPosition(FEET_X, FEET_Y);
    this.root.add([potatoBackground(this.scene, id, SCALE), potato]);
    return potato;
  }

  /** Dymek w prawej części sceny, z ogonkiem w stronę mówiącego. */
  private say(
    line: string,
    { x, width }: { x: number; width: number } = { x: SIDE.x + SIDE.width / 2, width: BUBBLE_TEXT },
    side: -1 | 1 = -1,
  ): Phaser.GameObjects.Container {
    const bubble = speechBubble(this.scene, [speechRow(this.scene, line)], width);
    bubble.setPosition(x, BUBBLE_TOP + bubble.height);
    const edge = (bubble.width / 2) * side;
    const y = -bubble.height / 2;
    const tail = this.scene.add.graphics();
    tail.fillStyle(0x3f2631, 1).fillTriangle(edge, y - 10, edge, y + 10, edge + 16 * side, y + 12);
    tail.fillStyle(0xfff6e4, 1).fillTriangle(edge - 3 * side, y - 6, edge - 3 * side, y + 7, edge + 9 * side, y + 8);
    bubble.add(tail);
    this.root.add(bubble);
    return bubble;
  }

  private wobble(potato: Phaser.GameObjects.Image): void {
    this.scene.tweens.add({
      targets: potato,
      angle: { from: -3, to: 3 },
      duration: 600,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });
  }

  private hop(potato: Phaser.GameObjects.Image): void {
    this.scene.tweens.add({
      targets: potato,
      y: FEET_Y - 18,
      duration: 220,
      yoyo: true,
      repeat: 5,
      ease: 'Quad.easeOut',
    });
  }

  private stopTweens(): void {
    for (const child of this.root.list) this.scene.tweens.killTweensOf(child);
  }
}
