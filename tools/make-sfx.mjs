/**
 * Generator efektów dźwiękowych w stylu retro (jsfxr / chiptune).
 *
 * Skrypt jest własny, bez żadnych bibliotek i bez pobierania cudzych plików:
 * syntezuje krótkie przebiegi fal (square, saw, triangle, szum) z obwiednią
 * i zapisuje je jako 16-bitowe WAV mono. Dźwięki są własne — CC0.
 *
 * Uruchomienie:  node tools/make-sfx.mjs
 * Wynik:         public/assets/sfx/*.wav
 */

import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const SAMPLE_RATE = 44100;
const OUTPUT_DIR = join(dirname(fileURLToPath(import.meta.url)), '..', 'public', 'assets', 'sfx');

/** Ziarno szumu — ten sam plik wychodzi przy każdym uruchomieniu. */
function createNoise(seed = 0x1234567) {
  let state = seed >>> 0;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return (state / 4294967296) * 2 - 1;
  };
}

const WAVES = {
  square: (phase) => (Math.sin(phase) >= 0 ? 1 : -1),
  saw: (phase) => {
    const turn = phase / (Math.PI * 2);
    return 2 * (turn - Math.floor(turn)) - 1;
  },
  triangle: (phase) => {
    const turn = phase / (Math.PI * 2);
    return 4 * Math.abs(turn - Math.floor(turn) - 0.5) - 1;
  },
  sine: (phase) => Math.sin(phase),
};

/**
 * Jeden dźwięk to lista odcinków. Każdy odcinek ma falę, częstotliwość
 * początkową i końcową (ślizg jak w jsfxr), czas trwania i głośność.
 */
