/**
 * Generator muzyki w stylu 16-bit (W-154): własna synteza i własna melodia, CC0,
 * bez bibliotek i bez cudzych nagrań. Utwór jest pętlą: ogony nut i echo z końca
 * przechodzą na początek, a plik ma po 0,25 s zapasu z obu stron (patrz `music.ts`).
 *
 * Uruchomienie:  npm run music   (potrzebny program ffmpeg, robi z WAV plik MP3)
 * Wynik:         public/assets/music/*.mp3
 */
import { execFileSync } from 'node:child_process';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const SR = 32000; // tyle miała konsola 16-bit
const OUT = join(dirname(fileURLToPath(import.meta.url)), '..', 'public', 'assets', 'music');
const PC = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const pc = (s) => PC[s[0]] + (s[1] === '#' ? 1 : s[1] === 'b' ? -1 : 0);
const midi = (s) => pc(s) + 12 * (Number(s.at(-1)) + 1);
const hz = (m) => 440 * 2 ** ((m - 69) / 12);

let seed = 7;
const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 1073741823.5 - 1; };

/** Barwy: harmoniczne, atak, zanik (s; 0 = nuta trzymana), puszczenie, wibrato. */
const INST = {
  flute: { h: [1, .28, .1, .03], a: .05, d: 0, r: .12, vib: .006, breath: .025 },
  ocarina: { h: [1, .08, .12], a: .04, d: 0, r: .14, vib: .005, breath: .015 },
  clarinet: { h: [1, .05, .42, .04, .18, .02, .07], a: .02, d: 0, r: .07, vib: .003 },
  reed: { h: [1, .5, .35, .22, .12, .06], a: .06, d: 0, r: .12, vib: .002, detune: .004 },
  horn: { h: [1, .62, .38, .2, .1, .05], a: .035, d: 0, r: .1, vib: .003 },
  square: { h: [1, 0, .33, 0, .2, 0, .1], a: .008, d: 0, r: .06, vib: .004 },
  strings: { h: [1, .5, .3, .18, .08], a: .25, d: 0, r: .4, vib: .003, detune: .006 },
  lute: { h: [1, .55, .4, .22, .16, .09], a: .003, d: .55, r: .15, dh: .7 },
  harp: { h: [1, .3, .16, .06], a: .004, d: .9, r: .4, dh: .8 },
  pizz: { h: [1, .5, .22, .1], a: .003, d: .16, r: .06, dh: .6 },
  marimba: { h: [1, 0, 0, .3, 0, 0, 0, 0, 0, .06], a: .002, d: .3, r: .2, dh: .5 },
  kalimba: { h: [1, .12, .05, 0, 0, .1], a: .002, d: .7, r: .4, dh: .6 },
  bass: { h: [1, .5, .2, .08], a: .006, d: .7, r: .08, dh: .5 },
};

