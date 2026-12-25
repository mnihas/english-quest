/**
 * Rysuje ikony gry (public/icons/) z małej siatki pikseli: złota litera „W” na wyspie.
 * Uruchomienie: npm run icons. Bez dodatkowych bibliotek, PNG zapisuje zlib z Node.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { crc32, deflateSync } from 'node:zlib';

const OUT_DIR = process.argv[2] ?? 'public/icons';

const COLORS = {
  sea: '#2f6f9f',
  seaLight: '#5aa9e6',
  foam: '#c4ecf7',
  sand: '#f0b27a',
  grass: '#8fd05a',
  grassDark: '#5fa845',
  outline: '#2a1c2e',
  gold: '#ffd166',
  goldLight: '#fff0b8',
  goldDark: '#d9922e',
  snow: '#eef3fb',
  rock: '#7d86a3',
  rockDark: '#5b6382',
};

/** Litera W: # złoto. Obrys, światło i cień dokłada `drawLetter`. */
const LETTER = [
  '####............####',
  '####............####',
  '####............####',
  '####....####....####',
  '####....####....####',
  '####...######...####',
  '####...######...####',
  '####..########..####',
  '####..########..####',
  '#########..#########',
  '########....########',
  '#######......#######',
  '######........######',
  '#####..........#####',
];

/** Scena ma środek w (0, 0), więc każdy rozmiar ikony wycina z niej swój kawałek. */
function createScene() {
  const pixels = new Map();
  const put = (x, y, color) => pixels.set(`${x},${y}`, color);

  // Wyspa: elipsy od morza do trawy.
  const ellipse = (cx, cy, rx, ry, color) => {
    for (let y = Math.floor(cy - ry); y <= cy + ry; y += 1) {
      for (let x = Math.floor(cx - rx); x <= cx + rx; x += 1) {
        const dx = (x + 0.5 - cx) / rx;
        const dy = (y + 0.5 - cy) / ry;
        if (dx * dx + dy * dy <= 1) put(x, y, color);
      }
    }
  };
  ellipse(0, 5, 15, 9.5, 'foam');
  ellipse(0, 5, 14, 8.5, 'sand');
  ellipse(0, 4.5, 13, 7.5, 'grass');
  ellipse(0, 8, 9, 2.6, 'grassDark');

  // Góra za literą.
  for (let row = 0; row < 11; row += 1) {
    const y = -14 + row;
    const half = row + 1;
    for (let x = -half; x < half; x += 1) {
      const edge = x === -half || x === half - 1;
      put(x, y, edge ? 'outline' : row < 5 ? 'snow' : x < 1 ? 'rock' : 'rockDark');
    }
  }

  drawLetter(put, -10, -8);

  // Fale na morzu.
  for (const [x, y] of [[-14, -11], [9, -12], [-15, -3], [12, -4], [-11, 15], [8, 15], [-19, 10], [17, 11], [-20, -15], [16, -17]]) {
    for (let i = 0; i < 3; i += 1) put(x + i, y, 'seaLight');
  }
  return (x, y) => COLORS[pixels.get(`${x},${y}`) ?? 'sea'];
}

function drawLetter(put, left, top) {
  const filled = (x, y) => LETTER[y]?.[x] === '#';
  for (let y = -1; y <= LETTER.length + 1; y += 1) {
    for (let x = -1; x <= LETTER[0].length; x += 1) {
      if (filled(x, y)) {
        const light = !filled(x, y - 1) || !filled(x - 1, y);
        put(left + x, top + y, light ? 'goldLight' : filled(x, y + 1) ? 'gold' : 'goldDark');
      } else if ([-1, 0, 1].some((dx) => [-2, -1, 0, 1].some((dy) => filled(x + dx, y + dy)))) {
        put(left + x, top + y, 'outline');
      }
    }
  }
}

function pngChunk(type, data) {
  const body = Buffer.concat([Buffer.from(type), data]);
  const chunk = Buffer.alloc(body.length + 8);
  chunk.writeUInt32BE(data.length, 0);
  body.copy(chunk, 4);
  chunk.writeUInt32BE(crc32(body), body.length + 4);
  return chunk;
}

/** Ikona size×size; jeden piksel sceny ma `scale` pikseli. */
function renderPng(colorAt, size, scale) {
  const raw = Buffer.alloc((size * 3 + 1) * size);
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const color = colorAt(Math.floor((x - size / 2) / scale), Math.floor((y - size / 2) / scale));
      raw.writeUIntBE(parseInt(color.slice(1), 16), y * (size * 3 + 1) + 1 + x * 3, 3);
    }
  }
  const header = Buffer.alloc(13);
  header.writeUInt32BE(size, 0);
  header.writeUInt32BE(size, 4);
  header.set([8, 2, 0, 0, 0], 8);
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    pngChunk('IHDR', header),
    pngChunk('IDAT', deflateSync(raw, { level: 9 })),
    pngChunk('IEND', Buffer.alloc(0)),
  ]);
}

const scene = createScene();
mkdirSync(OUT_DIR, { recursive: true });
// Ikona maskable ma mniejszą skalę: telefon może przyciąć ją do koła o średnicy 80%.
for (const [name, size, scale] of [
  ['icon-192.png', 192, 6],
  ['icon-512.png', 512, 16],
  ['icon-maskable-512.png', 512, 12],
  ['apple-touch-icon.png', 180, 5],
]) {
  writeFileSync(join(OUT_DIR, name), renderPng(scene, size, scale));
  console.log(`${name}: ${size}×${size}`);
}