const SOUNDS = {
  // Dobra odpowiedź: dwa szybkie, wznoszące się „pyknięcia” — jak moneta w grze.
  correct: {
    segments: [
      { wave: 'square', from: 880, to: 1320, ms: 70, volume: 0.7 },
      { wave: 'square', from: 1320, to: 1760, ms: 120, volume: 0.8 },
    ],
  },

  // Błąd: niski, opadający brzęczyk — wyraźnie „nie tym razem”.
  wrong: {
    segments: [
      { wave: 'saw', from: 220, to: 140, ms: 140, volume: 0.7 },
      { wave: 'square', from: 160, to: 90, ms: 220, volume: 0.7 },
    ],
  },

  // Cios specjalny: szybkie arpeggio w górę i mocniejsze uderzenie na końcu.
  special: {
    segments: [
      { wave: 'square', from: 523, to: 523, ms: 55, volume: 0.7 },
      { wave: 'square', from: 659, to: 659, ms: 55, volume: 0.7 },
      { wave: 'square', from: 784, to: 784, ms: 55, volume: 0.75 },
      { wave: 'square', from: 1046, to: 1318, ms: 160, volume: 0.9 },
    ],
  },

  // Wygrana: mała fanfara C-dur, z dłuższą ostatnią nutą.
  win: {
    segments: [
      { wave: 'square', from: 523, to: 523, ms: 110, volume: 0.7 },
      { wave: 'square', from: 659, to: 659, ms: 110, volume: 0.7 },
      { wave: 'square', from: 784, to: 784, ms: 110, volume: 0.75 },
      { wave: 'square', from: 1046, to: 1046, ms: 150, volume: 0.8 },
      { wave: 'triangle', from: 1318, to: 1318, ms: 320, volume: 0.8 },
    ],
  },

  // Naleśnik: niski „klap” i sprężyste „boing” w górę.
  squash: {
    segments: [
      { wave: 'square', from: 210, to: 90, ms: 70, volume: 0.7 },
      { wave: 'square', from: 110, to: 470, ms: 150, volume: 0.75 },
    ],
  },

  // Gwiazdki: trzy drobne, wznoszące się błyski jak dzwoneczki.
  stars: {
    segments: [
      { wave: 'triangle', from: 1320, to: 1480, ms: 60, volume: 0.6 },
      { wave: 'triangle', from: 1650, to: 1810, ms: 60, volume: 0.6 },
      { wave: 'triangle', from: 1980, to: 2200, ms: 90, volume: 0.65 },
    ],
  },

  // Komiks: krótki trzask i niski „bonk” pod napisem BONK!/ŁUP!.
  comic: {
    segments: [
      { wave: 'noise', from: 1, to: 1, ms: 55, volume: 0.55 },
      { wave: 'square', from: 720, to: 240, ms: 110, volume: 0.75 },
    ],
  },

  // Odlot: szum powietrza i opadający ślizg, jakby wróg odlatywał.
  flight: {
    segments: [
      { wave: 'noise', from: 1, to: 1, ms: 120, volume: 0.5 },
      { wave: 'saw', from: 640, to: 210, ms: 180, volume: 0.7 },
    ],
  },

  // Uderzenie w dobrą skałę: metaliczny stuk i sypiące się kamyki (205 ms).
  hit: {
    segments: [
      { wave: 'square', from: 1250, to: 620, ms: 50, volume: 0.7 },
      { wave: 'noise', from: 1, to: 1, ms: 35, volume: 0.45 },
      { wave: 'triangle', from: 1900, to: 1300, ms: 35, volume: 0.5 },
      { wave: 'noise', from: 1, to: 1, ms: 30, volume: 0.35 },
      { wave: 'triangle', from: 1500, to: 1000, ms: 30, volume: 0.4 },
      { wave: 'noise', from: 1, to: 1, ms: 25, volume: 0.25 },
    ],
  },

  // Uderzenie w złą skałę: głuchy stuk bez kamyków (145 ms).
  hitDull: {
    segments: [
      { wave: 'saw', from: 150, to: 70, ms: 95, volume: 0.8 },
      { wave: 'square', from: 120, to: 60, ms: 50, volume: 0.7 },
    ],
  },

  // Miech: dwa podmuchy powietrza w palenisko, drugi mocniejszy (500 ms).
  bellows: {
    segments: [
      { wave: 'noise', from: 1, to: 1, ms: 190, volume: 0.35 },
      { wave: 'noise', from: 1, to: 1, ms: 60, volume: 0.08 },
      { wave: 'noise', from: 1, to: 1, ms: 250, volume: 0.6 },
    ],
  },

  // Hartowanie: plusk i długi, cichnący syk pary (640 ms).
  quench: {
    segments: [
      { wave: 'triangle', from: 420, to: 140, ms: 60, volume: 0.7 },
      { wave: 'noise', from: 1, to: 1, ms: 180, volume: 0.6 },
      { wave: 'noise', from: 1, to: 1, ms: 180, volume: 0.35 },
      { wave: 'noise', from: 1, to: 1, ms: 220, volume: 0.18 },
    ],
  },

  // Plusk spławika albo ryby: chlapnięcie i krótkie bulgnięcie (300 ms).
  splash: {
    segments: [
      { wave: 'noise', from: 1, to: 1, ms: 90, volume: 0.5 },
      { wave: 'noise', from: 1, to: 1, ms: 90, volume: 0.22 },
      { wave: 'triangle', from: 300, to: 620, ms: 120, volume: 0.5 },
    ],
  },

  // Taniec Czekusia: skoczny takt 2 s, grany w kółko; 16 dźwięków po 125 ms, 120 uderzeń na minutę.
  dance: {
    segments: [523, 659, 784, 659, 880, 440, 784, 659, 698, 880, 784, 659, 587, 392, 523, 262].map(
      (note, index) => ({
        wave: index % 4 === 0 ? 'square' : 'triangle',
        from: note,
        to: note,
        ms: 125,
        volume: index % 4 === 0 ? 0.6 : 0.8,
      }),
    ),
  },
};

