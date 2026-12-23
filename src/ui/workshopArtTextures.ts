import type Phaser from 'phaser';
import { workshopArtBuffer, type WorkshopArtName } from '../systems/workshopArt';
import { ensureArtTexture } from './artTextures';

/**
 * Tekstura rysunku ulepszenia (W-111): 16×16 dużych pikseli w kolorze
 * kupionego poziomu (`1` i `2` z `materials`, reszta z `palette`).
 */
export function workshopArtTexture(
  scene: Phaser.Scene,
  name: WorkshopArtName,
  materialLevel: number,
): string {
  const level = Math.max(0, Math.min(3, Math.floor(materialLevel)));
  const key = `workshop-${name}-${String(level)}`;
  return ensureArtTexture(scene, key, () => workshopArtBuffer(name, level));
}
