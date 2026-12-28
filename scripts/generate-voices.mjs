// Generator nagrań głosów wrogów (zadanie 2.2), Czekusia (W-170) i ziemniaków (W-205).
//
// Czyta src/data/enemies.json (kwestie z tagami emocji + voiceId), src/data/visitor.json i scripts/voices.json
// (tempo i instrukcje dla modelu), a potem nagrywa przez Seed-TTS 3.0 (OpenRouter) po jednym
// pliku MP3 na kwestię: public/assets/voices/<wróg>/<kwestia>.mp3.
//
// Na końcu zapisuje manifest public/assets/voices/voices.json (mapowanie kwestii → plik).
// Manifest pamięta hash tekstu i ustawień, więc kolejne uruchomienie nagrywa TYLKO brakujące
// albo zmienione kwestie — nie płacimy dwa razy za to samo.
//
// Uruchomienie (Michał, ręcznie):  npm run voices
//   npm run voices -- --dry-run          pokaż plan i koszt, nic nie nagrywaj
//   npm run voices -- --only=slime,bat   tylko wybrane postacie (visitor = Czekuś, potato = ziemniaki)
//   npm run voices -- --force            nagraj wszystko od nowa (ignoruj hash)
//
// Postać z polem `pitch` w scripts/voices.json (ziemniaki) wymaga programu ffmpeg.
//
// Klucz: OPENROUTER_API_KEY z .env.local (tak jak `npm run tts:test`). Klucz nie jest wypisywany.

import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdir, readFile, stat, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const API_URL = 'https://openrouter.ai/api/v1/audio/speech';
const MODEL_INFO_URL = 'https://openrouter.ai/api/v1/audio/speech/models/bytedance-seed/seed-tts-3-0';
const VOICES_DIR = join(ROOT, 'public/assets/voices');
const MANIFEST_FILE = join(VOICES_DIR, 'voices.json');

/** Cena Seed-TTS 3.0 w OpenRouter: 20 USD za 1 mln znaków (stan na grudzień 2026). */
const PRICE_USD_PER_MILLION_CHARS = 20;

/** Manifest zapisujemy z wersją, żeby później dało się zmienić format bez zgadywania. */
const MANIFEST_VERSION = 1;

const enemiesData = JSON.parse(await readFile(join(ROOT, 'src/data/enemies.json'), 'utf8'));
const visitorData = JSON.parse(await readFile(join(ROOT, 'src/data/visitor.json'), 'utf8'));
const potatoData = JSON.parse(await readFile(join(ROOT, 'src/data/potatoes.json'), 'utf8'));
const config = JSON.parse(await readFile(join(ROOT, 'scripts/voices.json'), 'utf8'));

const model = config.model ?? 'bytedance-seed/seed-tts-3-0';

// ---------------------------------------------------------------- argumenty

const args = process.argv.slice(2);
const flag = (name) => args.includes(`--${name}`);
const option = (name) => {
  const found = args.find((arg) => arg === `--${name}` || arg.startsWith(`--${name}=`));
  if (found === undefined) return null;
  if (found.includes('=')) return found.slice(found.indexOf('=') + 1);
  const next = args[args.indexOf(found) + 1];
  return next !== undefined && !next.startsWith('--') ? next : '';
};

const dryRun = flag('dry-run');
const force = flag('force');
const only = (option('only') ?? '')
  .split(',')
  .map((value) => value.trim())
  .filter(Boolean);

// ---------------------------------------------------------------- lista kwestii

/** Czekuś: klucze `visitor/<miejsce>-1`… po angielsku i `visitor/<miejsce>-pl-1`… po polsku. */
function visitorSpeaker() {
  return {
    id: 'visitor',
    voiceId: config.voices.visitor?.voice,
    groups: Object.entries(visitorData.lines).flatMap(([place, lines]) => [
      [place, 'en', lines.map((line) => line.en)],
      [`${place}-pl`, 'pl', lines.map((line) => line.pl)],
    ]),
  };
}

/** Magiczne ziemniaki (W-205): powitanie i zdanie z kartki każdej lekcji oraz wspólne kwestie. */
function potatoSpeaker() {
  const both = (name, lines) => [
    [name, 'en', lines.map((line) => line.en)],
    [`${name}-pl`, 'pl', lines.map((line) => line.pl)],
  ];
  return {
    id: 'potato',
    voiceId: config.voices.potato?.voice,
    groups: [
      ...potatoData.potatoes.flatMap((potato) => both(potato.id, [potato.hello])),
      ...[...potatoData.potatoes, potatoData.secret].map((potato) => [`${potato.id}-card`, 'en', [potato.card.en]]),
      ...['won', 'again', 'replies'].flatMap((name) => both(name, potatoData[name])),
    ],
  };
}