/** Syntezuje dźwięk do tablicy próbek [-1, 1]. */
function render(sound) {
  const noise = createNoise();
  const totalSamples = sound.segments.reduce(
    (sum, segment) => sum + Math.round((segment.ms / 1000) * SAMPLE_RATE),
    0,
  );
  const out = new Float32Array(totalSamples);
  let offset = 0;
  let phase = 0;

  for (const segment of sound.segments) {
    const count = Math.round((segment.ms / 1000) * SAMPLE_RATE);
    const duration = count / SAMPLE_RATE;
    const attack = Math.min(0.004, duration * 0.2);
    const release = Math.min(0.012, duration * 0.4);
    const wave = WAVES[segment.wave] ?? WAVES.square;

    for (let i = 0; i < count; i += 1) {
      const t = i / SAMPLE_RATE;
      const progress = i / count;

      // Ślizg częstotliwości (wykładniczy, jak w jsfxr).
      const frequency = segment.from * Math.pow(segment.to / segment.from, progress);
      phase += (Math.PI * 2 * frequency) / SAMPLE_RATE;

      const value = segment.wave === 'noise' ? noise() : wave(phase);

      // Obwiednia: krótki atak, łagodne wybrzmienie, bez trzasków na brzegach.
      let envelope = 1;
      if (t < attack) envelope = t / attack;
      const left = duration - t;
      if (left < release) envelope = Math.min(envelope, left / release);
      // Każdy odcinek lekko gaśnie — brzmi bardziej „retro”.
      envelope *= 0.45 + 0.55 * (1 - progress);

      out[offset + i] += value * envelope * (segment.volume ?? 0.8);
    }

    offset += count;
  }

  return out;
}

/**
 * Wyrównuje głośność do wspólnego poziomu i zamienia na 16-bit PCM.
 *
 * Poziom jest niski (szczyt 0.22 ≈ −13 dBFS), bo te efekty grają razem z mową
 * z Web Speech API, której głośności nie da się podnieść powyżej 100%.
 * Fala kwadratowa ma RMS bliski szczytowi, więc przy 0.8 efekty zagłuszały wroga;
 * przy 0.22 ich RMS (≈ −16 dBFS, razy SFX_VOLUME) leży kilka dB pod mową.
 */
function master(samples, peak = 0.22) {
  let max = 0;
  for (const sample of samples) max = Math.max(max, Math.abs(sample));
  const gain = max > 0 ? peak / max : 1;

  const pcm = Buffer.alloc(samples.length * 2);
  for (let i = 0; i < samples.length; i += 1) {
    const clamped = Math.max(-1, Math.min(1, samples[i] * gain));
    pcm.writeInt16LE(Math.round(clamped * 32767), i * 2);
  }
  return pcm;
}

/** Nagłówek WAV (PCM, mono, 16 bitów). */
function wavFile(pcm) {
  const header = Buffer.alloc(44);
  header.write('RIFF', 0);
  header.writeUInt32LE(36 + pcm.length, 4);
  header.write('WAVE', 8);
  header.write('fmt ', 12);
  header.writeUInt32LE(16, 16); // rozmiar bloku fmt
  header.writeUInt16LE(1, 20); // PCM
  header.writeUInt16LE(1, 22); // mono
  header.writeUInt32LE(SAMPLE_RATE, 24);
  header.writeUInt32LE(SAMPLE_RATE * 2, 28); // bajty na sekundę
  header.writeUInt16LE(2, 32); // bajty na próbkę
  header.writeUInt16LE(16, 34); // bity na próbkę
  header.write('data', 36);
  header.writeUInt32LE(pcm.length, 40);
  return Buffer.concat([header, pcm]);
}

mkdirSync(OUTPUT_DIR, { recursive: true });

for (const [name, sound] of Object.entries(SOUNDS)) {
  const samples = render(sound);
  const file = join(OUTPUT_DIR, `${name}.wav`);
  writeFileSync(file, wavFile(master(samples)));

  const seconds = (samples.length / SAMPLE_RATE).toFixed(2);
  let peak = 0;
  for (const sample of samples) peak = Math.max(peak, Math.abs(sample));

  console.log(`${name}.wav  ${seconds}s  szczyt ${peak.toFixed(2)}  ${file}`);
}
