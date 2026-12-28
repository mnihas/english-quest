/**
 * Mały zastępnik Phasera do testów scen: pamięta teksty, położenie, dotyk,
 * dźwięki i czas, ale nic nie rysuje. Użycie w pliku testu:
 *
 *   vi.mock('phaser', async () => await import('./fakePhaser'));
 *
 * Czas płynie tylko w `FakeScene.advance()`. Metoda, której tu nie ma, kończy
 * test błędem, więc literówka w nazwie nie przejdzie po cichu.
 */

type Handler = (...args: unknown[]) => void;

class FakeEvents {
  private readonly handlers = new Map<string, Handler[]>();

  on(name: string, handler: Handler, context?: unknown): this {
    const bound = context === undefined ? handler : handler.bind(context);
    this.handlers.set(name, [...(this.handlers.get(name) ?? []), bound]);
    return this;
  }

  once(name: string, handler: Handler): this {
    return this.on(name, handler);
  }

  off(name: string): this {
    this.handlers.delete(name);
    return this;
  }

  emit(name: string, ...args: unknown[]): void {
    for (const handler of this.handlers.get(name) ?? []) handler(...args);
  }
}

class FakeRectangleShape {
  static Contains(): boolean {
    return true;
  }

  constructor(
    public x = 0,
    public y = 0,
    public width = 0,
    public height = 0,
  ) {}

  setTo(x: number, y: number, width: number, height: number): this {
    return Object.assign(this, { x, y, width, height });
  }
}

/** Obiekt gry ze stanem, który sprawdzają testy. */
export class FakeObject extends FakeEvents {
  parent: FakeObject | null = null;
  list: FakeObject[] = [];
  visible = true;
  alpha = 1;
  depth = 0;
  angle = 0;
  scale = 1;
  text = '';
  color = '';
  fillColor = 0;
  texture = { key: '__DEFAULT' };
  input: { enabled: boolean; hitArea: FakeRectangleShape } | null = null;
  /** Ostatnio narysowane kolory (tylko Graphics). */
  fills: number[] = [];
  strokes: number[] = [];
  rects: Array<{ x: number; y: number; width: number; height: number }> = [];
  destroyed = false;

  constructor(
    readonly scene: FakeScene,
    public x = 0,
    public y = 0,
    public width = 0,
    public height = 0,
  ) {
    super();
    scene.children.list.push(this);
  }

  setPosition(x: number, y = x): this {
    return Object.assign(this, { x, y });
  }
  setX(x: number): this {
    return Object.assign(this, { x });
  }
  setY(y: number): this {
    return Object.assign(this, { y });
  }
  setSize(width: number, height: number): this {
    return Object.assign(this, { width, height });
  }
  setVisible(visible: boolean): this {
    return Object.assign(this, { visible });
  }
  setAlpha(alpha: number): this {
    return Object.assign(this, { alpha });
  }
  setDepth(depth: number): this {
    return Object.assign(this, { depth });
  }
  setAngle(angle: number): this {
    return Object.assign(this, { angle });
  }
  setScale(scale: number): this {
    return Object.assign(this, { scale });
  }
  setText(text: string): this {
    return Object.assign(this, { text });
  }
  setColor(color: string): this {
    return Object.assign(this, { color });
  }
  setFillStyle(fillColor: number): this {
    return Object.assign(this, { fillColor });
  }
  setTexture(key: string): this {
    this.texture = { key };
    return this;
  }
  setInteractive(hitArea?: FakeRectangleShape): this {
    this.input = { enabled: true, hitArea: hitArea ?? new FakeRectangleShape() };
    return this;
  }

  getBounds(): FakeRectangleShape {
    return new FakeRectangleShape(this.x, this.y, this.width, this.height);
  }

  add(child: FakeObject | FakeObject[]): this {
    for (const item of [child].flat()) {
      item.parent = this;
      this.list.push(item);
    }
    return this;
  }
  removeAll(destroy = false): this {
    for (const child of this.list) if (destroy) child.destroy();
    this.list = [];
    return this;
  }
  destroy(): void {
    this.removeAll(true);
    this.destroyed = true;
    this.scene.children.list = this.scene.children.list.filter((item) => item !== this);
  }

  clear(): this {
    return Object.assign(this, { fills: [], strokes: [], rects: [] });
  }
  fillStyle(color: number): this {
    this.fills.push(color);
    return this;
  }
  lineStyle(_width: number, color: number): this {
    this.strokes.push(color);
    return this;
  }
  fillRoundedRect(x: number, y: number, width: number, height: number): this {
    this.rects.push({ x, y, width, height });
    return this;
  }

