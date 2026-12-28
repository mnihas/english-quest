import type Phaser from 'phaser';
import { getEnemyLineLang } from '../systems/settings';
import {
  VISITOR_DATA,
  visitorVoiceFile,
  type VisitorLine,
  type VisitorLinePlace,
} from '../systems/visitor';
import { LineVoice, preloadVoiceFiles } from './lineVoice';

/** Pobiera zdania z tego miejsca z góry, żeby pierwsze nie czekało na internet (W-172). */
export function preloadVisitorVoice(scene: Phaser.Scene, place: VisitorLinePlace): void {
  const lang = getEnemyLineLang();
  preloadVoiceFiles(
    scene,
    VISITOR_DATA.lines[place].map((line) => visitorVoiceFile(place, line, lang)),
  );
}

/** Nagrany głos Czekusia (W-170). */
export class VisitorVoice extends LineVoice {
  say(place: VisitorLinePlace, line: VisitorLine): void {
    this.sayFile(visitorVoiceFile(place, line, getEnemyLineLang()));
  }
}
