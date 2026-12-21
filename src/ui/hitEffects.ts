import Phaser from 'phaser';
import type { HitEffectId } from '../systems/types';
import { crispText } from './textResolution';

/** Kolor gwiazdek i napisu — ten sam ciepły żółty co nazwa wroga. */
const EFFECT_COLOR = 0xffd166;
const EFFECT_TEXT_COLOR = '#ffe066';
const EFFECT_STROKE = '#3a1f00';

/** Ile trwają gwiazdki nad głową (ms). */
const STARS_MS = 1500;

/** Opcje wspólne dla wszystkich efektów. */
export interface HitEffectOptions {
  /** Skala wroga w spoczynku (pixel-art musi wrócić dokładnie do niej). */
  baseScale: number;
  /** Środek głowy wroga — tu zaczynają się gwiazdki i dymek. */
  headX: number;
  headY: number;
  /** Rozmiar czcionki dymku (skaluje się z ekranem). */
  fontSize: number;
  /** Napis do dymku (losowany w scenie z effects.json). */
  comicWord: string;
}

/**
 * Odtwarza śmieszne efekty po trafieniu wroga: naleśnik, gwiazdki, dymek
 * komiksowy i odlot. Wszystko na tweenach i prostokątach Phasera — bez nowych
 * grafik. Efekty nie blokują gry: scena woła `clear()` przy następnym pytaniu,
 * a i tak trwają najwyżej 1,5 s.
 */
export class HitEffectPlayer {
  private readonly scene: Phaser.Scene;
  private readonly objects: Phaser.GameObjects.GameObject[] = [];
  private enemy: Phaser.GameObjects.Image | null = null;
  private baseScale = 1;

  constructor(scene: Phaser.Scene) {
    this.scene = scene;
  }

  /** Odtwarza jeden efekt albo dwa naraz (cios specjalny). */
  play(ids: readonly HitEffectId[], enemy: Phaser.GameObjects.Image, options: HitEffectOptions): void {
    this.clear();
    this.enemy = enemy;
    this.baseScale = options.baseScale;

    for (const id of ids) {
      switch (id) {
        case 'squash':
          this.squash(enemy);
          break;
        case 'stars':
          this.stars(options);
          break;
        case 'comic':
          this.comic(options);
          break;
        case 'flight':
          this.flight(enemy);
          break;
      }
    }
  }

  /** Zatrzymuje animacje i usuwa obiekty; wróg wraca do normalnej pozy. */
  clear(): void {
    for (const object of this.objects) {
      this.scene.tweens.killTweensOf(object);
      object.destroy();
    }
    this.objects.length = 0;

    if (this.enemy !== null) {
      this.scene.tweens.killTweensOf(this.enemy);
      this.enemy.setScale(this.baseScale).setAngle(0).setAlpha(1);
      this.enemy = null;
    }
  }

  /** 1) Naleśnik: spłaszczenie w pionie, rozciągnięcie w poziomie i sprężynowy powrót. */
  private squash(enemy: Phaser.GameObjects.Image): void {
    const base = this.baseScale;
    this.scene.tweens.add({
      targets: enemy,
      scaleX: base * 1.5,
      scaleY: base * 0.4,
      duration: 170,
      hold: 40,
      yoyo: true,
      ease: 'Back.easeOut',
      onComplete: () => {
        enemy.setScale(base);
      },
    });
  }

  /** 2) Gwiazdki: trzy żółte piksele krążą nad głową jak u ogłuszonej postaci. */
  private stars(options: HitEffectOptions): void {
    const radius = Math.max(14, Math.round(options.fontSize * 1.1));
    const size = Math.max(4, Math.round(radius * 0.34));

    const container = this.scene.add.container(options.headX, options.headY);
    container.setScale(0.3);
    this.objects.push(container);

    for (let index = 0; index < 3; index += 1) {
      const angle = (index / 3) * Math.PI * 2;
      const star = this.scene.add.rectangle(
        Math.round(Math.cos(angle) * radius),
        Math.round(Math.sin(angle) * radius * 0.55),
        size,
        size,
        EFFECT_COLOR,
      );
      star.setOrigin(0.5);
      container.add(star);
    }

    this.scene.tweens.add({
      targets: container,
      scale: 1,
      duration: 150,
      ease: 'Back.easeOut',
    });
    this.scene.tweens.add({
      targets: container,
      angle: 360,
      duration: STARS_MS,
      ease: 'Linear',
    });
    this.scene.tweens.add({
      targets: container,
      alpha: 0,
      delay: STARS_MS,
      duration: 200,
      onComplete: () => {
        container.destroy();
      },
    });
  }

  /** 3) Komiks: dymek z napisem wyskakuje i lekko się kołysze. */
  private comic(options: HitEffectOptions): void {
    const text = crispText(this.scene, options.headX, options.headY, options.comicWord, {
        fontFamily: '"Courier New", "Lucida Console", monospace',
        fontSize: `${String(options.fontSize)}px`,
        color: EFFECT_TEXT_COLOR,
        fontStyle: 'bold',
        stroke: EFFECT_STROKE,
        strokeThickness: 4,
        align: 'center',
        backgroundColor: '#14121f',
      })
      .setOrigin(0.5, 1)
      .setPadding(Math.max(4, Math.round(options.fontSize * 0.35)))
      .setScale(0.3)
      .setAngle(-8);

    this.objects.push(text);

    this.scene.tweens.add({
      targets: text,
      scale: 1,
      duration: 180,
      ease: 'Back.easeOut',
    });
    this.scene.tweens.add({
      targets: text,
      angle: 8,
      duration: 140,
      yoyo: true,
      repeat: 1,
      ease: 'Sine.easeInOut',
      onComplete: () => {
        text.setAngle(0);
      },
    });
    this.scene.tweens.add({
      targets: text,
      alpha: 0,
      delay: 700,
      duration: 200,
      onComplete: () => {
        text.destroy();
      },
    });
  }

  /** 4) Odlot: wróg odbija się do tyłu, robi pół obrotu i wraca na miejsce. */
  private flight(enemy: Phaser.GameObjects.Image): void {
    const startX = enemy.x;
    const direction = enemy.x >= this.scene.scale.width / 2 ? 1 : -1;

    this.scene.tweens.add({
      targets: enemy,
      x: startX + direction * 36,
      angle: direction * 180,
      duration: 260,
      hold: 60,
      yoyo: true,
      ease: 'Quad.easeOut',
      onComplete: () => {
        enemy.setX(startX).setAngle(0);
      },
    });
  }
}
