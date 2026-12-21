// Test głosów Seed-TTS przez OpenRouter (zadanie 2.1).
// Uruchomienie: npm run tts:test  (klucz czytany z .env.local przez node --env-file)
// Głosy i instrukcje: scripts/voices.json. Próbki EN/PL: prawdziwe okrzyki i teksty wrogów
// z src/data/enemies.json + linijka narratora.
// Wynik: po dwa pliki MP3 na rolę w tts-test/ (folder ignorowany przez git).
// Klucz NIGDY nie jest wypisywany.

import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const API_URL = 'https://openrouter.ai/api/v1/audio/speech';
const OUT_DIR = join(ROOT, 'tts-test');

const config = JSON.parse(await readFile(join(ROOT, 'scripts/voices.json'), 'utf8'));
const enemiesData = JSON.parse(await readFile(join(ROOT, 'src/data/enemies.json'), 'utf8'));

// Role do nagrania: najpierw narrator, potem wrogowie w kolejności z enemies.json.
function buildSamples() {
  const samples = [];
  const narrator = config.voices.narrator;
  if (!narrator) throw new Error('Brak głosu "narrator" w scripts/voices.json');
  for (const [lang, text] of Object.entries(narrator.samples)) {
    samples.push({ slug: 'narrator', lang, input: text, voice: narrator.voice });
  }

  for (const enemy of enemiesData.enemies) {
    const preset = config.voices[enemy.id];
    if (!preset) {
      console.warn(`POMINIĘTY ${enemy.id}: brak wpisu w scripts/voices.json`);
      continue;
    }
    // Głos jest w enemies.json (voiceId), bo z niego korzysta też generator nagrań.
    // Pierwszy okrzyk po angielsku i pierwsza kwestia po trafieniu (po polsku) — realne teksty z gry.
    samples.push({ slug: enemy.id, lang: 'en', input: enemy.cries[0], voice: enemy.voiceId });
    samples.push({ slug: enemy.id, lang: 'pl', input: enemy.hitLinesPl[0], voice: enemy.voiceId });
  }
  return samples;
}

const apiKey = process.env.OPENROUTER_API_KEY;
if (!apiKey) {
  console.error(
    'Brak OPENROUTER_API_KEY. Utwórz plik .env.local w folderze projektu z linią:\n' +
      '  OPENROUTER_API_KEY=twoj_klucz\n' +
      'i uruchom: npm run tts:test',
  );
  process.exit(1);
}

async function synthesize({ slug, lang, input, voice }) {
  const preset = config.voices[slug];
  if (!preset) throw new Error(`Nieznany głos: ${slug}`);

  const res = await fetch(API_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
      'X-Title': 'English Quest',
    },
    body: JSON.stringify({
      model: config.model,
      input,
      voice: voice ?? preset.voice,
      instructions: preset.instructions,
      response_format: 'mp3',
      speed: preset.speed ?? 1,
    }),
  });

  const contentType = res.headers.get('content-type') ?? '';
  const bytes = await res.arrayBuffer();

  if (!res.ok) {
    const detail = new TextDecoder().decode(bytes).slice(0, 500);
    throw new Error(`HTTP ${res.status} ${res.statusText} - ${detail}`);
  }
  if (contentType.includes('application/json')) {
    const detail = new TextDecoder().decode(bytes).slice(0, 500);
    throw new Error(`Zamiast audio przyszło JSON - ${detail}`);
  }
  if (bytes.byteLength === 0) {
    throw new Error('Puste odpowiedzi (0 bajtów)');
  }

  const file = join(OUT_DIR, `${slug}-${lang}.mp3`);
  await writeFile(file, Buffer.from(bytes));
  return { file, bytes: bytes.byteLength };
}

const samples = buildSamples();
// Filtr: `npm run tts:test -- --only spider` nagrywa tylko wybrane role (po przecinku).
const onlyArg = process.argv.find((arg) => arg.startsWith('--only'));
const only = onlyArg
  ? (onlyArg.includes('=') ? onlyArg.split('=')[1] : process.argv[process.argv.indexOf(onlyArg) + 1] ?? '')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
  : [];
const selected = only.length > 0 ? samples.filter((sample) => only.includes(sample.slug)) : samples;

if (only.length > 0 && selected.length === 0) {
  console.error(`Żadna rola nie pasuje do --only ${only.join(',')}. Dostępne: ${Object.keys(config.voices).join(', ')}`);
  process.exit(1);
}

await mkdir(OUT_DIR, { recursive: true });

let failures = 0;
for (const sample of selected) {
  const preset = config.voices[sample.slug];
  try {
    const { file, bytes } = await synthesize(sample);
    console.log(
      `OK   ${file.replace(ROOT + '/', '')}  (${(bytes / 1024).toFixed(1)} kB)  ` +
        `${sample.slug} [${preset.label}]  "${sample.input}"`,
    );
  } catch (err) {
    failures++;
    console.error(`BŁĄD ${sample.slug}-${sample.lang}: ${err.message}`);
  }
}

console.log('\nGłosy w tym teście:');
for (const [slug, preset] of Object.entries(config.voices)) {
  console.log(`  ${slug.padEnd(10)} ${preset.label.padEnd(34)} ${preset.voice}`);
}

console.log(`\nGotowe: ${selected.length - failures}/${selected.length} plików w tts-test/`);
if (failures > 0) process.exit(1);
