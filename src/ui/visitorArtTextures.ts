import type Phaser from 'phaser';
import type { VisitorPlace } from '../systems/visitor';
import { paintVisitor, type VisitorEyes, type VisitorHat } from '../systems/visitorArt';
import type { DancePose } from '../systems/visitorDance';
import { paintDancer } from '../systems/visitorDanceArt';
import { paintFind } from '../systems/findArt';
import type { VisitorFind } from '../systems/findsData';
import { paintSouvenir, silhouette } from '../systems/visitorTrophyArt';
import type { PixelBuffer } from '../systems/pixelBuffer';
import { ensureArtTexture } from './artTextures';

const HIDDEN_COLOR = 0x453d6b;

/** Tekstury z rysunków Czekusia; niezdobyte są tylko ciemnym kształtem. */
function artTexture(
  scene: Phaser.Scene,
  key: string,
  paint: () => PixelBuffer,
  earned: boolean,
): string {
  if (earned) return ensureArtTexture(scene, key, paint);
  return ensureArtTexture(scene, `${key}-hidden`, () => silhouette(paint(), HIDDEN_COLOR));
}

export function visitorTexture(
  scene: Phaser.Scene,
  hat: VisitorHat,
  eyes: VisitorEyes = 'open',
  earned = true,
): string {
  const key = `visitor-${hat}-${eyes}`;
  return artTexture(scene, key, () => paintVisitor(eyes, hat), earned);
}

export function dancerTexture(
  scene: Phaser.Scene,
  hat: VisitorHat,
  pose: DancePose,
  earned = true,
): string {
  return artTexture(scene, `visitor-dance-${hat}-${pose}`, () => paintDancer(hat, pose), earned);
}

export function souvenirTexture(scene: Phaser.Scene, place: VisitorPlace, earned = true): string {
  return artTexture(scene, `visitor-souvenir-${place}`, () => paintSouvenir(place), earned);
}

export function findTexture(scene: Phaser.Scene, find: VisitorFind, earned = true): string {
  return artTexture(scene, `visitor-find-${find.id}`, () => paintFind(find), earned);
}