  /** Czy obiekt i wszystko, w czym leży, jest widoczne. */
  isShown(): boolean {
    return this.visible && !this.destroyed && (this.parent?.isShown() ?? true);
  }
}

/** Metody, które tylko rysują albo ustawiają wygląd; testów nie obchodzą. */
const SILENT = [
  'beginPath', 'closePath', 'moveTo', 'lineTo', 'arc', 'strokePath', 'fillPath',
  'fillRect', 'strokeRect', 'strokeRoundedRect', 'fillTriangle', 'fillCircle',
  'strokeCircle', 'fillEllipse', 'fillPoints', 'strokePoints', 'lineBetween',
  'setOrigin', 'setPadding', 'setResolution', 'setFontSize', 'setWordWrapWidth',
  'setLineSpacing', 'setStroke', 'setFlipX', 'setTint', 'clearTint', 'setCrop', 'setTintMode',
  'setDisplaySize', 'setAlign', 'setStrokeStyle', 'setShadow',
];
for (const name of SILENT) {
  Object.defineProperty(FakeObject.prototype, name, {
    value(this: FakeObject) {
      return this;
    },
  });
}

class FakeText extends FakeObject {}

interface FakeTimer {
  at: number;
  run: () => void;
  remove: () => void;
}

interface FakeTween {
  targets: unknown[];
  end: number;
  onComplete?: () => void;
}

class FakeNoAudio {}

/** Zegar: funkcje z `delayedCall` ruszają po upływie czasu. */
class FakeClock {
  now = 1000;
  private timers: FakeTimer[] = [];

  delayedCall(delay: number, run: () => void): FakeTimer {
    const timer: FakeTimer = {
      at: this.now + delay,
      run,
      remove: () => {
        this.timers = this.timers.filter((item) => item !== timer);
      },
    };
    this.timers.push(timer);
    return timer;
  }

  runDue(): void {
    for (const timer of this.timers.filter((item) => item.at <= this.now)) {
      if (!this.timers.includes(timer)) continue;
      timer.remove();
      timer.run();
    }
  }
}

interface FakeTweenConfig {
  targets: unknown;
  duration: number;
  delay?: number;
  repeat?: number;
  onComplete?: () => void;
}

/** Animacje bez klatek pośrednich: liczy się tylko koniec. */
class FakeTweens {
  private tweens: FakeTween[] = [];

  constructor(private readonly clock: FakeClock) {}

  add(config: FakeTweenConfig): FakeTween {
    const length = config.repeat === -1 ? Infinity : config.duration + (config.delay ?? 0);
    const tween: FakeTween = {
      targets: [config.targets].flat(),
      end: this.clock.now + length,
      ...(config.onComplete === undefined ? {} : { onComplete: config.onComplete }),
    };
    this.tweens.push(tween);
    return tween;
  }
  killTweensOf(target: unknown): void {
    this.tweens = this.tweens.filter((tween) => !tween.targets.includes(target));
  }
  killAll(): void {
    this.tweens = [];
  }
  isTweening(target: unknown): boolean {
    return this.tweens.some((tween) => tween.targets.includes(target));
  }

  runDue(): void {
    for (const tween of this.tweens.filter((item) => item.end <= this.clock.now)) {
      if (!this.tweens.includes(tween)) continue;
      this.tweens = this.tweens.filter((item) => item !== tween);
      tween.onComplete?.();
    }
  }
}

const STEP_MS = 10;

