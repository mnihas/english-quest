import type Phaser from 'phaser';

const KEY = 'openedLocks';

/** Szkoła zapamiętuje otwarte gry, a mapa raz pokazuje, jak pękają ich kłódki (W-184). */
export function rememberOpened(scene: Phaser.Scene, gameIds: readonly string[]): void {
  scene.registry.set(KEY, [...storedIds(scene), ...gameIds]);
}

export function takeOpened(scene: Phaser.Scene): readonly string[] {
  const ids = storedIds(scene);
  scene.registry.remove(KEY);
  return ids;
}

function storedIds(scene: Phaser.Scene): readonly string[] {
  return (scene.registry.get(KEY) as readonly string[] | undefined) ?? [];
}
