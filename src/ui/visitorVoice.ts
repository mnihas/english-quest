import Phaser from 'phaser';
import { voiceAudioKey, voiceFileUrl } from '../systems/assets';
import { getEnemyLineLang } from '../systems/settings';
import { isMuted } from '../systems/sfx';
import { cancelSpeech, getSpeechCount, isSpeechSupported } from '../systems/speech';
import {
  VISITOR_DATA,
  visitorVoiceFile,
  type VisitorLine,
  type VisitorLinePlace,
} from '../systems/visitor';
import { VoiceFilePlayer } from './voiceFilePlayer';

/** Pobiera zdania z tego miejsca z góry, żeby pierwsze nie czekało na internet (W-172). */
export function preloadVisitorVoice(scene: Phaser.Scene, place: VisitorLinePlace): void {
  if (scene.sound instanceof Phaser.Sound.NoAudioSoundManager) return;
  for (const line of VISITOR_DATA.lines[place]) {
    const file = visitorVoiceFile(place, line, getEnemyLineLang());
    const key = voiceAudioKey(file);
    if (!scene.cache.audio.exists(key)) scene.load.audio(key, voiceFileUrl(file));
  }
  scene.load.start();
}

/** Nagrany głos Czekusia (W-170); bez nagrania zostaje cisza, nigdy syntezator (W-172). */
export class VisitorVoice {
  private readonly player: VoiceFilePlayer;
  /** Numer wypowiedzi; po zmianie dalszy ciąg poprzedniej jest pomijany. */
  private turn = 0;
  private talking = false;
  /** Licznik mowy przeglądarki, gdy Czekuś zaczął mówić. */
  private speechCount = 0;

  constructor(private readonly scene: Phaser.Scene) {
    this.player = new VoiceFilePlayer(scene);
    scene.events.on(Phaser.Scenes.Events.UPDATE, this.keepQuiet, this);
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      scene.events.off(Phaser.Scenes.Events.UPDATE, this.keepQuiet, this);
      this.turn += 1;
      this.player.destroy();
    });
  }

  isTalking(): boolean {
    return this.talking;
  }

  say(place: VisitorLinePlace, line: VisitorLine): void {
    this.stop();
    if (isMuted()) return;
    if (isSpeechSupported()) cancelSpeech();
    const { turn } = this;
    this.speechCount = getSpeechCount();
    this.talking = true;
    const isCurrent = (): boolean => turn === this.turn && this.scene.sys.isActive();
    const finish = (): void => {
      if (isCurrent()) this.talking = false;
    };
    this.player.play(visitorVoiceFile(place, line, getEnemyLineLang()), isCurrent, finish, finish);
  }

  stop(): void {
    this.turn += 1;
    this.talking = false;
    this.player.stop();
  }

  /** Milknie po wyciszeniu i gdy gra zaczyna czytać coś innego. */
  private keepQuiet(): void {
    if (this.talking && (isMuted() || getSpeechCount() !== this.speechCount)) this.stop();
  }
}
