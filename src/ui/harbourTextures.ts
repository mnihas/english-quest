import type Phaser from 'phaser';
import { paintFish, paintGear } from '../systems/harbourArt';
import type { HarbourUpgradeId } from '../systems/harbourData';
import { hasLegendLook, paintLegend } from '../systems/legendArt';
import { ensureArtTexture } from './artTextures';

/** Cień ryby w wodzie i nieznany gatunek w albumie. */
export const FISH_SHADOW = 0x0a2038;

/** Klucz tekstury ryby, także wielkiej ryby zestawu; z `silhouette` cała ryba ma jeden kolor. */
export function fishTexture(
  scene: Phaser.Scene,
  id: string,
  silhouette: number | null = null,
): string {
  const key = `harbour-fish-${id}${silhouette === null ? '' : `-${silhouette.toString(16)}`}`;
  return ensureArtTexture(scene, key, () =>
    hasLegendLook(id) ? paintLegend(id, silhouette) : paintFish(id, silhouette),
  );
}

export function gearTexture(scene: Phaser.Scene, id: HarbourUpgradeId, level: number): string {
  return ensureArtTexture(scene, `harbour-gear-${id}-${String(level)}`, () => paintGear(id, level));
}