/**
 * Buduje listę wszystkich kwestii do nagrania.
 * Identyfikator kwestii w ramach wroga to `cry-1`…, `hit-1`… albo `taunt-1`… — stały, więc nazwa pliku
 * nie zależy od treści. Zmiana tekstu jest wykrywana hashem, nie nazwą pliku.
 */
function buildJobs() {
  const jobs = [];
  const problems = [];

  for (const enemy of [...enemiesData.enemies, visitorSpeaker(), potatoSpeaker()]) {
    if (only.length > 0 && !only.includes(enemy.id)) continue;

    const preset = config.voices[enemy.id];
    if (!preset) {
      problems.push(`${enemy.id}: brak wpisu w scripts/voices.json (tempo/instructions)`);
      continue;
    }
    if (typeof enemy.voiceId !== 'string' || enemy.voiceId.trim() === '') {
      problems.push(`${enemy.id}: brak identyfikatora głosu`);
      continue;
    }

    const groups = enemy.groups ?? [
      // Stare nazwy (cry, hit, taunt) zostają: te nagrania już są i nie płacimy drugi raz.
      // Kwestie leżą w danych jako mapy języków (W-92).
      ['cry', 'en', enemy.cries?.en],
      ['cry-pl', 'pl', enemy.cries?.pl],
      ['hit', 'pl', enemy.hitLines?.pl],
      ['hit-en', 'en', enemy.hitLines?.en],
      ['taunt', 'pl', enemy.tauntLines?.pl],
      ['taunt-en', 'en', enemy.tauntLines?.en],
    ];
    for (const [prefix, lang, lines] of groups) {
      if (!Array.isArray(lines)) {
        problems.push(`${enemy.id}: brak listy kwestii "${prefix}"`);
        continue;
      }
      lines.forEach((text, index) => {
        const lineId = `${prefix}-${index + 1}`;
        const relFile = `${enemy.id}/${lineId}.mp3`;
        const input = String(text);
        // Niewyraźna kwestia może mieć w voices.json własne tempo i instrukcje.
        const { speed = 1, instructions, pitch } = { ...preset, ...preset.lines?.[lineId] };
        jobs.push({
          key: `${enemy.id}/${lineId}`,
          enemyId: enemy.id,
          lineId,
          lang,
          input,
          voiceId: enemy.voiceId,
          speed,
          instructions,
          pitch,
          label: preset.label ?? enemy.id,
          relFile,
          absFile: join(VOICES_DIR, relFile),
          hash: hashOf({
            model,
            voice: enemy.voiceId,
            speed,
            instructions,
            input,
            pitch,
          }),
          chars: input.length,
        });
      });
    }
  }

  return { jobs, problems };
}

/** Hash wszystkich ustawień, które zmieniają brzmienie pliku (tekst, głos, tempo, instrukcje, wysokość). */
function hashOf({ model: modelName, voice, speed, instructions, input, pitch }) {
  return createHash('sha256')
    .update(JSON.stringify({ model: modelName, voice, speed, instructions, input, pitch }))
    .digest('hex');
}

// ---------------------------------------------------------------- manifest

async function readManifest() {
  try {
    const parsed = JSON.parse(await readFile(MANIFEST_FILE, 'utf8'));
    return parsed && typeof parsed.lines === 'object' && parsed.lines !== null ? parsed : { lines: {} };
  } catch {
    return { lines: {} };
  }
}

async function fileExists(path) {
  try {
    const info = await stat(path);
    return info.isFile() && info.size > 0;
  } catch {
    return false;
  }
}

// ---------------------------------------------------------------- API

const apiKey = process.env.OPENROUTER_API_KEY;

/**
 * Sprawdza, czy wybrane voiceId istnieją w modelu. Lista głosów jest publiczna i nie wymaga klucza,
 * więc literówka w enemies.json wychodzi przed płaceniem. Gdy lista jest niedostępna — tylko ostrzeżenie.
 */