class Track {
  constructor(seconds) {
    this.n = Math.round(seconds * SR);
    this.L = new Float64Array(this.n); this.R = new Float64Array(this.n); this.S = new Float64Array(this.n);
  }
  put(i, v, pan, send) {
    i %= this.n;
    this.L[i] += v * Math.cos((pan + 1) * Math.PI / 4); this.R[i] += v * Math.sin((pan + 1) * Math.PI / 4);
    this.S[i] += v * send;
  }
  note(name, t, dur, m, vol, pan = 0, send = .3) {
    const I = INST[name], f = hz(m), s0 = Math.round(t * SR);
    const gate = I.d ? dur + I.d * .6 : dur;
    const len = Math.round((gate + I.r) * SR), w = 2 * Math.PI / SR;
    const hs = I.h.map((g, k) => [k + 1, g]).filter(([k, g]) => g && k * f < 11000);
    let ph = 0, ph2 = 1, lp = 0;
    for (let i = 0; i < len; i++) {
      const s = i / SR;
      const vib = I.vib ? I.vib * Math.min(1, Math.max(0, (s - .18) * 4)) * Math.sin(2 * Math.PI * 5.2 * s) : 0;
      ph += w * f * (1 + vib);
      let v = 0;
      for (const [k, g] of hs) v += g * Math.sin(k * ph) * (I.dh ? Math.exp(-s * (k - 1) * I.dh / I.d) : 1);
      if (I.detune) { ph2 += w * f * (1 + I.detune + vib); let u = 0; for (const [k, g] of hs) u += g * Math.sin(k * ph2); v = (v + u) * .6; }
      if (I.breath) { lp += .25 * (rnd() - lp); v += lp * I.breath * 4; }
      let e = Math.min(1, s / I.a);
      if (I.d) e *= Math.exp(-s / I.d);
      if (s > gate) e *= Math.max(0, 1 - (s - gate) / I.r) ** 2;
      this.put(s0 + i, v * e * vol, pan, send);
    }
  }
  drum(kind, t, vol, pan = 0) {
    const D = { kick: .22, snare: .16, hat: .05, shaker: .07, tom: .28, frame: .22, anvil: .5, drip: .12, wave: 4.5 }[kind];
    const s0 = Math.round(t * SR); let lp = 0, hp = 0, ph = 0;
    for (let i = 0; i < D * SR; i++) {
      const s = i / SR, n = rnd(); let v = 0;
      if (kind === 'kick') { ph += 2 * Math.PI * (48 + 90 * Math.exp(-s * 38)) / SR; v = Math.sin(ph) * Math.exp(-s * 16); }
      else if (kind === 'tom' || kind === 'frame') { ph += 2 * Math.PI * ((kind === 'tom' ? 95 : 130) + 50 * Math.exp(-s * 30)) / SR; lp += .3 * (n - lp); v = Math.sin(ph) * Math.exp(-s * 14) + lp * .5 * Math.exp(-s * 60); }
      else if (kind === 'snare') { lp += .45 * (n - lp); v = lp * Math.exp(-s * 26) + .4 * Math.sin(2 * Math.PI * 185 * s) * Math.exp(-s * 30); }
      else if (kind === 'hat') { lp += .5 * (n - lp); v = (n - lp) * Math.exp(-s * 80); }
      else if (kind === 'shaker') { lp += .5 * (n - lp); v = (n - lp) * Math.sin(Math.PI * s / D) ** 2; }
      else if (kind === 'anvil') { for (const [f, g, d] of [[1318, 1, 9], [2093, .5, 13], [3560, .25, 22]]) v += g * Math.sin(2 * Math.PI * f * s) * Math.exp(-s * d); v *= Math.min(1, s * 900); }
      else if (kind === 'drip') { ph += 2 * Math.PI * (900 + 5200 * s) / SR; v = Math.sin(ph) * Math.exp(-s * 34) * Math.min(1, s * 400); }
      else if (kind === 'wave') { lp += .06 * (n - lp); hp += .004 * (lp - hp); v = (lp - hp) * Math.sin(Math.PI * s / D) ** 2 * 2; }
      this.put(s0 + i, v * vol, pan, kind === 'drip' ? .7 : kind === 'anvil' ? .3 : .06);
    }
  }
  /** Echo ze sprzężeniem, liczone dwa razy w kółko, żeby pętla nie miała szwu. */
  finish(echo, fb = .38, wet = .5) {
    const d = Math.round(echo * SR), a = new Float64Array(d), b = new Float64Array(d); let la = 0, lb = 0;
    for (let p = 0; p < 2; p++) for (let i = 0; i < this.n; i++) {
      const x = this.S[i];
      const q = (p * this.n + i) % d, ea = a[q], eb = b[q];
      la += .35 * (ea - la); lb += .35 * (eb - lb);
      a[q] = x + lb * fb; b[q] = la * .9;
      if (p) { this.L[i] += ea * wet; this.R[i] += eb * wet; }
    }
  }
  /** Wspólna średnia głośność (−20 dBFS RMS) i miękki ogranicznik szczytów. */
  wav(file) {
    let e = 0; for (let i = 0; i < this.n; i++) e += this.L[i] ** 2 + this.R[i] ** 2;
    const g = .1 / Math.sqrt(e / (2 * this.n)); const lim = (x) => Math.tanh(x * g / .8) * .8;
    const PAD = Math.round(.25 * SR), N = this.n + 2 * PAD, buf = Buffer.alloc(44 + N * 4); let peak = 0;
    buf.write('RIFF', 0); buf.writeUInt32LE(36 + N * 4, 4); buf.write('WAVEfmt ', 8); buf.writeUInt32LE(16, 16);
    buf.writeUInt16LE(1, 20); buf.writeUInt16LE(2, 22); buf.writeUInt32LE(SR, 24); buf.writeUInt32LE(SR * 4, 28);
    buf.writeUInt16LE(4, 32); buf.writeUInt16LE(16, 34); buf.write('data', 36); buf.writeUInt32LE(N * 4, 40);
    for (let i = 0; i < N; i++) {
      const j = (i - PAD + this.n) % this.n, l = lim(this.L[j]), r = lim(this.R[j]);
      peak = Math.max(peak, Math.abs(l), Math.abs(r));
      buf.writeInt16LE(Math.round(l * 32767), 44 + i * 4); buf.writeInt16LE(Math.round(r * 32767), 46 + i * 4);
    }
    writeFileSync(file, buf); return peak;
  }
}

