import Phaser from 'phaser';
import { assetUrl } from '../systems/assets';
import { MUSIC_KEY, MUSIC_LOOP, MUSIC_SOURCE, musicGain, shouldPlayMusic } from '../systems/music';
import { isMuted } from '../systems/sfx';

const MARKER = 'loop';
const FADE_IN_MS = 600;
const FADE_OUT_MS = 200;
const FADE_STEP_MS = 25;

type MusicSound = Phaser.Sound.WebAudioSound | Phaser.Sound.HTML5AudioSound;

/** Jeden utwór na całą grę: po powrocie na ekran główny gra dalej od tego samego miejsca. */
let music: MusicSound | null = null;
let fadeTimer: number | null = null;
/**
 * Ostatnio ustawiona głośność. Nie czytamy jej z `sound.volume`: przed pierwszym
 * dotknięciem dźwięk w przeglądarce stoi i ta wartość to stale 1, więc muzyka
 * ruszałaby na cały głos i dopiero potem cichła (W-164).
 */
let volume = 0;

function setVolume(sound: MusicSound, value: number): void {
  volume = value;
  sound.setVolume(value);
}

/**
 * Zmienia głośność po trochu, żeby muzyka nie urywała się z trzaskiem. Liczy czas
 * poza sceną, bo wyciszenie trwa jeszcze chwilę po wyjściu z ekranu głównego.
 */
function fadeTo(sound: MusicSound, target: number, durationMs: number, onDone?: () => void): void {
  if (fadeTimer !== null) window.clearInterval(fadeTimer);
  const step = (Math.abs(target - volume) * FADE_STEP_MS) / durationMs;
  fadeTimer = window.setInterval(() => {
    const distance = target - volume;
    if (Math.abs(distance) > step) {
      setVolume(sound, volume + Math.sign(distance) * step);
      return;
    }
    setVolume(sound, target);
    if (fadeTimer !== null) window.clearInterval(fadeTimer);
    fadeTimer = null;
    onDone?.();
  }, FADE_STEP_MS);
}

/** Ścisza i zatrzymuje muzykę (wyjście z ekranu głównego albo wyłączenie w ustawieniach). */
export function pauseMenuMusic(): void {
  const sound = music;
  if (sound === null || !sound.isPlaying) return;
  fadeTo(sound, 0, FADE_OUT_MS, () => sound.pause());
}

/**
 * Włącza albo zatrzymuje muzykę zgodnie z ustawieniami (W-153). Plik wczytuje się
 * dopiero tutaj, w tle, żeby mapa nie czekała na muzykę. Na iOS dźwięk rusza po
 * pierwszym dotknięciu, tego pilnuje Phaser.
 */
export function updateMenuMusic(scene: Phaser.Scene): void {
  // Wyciszenie z walki albo kopalni zostaje w menedżerze dźwięku, więc je odświeżamy.
  scene.sound.mute = isMuted();
  if (!shouldPlayMusic()) {
    pauseMenuMusic();
    return;
  }

  if (!scene.cache.audio.exists(MUSIC_KEY)) {
    // W tle mogą się już wczytywać zdania Czekusia, więc pilnujemy tylko samej muzyki.
    const loaded = `filecomplete-audio-${MUSIC_KEY}`;
    if (scene.load.isLoading() && scene.load.listenerCount(loaded) > 0) return;
    scene.load.off(loaded);
    scene.load.audio(MUSIC_KEY, assetUrl(MUSIC_SOURCE));
    scene.load.once(loaded, () => updateMenuMusic(scene));
    scene.load.start();
    return;
  }

  if (music === null) {
    volume = 0;
    music = scene.sound.add(MUSIC_KEY) as MusicSound;
    music.addMarker({ name: MARKER, ...MUSIC_LOOP, config: { loop: true, volume: 0 } });
  }
  const wasPlaying = music.isPlaying;
  if (music.isPaused) music.resume();
  else if (!music.isPlaying) music.play(MARKER);
  fadeTo(music, musicGain(), wasPlaying ? FADE_OUT_MS : FADE_IN_MS);
}