async function checkVoices(jobs) {
  try {
    const res = await fetch(MODEL_INFO_URL, { headers: { 'X-Title': 'WordHill' } });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const info = await res.json();
    const values = info?.output_modalities?.[0]?.supported_parameters?.voice?.values;
    if (!Array.isArray(values) || values.length === 0) {
      throw new Error('brak listy głosów w odpowiedzi');
    }
    const known = new Set(values);
    const used = [...new Set(jobs.map((job) => job.voiceId))];
    const unknown = used.filter((voice) => !known.has(voice));
    for (const voice of unknown) {
      const owners = jobs.filter((job) => job.voiceId === voice).map((job) => job.enemyId);
      console.error(`BŁĄD nieznany głos "${voice}" (${[...new Set(owners)].join(', ')}) — popraw voiceId w enemies.json albo voice w scripts/voices.json`);
    }
    if (unknown.length > 0) process.exit(1);
    console.log(`Głosy sprawdzone w modelu: ${used.length} (wszystkie znane)\n`);
  } catch (err) {
    console.warn(`Nie udało się sprawdzić listy głosów (${err.message}) — lecę dalej.\n`);
  }
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/** Podnosi głos `factor` razy jak w kreskówce i przyspiesza go `tempo` razy. */
function raisePitch(mp3, { factor, tempo }) {
  const filter = [
    'aresample=48000',
    `asetrate=${Math.round(48000 * factor)}`,
    'aresample=24000',
    `atempo=${(tempo / factor).toFixed(4)}`,
    'volume=1.5dB',
    'alimiter=limit=0.95',
  ].join(',');
  const args = ['-v', 'error', '-f', 'mp3', '-i', 'pipe:0', '-af', filter, '-b:a', '64k', '-f', 'mp3', 'pipe:1'];
  const { status, stdout, stderr } = spawnSync('ffmpeg', args, { input: mp3, maxBuffer: 1 << 26 });
  if (status !== 0 || stdout.length === 0) throw new Error(`ffmpeg: ${stderr}`);
  return stdout;
}

/** Nagrywa jedną kwestię i zwraca liczbę bajtów MP3. */
async function synthesize(job) {
  let lastError = null;
  for (let attempt = 1; attempt <= 3; attempt += 1) {
    try {
      const res = await fetch(API_URL, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${apiKey}`,
          'X-Title': 'WordHill',
        },
        body: JSON.stringify({
          model,
          input: job.input,
          voice: job.voiceId,
          instructions: job.instructions,
          response_format: 'mp3',
          speed: job.speed,
        }),
      });

      const contentType = res.headers.get('content-type') ?? '';
      let bytes = Buffer.from(await res.arrayBuffer());

      if (!res.ok) {
        const detail = bytes.toString('utf8').slice(0, 300);
        // 429 (limit) i 502 (błąd u dostawcy) warto powtórzyć — nie są naliczane.
        const retryable = res.status === 429 || res.status === 502;
        if (retryable && attempt < 3) {
          console.warn(`     ponawiam po HTTP ${res.status}...`);
          await sleep(2000 * attempt);
          lastError = new Error(`HTTP ${res.status} ${res.statusText} - ${detail}`);
          continue;
        }
        throw new Error(`HTTP ${res.status} ${res.statusText} - ${detail}`);
      }
      if (contentType.includes('application/json')) {
        throw new Error(`zamiast audio przyszło JSON - ${bytes.toString('utf8').slice(0, 300)}`);
      }
      if (bytes.byteLength === 0) throw new Error('puste odpowiedzi (0 bajtów)');

      if (job.pitch !== undefined) bytes = raisePitch(bytes, job.pitch);
      await mkdir(dirname(job.absFile), { recursive: true });
      await writeFile(job.absFile, bytes);
      return { bytes: bytes.byteLength };
    } catch (err) {
      lastError = err;
      if (attempt >= 3) break;
      await sleep(1000 * attempt);
    }
  }
  throw lastError ?? new Error('nieznany błąd');
}

// ---------------------------------------------------------------- główna pętla

if (!apiKey && !dryRun) {
  console.error(
    'Brak OPENROUTER_API_KEY. Utwórz plik .env.local w folderze projektu z linią:\n' +
      '  OPENROUTER_API_KEY=twoj_klucz\n' +
      'i uruchom: npm run voices',
  );
  process.exit(1);
}

const { jobs, problems } = buildJobs();
if (problems.length > 0) {
  for (const problem of problems) console.error(`BŁĄD ${problem}`);
  process.exit(1);
}
if (jobs.length === 0) {
  console.error(
    only.length > 0
      ? `Żaden wróg nie pasuje do --only ${only.join(',')}. Dostępni: ${enemiesData.enemies.map((e) => e.id).join(', ')}, visitor, potato`
      : 'enemies.json nie ma żadnych kwestii do nagrania.',
  );
  process.exit(1);
}

// Sprawdzamy przed nagrywaniem, żeby nie zapłacić za pliki, których nie da się przerobić.
if (!dryRun && jobs.some((job) => job.pitch !== undefined) && spawnSync('ffmpeg', ['-version']).status !== 0) {
  console.error('Brak programu ffmpeg, a głos ziemniaków go potrzebuje (pole pitch w scripts/voices.json).');
  process.exit(1);
}

if (!dryRun) await checkVoices(jobs);

const manifest = await readManifest();
const plannedManifest = {};
// Przy --only nie ruszamy wpisów pozostałych wrogów.
if (only.length > 0) {
  const jobKeys = new Set(jobs.map((job) => job.key));
  for (const [key, entry] of Object.entries(manifest.lines)) {
    if (!jobKeys.has(key)) plannedManifest[key] = entry;
  }
}

let todoChars = 0;
let doneFiles = 0;
let skipped = 0;
let failures = 0;
let generatedFiles = 0;

console.log(
  `${dryRun ? 'PLAN' : 'Nagrywanie'}: ${jobs.length} kwestii, model ${model}\n`,
);

for (const job of jobs) {
  const previous = manifest.lines[job.key];
  const unchanged =
    !force &&
    previous !== undefined &&
    previous.hash === job.hash &&
    (await fileExists(job.absFile));

  if (unchanged) {
    skipped += 1;
    doneFiles += 1;
    plannedManifest[job.key] = previous;
    console.log(`POMIŃ  ${job.relFile}  (bez zmian)`);
    continue;
  }

  todoChars += job.chars;

  if (dryRun) {
    console.log(
      `NAGRAJ ${job.relFile}  ${job.chars} znaków  [${job.lang}] "${job.input}"`,
    );
    plannedManifest[job.key] = previous ?? {
      file: job.relFile,
      lang: job.lang,
      voiceId: job.voiceId,
      text: job.input,
      chars: job.chars,
      hash: job.hash,
    };
    continue;
  }

  try {
    const { bytes } = await synthesize(job);
    generatedFiles += 1;
    plannedManifest[job.key] = {
      enemy: job.enemyId,
      file: job.relFile,
      lang: job.lang,
      voiceId: job.voiceId,
      text: job.input,
      chars: job.chars,
      hash: job.hash,
      bytes,
    };
    console.log(
      `OK     ${job.relFile}  ${job.chars} znaków  ${(bytes / 1024).toFixed(1)} kB  ` +
        `[${job.label}] "${job.input}"`,
    );
  } catch (err) {
    failures += 1;
    // Nieudanej kwestii nie zapisujemy w manifeście — następne uruchomienie spróbuje ponownie.
    if (previous !== undefined) plannedManifest[job.key] = previous;
    console.error(`BŁĄD   ${job.relFile}: ${err.message}`);
  }
}

const generatedChars = todoChars;
const totalChars = jobs.reduce((sum, job) => sum + job.chars, 0);
const usd = (chars) => `$${((chars * PRICE_USD_PER_MILLION_CHARS) / 1_000_000).toFixed(4)}`;

console.log('\n--- podsumowanie ---');
console.log(`Kwestii w planie:     ${jobs.length}  (${totalChars} znaków)`);
console.log(`Do nagrania:          ${dryRun ? todoChars : generatedChars} znaków`);
console.log(`Nagrano:              ${generatedFiles} plików`);
console.log(`Pominięto (bez zmian): ${skipped} plików`);
if (dryRun) {
  console.log(`Szacowany koszt:      ${usd(todoChars)} (przy ${PRICE_USD_PER_MILLION_CHARS} USD za 1 mln znaków)`);
} else {
  console.log(`Koszt tego uruchomienia: ${usd(generatedChars)} (przy ${PRICE_USD_PER_MILLION_CHARS} USD za 1 mln znaków)`);
}
console.log(`Cały zestaw nagrań:   ${doneFiles + generatedFiles}/${jobs.length} plików`);

if (dryRun) {
  console.log('\nTo był plan (--dry-run). Nic nie nagrano, manifestu nie zmieniono.');
  process.exit(failures > 0 ? 1 : 0);
}

const output = {
  version: MANIFEST_VERSION,
  model,
  priceUsdPerMillionChars: PRICE_USD_PER_MILLION_CHARS,
  generatedAt: new Date().toISOString(),
  lines: plannedManifest,
};
await mkdir(VOICES_DIR, { recursive: true });
await writeFile(MANIFEST_FILE, `${JSON.stringify(output, null, 2)}\n`);
console.log(`Manifest: public/assets/voices/voices.json (${Object.keys(plannedManifest).length} kwestii)`);

if (failures > 0) {
  console.error(`\nNie udało się nagrać ${failures} kwestii — uruchom ponownie, dogra tylko brakujące.`);
  process.exit(1);
}