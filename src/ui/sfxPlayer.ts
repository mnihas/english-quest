import Phaser from 'phaser';
import { SFX_KEYS, SFX_VOLUME, isMuted } from '../systems/sfx';
import type { SfxName } from '../systems/sfx';

/** Odgrywa krótki efekt, o ile gracz nie wyciszył dźwięku. */
export function playSfx(scene: Phaser.Scene, name: SfxName, delayMs = 0): void {
  if (isMuted()) return;

  const start = (): void => {
    if (isMuted() || !scene.sys.isActive()) return;
    if (!scene.cache.audio.exists(SFX_KEYS[name])) return;
    scene.sound.play(SFX_KEYS[name], { volume: SFX_VOLUME });
  };

  if (delayMs > 0) {
    scene.time.delayedCall(delayMs, start);
  } else {
    start();
  }
}