export class FakeScene {
  readonly children: { list: FakeObject[] } = { list: [] };
  readonly time = new FakeClock();
  readonly tweens = new FakeTweens(this.time);
  readonly events = new FakeEvents();
  readonly scale = Object.assign(new FakeEvents(), {
    width: 960,
    height: 540,
    displayScale: { x: 1, y: 1 },
  });
  readonly input = new FakeEvents();
  /** Klucze zagranych dźwięków, po kolei. */
  readonly played: string[] = [];
  /** Przeglądarka bez Web Audio, więc nagrania głosów są pomijane. */
  readonly sound = Object.assign(new FakeNoAudio(), {
    mute: false,
    play: (key: string): void => {
      this.played.push(key);
    },
  });
  readonly cache = { audio: { exists: (): boolean => true } };
  /** Wszystkie obrazki są już „gotowe”, więc nic ich nie maluje. */
  readonly textures = {
    exists: (): boolean => true,
    get: () => ({ setFilter: (): void => {} }),
    remove: (): void => {},
  };
  private readonly registered = new Map<string, unknown>();
  readonly registry = {
    get: (key: string): unknown => this.registered.get(key),
    set: (key: string, value: unknown): void => void this.registered.set(key, value),
    remove: (key: string): void => void this.registered.delete(key),
  };
  shakes = 0;
  readonly cameras = {
    main: {
      setBackgroundColor: (): void => {},
      shake: (): void => {
        this.shakes += 1;
      },
    },
  };
  readonly sys = { isActive: (): boolean => true };
  /** Scena, do której gra przeszła. */
  startedScene: string | null = null;
  readonly scene = {
    start: (key: string): void => {
      this.startedScene = key;
    },
  };

  readonly add = {
    graphics: (): FakeObject => new FakeObject(this),
    image: (x: number, y: number, key: string): FakeObject =>
      new FakeObject(this, x, y).setTexture(key),
    text: (x: number, y: number, text: string): FakeObject => {
      const label = new FakeText(this, x, y, 100, 24);
      return label.setText(text);
    },
    rectangle: (x: number, y: number, w: number, h: number, color = 0): FakeObject =>
      new FakeObject(this, x, y, w, h).setFillStyle(color),
    star: (x: number, y: number): FakeObject => new FakeObject(this, x, y),
    ellipse: (x: number, y: number, w: number, h: number): FakeObject =>
      new FakeObject(this, x, y, w, h),
    zone: (x: number, y: number, w: number, h: number): FakeObject =>
      new FakeObject(this, x, y, w, h),
    container: (x: number, y: number, children: FakeObject[] = []): FakeObject =>
      new FakeObject(this, x, y).add(children),
  };

  constructor(readonly key: string) {}

  update(_time: number, _delta: number): void {}

  /** Przesuwa czas gry o podaną liczbę milisekund, klatka po klatce. */
  advance(ms: number): void {
    for (let passed = 0; passed < ms; passed += STEP_MS) {
      this.time.now += STEP_MS;
      this.time.runDue();
      this.tweens.runDue();
      this.update(this.time.now, STEP_MS);
    }
  }

  /** Widoczne napisy na ekranie. */
  shownTexts(): string[] {
    return this.children.list
      .filter((item) => item instanceof FakeText && item.isShown() && item.text !== '')
      .map((item) => item.text);
  }

  /** Widoczny przycisk (albo skała) z tym napisem. */
  findButton(label: string): FakeObject | null {
    const found = this.children.list.filter(
      (item) =>
        item.input !== null && item.isShown() && item.list.some((child) => child.text === label),
    );
    return found.sort((a, b) => b.depth - a.depth)[0] ?? null;
  }

  /** Dotyka przycisku jak palec: nic nie robi, gdy jest wyłączony albo zasłonięty okienkiem. */
  tap(label: string): boolean {
    const button = this.findButton(label);
    if (button === null) throw new Error(`Na ekranie nie ma „${label}”`);
    const covered = this.children.list.some(
      (item) =>
        item.input?.enabled === true &&
        item.list.length === 0 &&
        item.isShown() &&
        item.depth > button.depth,
    );
    if (covered || button.input?.enabled !== true) return false;
    this.press(button);
    return true;
  }

  /** Wysyła dotknięcie prosto do obiektu, z pominięciem okienek. */
  press(button: FakeObject): void {
    button.emit('pointerdown');
    button.emit('pointerup');
  }
}

const Phaser = {
  Scene: FakeScene,
  GameObjects: { Text: FakeText },
  Geom: { Rectangle: FakeRectangleShape },
  Input: {
    Events: { POINTER_DOWN: 'pointerdown', POINTER_UP: 'pointerup', POINTER_OUT: 'pointerout' },
  },
  Scale: { Events: { RESIZE: 'resize' } },
  Scenes: { Events: { SHUTDOWN: 'shutdown', UPDATE: 'update' } },
  Sound: { NoAudioSoundManager: FakeNoAudio },
  TintModes: { FILL: 1 },
  Textures: { FilterMode: { NEAREST: 1 } },
  Math: {
    Between: (min: number): number => min,
    Clamp: (value: number, min: number, max: number): number =>
      Math.min(max, Math.max(min, value)),
  },
};

export default Phaser;