const QUAL = { '': [0, 4, 7], m: [0, 3, 7], 7: [0, 4, 7, 10], m7: [0, 3, 7, 10] };
const chord = (c) => { const m = /^([A-G][#b]?)(.*)$/.exec(c); return { root: (pc(m[1]) + 12) % 12, tones: QUAL[m[2]].map((x) => (pc(m[1]) + x + 12) % 12) }; };
/** Dźwięki akordu ułożone od `lo` w górę; indeks większy niż liczba dźwięków idzie oktawę wyżej. */
const voicing = (c, lo) => { const v = c.tones.map((t) => lo + ((t - lo) % 12 + 12) % 12).sort((x, y) => x - y); return (i) => v[i % v.length] + 12 * Math.floor(i / v.length); };

function song(cfg) {
  const u = 60 / cfg.bpm / 4, bar = cfg.bar, bars = cfg.chords.length, T = new Track(bars * bar * u);
  const swing = (p) => (cfg.swing && p % 4 === 2 ? cfg.swing : 0);
  const at = (b, p) => (b * bar + p + swing(p)) * u;
  const chordAt = (b, p) => { const c = cfg.chords[b].split(' '); return chord(c[Math.min(c.length - 1, Math.floor(p / (bar / c.length)))]); };
  let strong = 0, ok = 0;
  const melody = (inst, from, text, vol, o = {}) => text.trim().split('|').forEach((s, i) => {
    let p = 0;
    for (const tok of s.trim().split(/\s+/)) {
      const [n, d] = tok.split(':'); const dur = Number(d);
      if (n !== 'r') {
        const m = midi(n) + (o.up ?? 0), c = chordAt(from + i, p);
        if (p % (bar === 12 ? 6 : 8) === 0) { strong++; if (c.tones.includes(m % 12)) ok++; else console.log('  poza akordem', cfg.id, from + i + 1, tok); }
        T.note(inst, at(from + i, p), dur * u * (o.legato ?? .92), m, vol * (p % 8 === 0 ? 1.08 : .95), o.pan ?? 0, o.send ?? .35);
      }
      p += dur;
    }
    if (p !== bar) throw new Error(`${cfg.id}: takt ${from + i + 1} ma ${p}, a nie ${bar}`);
  });
  /** Wzór akompaniamentu: tablica [pozycja, indeks dźwięku, długość]. */
  const arp = (inst, b0, b1, lo, pat, vol, pan = 0, send = .25) => { for (let b = b0; b < b1; b++) for (const [p, i, d] of pat) T.note(inst, at(b, p), d * u, voicing(chordAt(b, p), lo)(i), vol * (p === 0 ? 1.1 : 1), pan, send); };
  const pad = (inst, b0, b1, lo, vol) => { for (let b = b0; b < b1; b++) { const k = cfg.chords[b].split(' ').length; for (let h = 0; h < k; h++) { const p = h * bar / k; [0, 1, 2].forEach((i) => T.note(inst, at(b, p), bar / k * u * .97, voicing(chordAt(b, p), lo)(i), vol, (i - 1) * .5, .3)); } } };
  /** Bas: [pozycja, 0 = pryma albo 7 = kwinta albo 12 = oktawa, długość]. */
  const bass = (b0, b1, pat, vol, inst = 'bass') => { for (let b = b0; b < b1; b++) for (const [p, off, d] of pat) { const r = chordAt(b, p).root; T.note(inst, at(b, p), d * u * .9, (r < 4 ? 36 : 24) + r + 12 + off, vol, 0, .05); } };
  const drums = (b0, b1, kind, ps, vol, pan = 0) => { for (let b = b0; b < b1; b++) for (const p of ps) T.drum(kind, at(b, p), vol * (1 + .08 * rnd()), pan); };
  cfg.play({ T, at, melody, arp, pad, bass, drums, bars });
  T.finish((cfg.echo ?? 3) * u);
  const wav = join(OUT, cfg.id + '.wav');
  const peak = T.wav(wav);
  // Stałe 80 kb/s: z tej liczby korzysta test długości pliku.
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', wav, '-c:a', 'libmp3lame', '-b:a', '80k', '-map_metadata', '-1', wav.replace(/wav$/, 'mp3')]);
  rmSync(wav);
  console.log(cfg.id.padEnd(8), (T.n / SR).toFixed(3) + ' s', 'szczyt', peak.toFixed(2), `mocne miary w akordzie ${ok}/${strong}`);
}

const eighths = (idx, len = 2) => idx.map((i, k) => [k * 2, i, len]);
const A = (...x) => x.join('|');

const SONGS = [
  { id: 'menu', bpm: 116, bar: 16,
    chords: ['Gm', 'Gm', 'F', 'Gm', 'Gm', 'Bb', 'C', 'D', 'Eb', 'F', 'Gm', 'D', 'Eb', 'F', 'D', 'Gm', 'Gm', 'Gm', 'F', 'Gm', 'Gm', 'Bb', 'C', 'D'],
    play({ melody, arp, pad, bass, drums }) {
      const a = 'G4:2 A4:2 Bb4:2 G4:2 D5:4 D5:2 C5:2|Bb4:2 A4:2 G4:2 Bb4:2 G4:2 F4:2 G4:4|A4:2 C5:2 F5:2 C5:2 A4:4 C5:4|Bb4:2 A4:2 G4:2 F4:2 G4:6 r:2|G4:2 A4:2 Bb4:2 G4:2 D5:4 F5:2 D5:2|F5:2 D5:2 Bb4:2 D5:2 F5:4 r:2 F5:2|E5:2 G5:2 E5:2 C5:2 E5:4 G4:4|F#4:2 A4:2 D5:2 C5:2 A4:4 D5:4';
      melody('clarinet', 0, a, .24, { legato: .72 });
      melody('flute', 8, 'G5:4 Eb5:2 G5:2 Bb5:6 r:2|A5:4 F5:2 A5:2 C5:6 r:2|Bb5:4 G5:2 D5:2 G5:4 Bb5:4|A5:6 G5:2 F#5:4 D5:4|G5:4 Eb5:2 F5:2 G5:4 Bb4:4|A4:2 C5:2 F5:4 A5:4 G5:4|F#5:4 D5:2 E5:2 F#5:4 A5:4|G5:10 r:6', .26);
      melody('clarinet', 16, a, .2, { legato: .72 }); melody('pizz', 16, a, .2, { up: 12, pan: .35 });
      arp('pizz', 0, 24, 55, [[2, 0, 1], [2, 1, 1], [2, 2, 1], [6, 0, 1], [6, 1, 1], [6, 2, 1], [10, 0, 1], [10, 1, 1], [10, 2, 1], [14, 0, 1], [14, 1, 1], [14, 2, 1]], .1, -.35);
      pad('strings', 8, 16, 55, .035); bass(0, 24, [[0, 0, 3], [4, 7, 3], [8, 0, 3], [12, 7, 3]], .32);
      drums(0, 24, 'frame', [0, 3, 6, 8, 12], .24); drums(0, 24, 'shaker', [2, 4, 6, 10, 12, 14], .08, .35);
    } },
];

mkdirSync(OUT, { recursive: true });
SONGS.forEach(song);
