// Test głosów Seed-TTS przez OpenRouter (zadanie 2.1).
// Uruchomienie: npm run tts:test  (klucz czytany z .env.local przez node --env-file)
// Wynik: 6 plików MP3 w tts-test/ (folder ignorowany przez git).
// Klucz NIGDY nie jest wypisywany.

import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

const API_URL = 'https://openrouter.ai/api/v1/audio/speech';
const MODEL = 'bytedance-seed/seed-tts-3-0';
const OUT_DIR = 'tts-test';

// Trzy różne głosy z listy Seed-TTS (multi_* = wielojęzyczne, mówią po angielsku i polsku).
// Lista głosów: https://openrouter.ai/api/v1/audio/speech/models/bytedance-seed/seed-tts-3-0
const VOICES = [
  {
    slug: 'gruby',
    name: 'Godfather (gruby, niski męski)',
    voice: 'multi_male_godfather_v3_uranus_bigtts',
  },
  {
    slug: 'piskliwy',
    name: 'Peiqi (piskliwy, dziecinny)',
    voice: 'multi_female_peiqi_v3_uranus_bigtts',
  },
  {
    slug: 'dramatyczny',
    name: 'Tom Hiddleston (dramatyczny aktor)',
    voice: 'multi_male_tom_hiddleston_p1_v3_uranus_bigtts',
  },
];

// Próbki z tagami emocji w tekście (tagi czyta model, są obsługiwane przez Seed-TTS).
const SAMPLES = [
  {
    slug: 'gruby',
    lang: 'en',
    input: '[grumpy] Ouch! My nose!',
  },
  {
    slug: 'gruby',
    lang: 'pl',
    input: '[angry] Ała! Nikt mnie nie uprzedzał, że umiesz angielski!',
  },
  {
    slug: 'piskliwy',
    lang: 'en',
    input: '(laughs) Ha! You missed!',
  },
  {
    slug: 'piskliwy',
    lang: 'pl',
    input: '(laughs) Ha! Nie trafiłeś!',
  },
  {
    slug: 'dramatyczny',
    lang: 'en',
    input: '[dramatic] The dragon guards the treasure... and he is very hungry.',
  },
  {
    slug: 'dramatyczny',
    lang: 'pl',
    input: '[dramatic] Smok pilnuje skarbu... i jest bardzo głodny.',
  },
];

const apiKey = process.env.OPENROUTER_API_KEY;
if (!apiKey) {
  console.error(
    'Brak OPENROUTER_API_KEY. Utwórz plik .env.local w folderze projektu z linią:\n' +
      '  OPENROUTER_API_KEY=twoj_klucz\n' +
      'i uruchom: npm run tts:test',
  );
  process.exit(1);
}

async function synthesize({ slug, lang, input }) {
  const voice = VOICES.find((v) => v.slug === slug);
  if (!voice) throw new Error(`Nieznany głos: ${slug}`);

  const res = await fetch(API_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
      'X-Title': 'English Quest',
    },
    body: JSON.stringify({
      model: MODEL,
      input,
      voice: voice.voice,
      response_format: 'mp3',
      speed: 1,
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
  return { file, bytes: bytes.byteLength, input, voice: voice.name };
}

await mkdir(OUT_DIR, { recursive: true });

let failures = 0;
for (const sample of SAMPLES) {
  try {
    const { file, bytes, voice } = await synthesize(sample);
    console.log(`OK   ${file}  (${(bytes / 1024).toFixed(1)} kB)  ${voice}  "${sample.input}"`);
  } catch (err) {
    failures++;
    console.error(`BŁĄD ${sample.slug}-${sample.lang}: ${err.message}`);
  }
}

console.log(`\nGotowe: ${SAMPLES.length - failures}/${SAMPLES.length} plików w ${OUT_DIR}/`);
if (failures > 0) process.exit(1);
