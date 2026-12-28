/** Rysunki pamiątek (W-174) i zgub (W-196) Czekusia, 16×16 pikseli. Czysty TypeScript bez Phasera. */

import { PixelBuffer } from './pixelBuffer';
import type { VisitorPlace } from './visitor';
import type { FindId } from './visitorFinds';

export const SOUVENIR_ART_SIZE = 16;

const PALETTE: Readonly<Record<string, number>> = {
  o: 0x3f2631, // obrys
  w: 0xfff6e4,
  W: 0xd4c8be,
  r: 0xe2443c,
  R: 0xa52a35,
  y: 0xffd166,
  Y: 0xd08a22,
  b: 0x5ab0f0,
  B: 0x2a6bb8,
  g: 0x9a94a8,
  G: 0x6c667c,
  p: 0xff9ec4,
  P: 0xd86a9a,
  n: 0xc07a3c,
  k: 0x1a1220,
  v: 0x4fb559,
};

const SOUVENIRS: Readonly<Record<VisitorPlace, readonly string[]>> = {
  // Budzik, który stanął.
  map: [
    '................',
    '..ooo......ooo..',
    '.orrro.oo.orrro.',
    '.orrooooooooRro.',
    '..oorrrrrrrroo..',
    '..orwwwwwwwwRo..',
    '.orwwwwkwwwwwRo.',
    '.orwwwwkwwwwwRo.',
    '.orwwwwkwwwwwRo.',
    '.orwwwwkkkkwwRo.',
    '.orwwwwwwwwwwRo.',
    '.orwwwwwwwwwWRo.',
    '..orwwwwwwwWRo..',
    '..ooRRRRRRRRoo..',
    '.ooo.oooooo.ooo.',
    '.oo..........oo.',
  ],
  // Popcorn z widowni.
  arena: [
    '................',
    '.....ooo.oo.....',
    '....owwwowyo....',
    '..ooowywwwwooo..',
    '.owwowwwwywowwo.',
    '.owywwywwwwwywo.',
    '.owwwwwwwywwwwo.',
    '.oooooooooooooo.',
    '.orrwwrrwwrrwwo.',
    '.orrwwrrwwrrwwo.',
    '..orwwrrwwrrwo..',
    '..orwwrrwwrrwo..',
    '..orwwrrwwrrwo..',
    '...owwrrwwrro...',
    '...oWWRRWWRRo...',
    '...oooooooooo...',
  ],
  // Ryba, która też czeka.
  harbour: [
    '................',
    '................',
    '......oooo......',
    '....oobbbboo..oo',
    '...obbbbbbbbooBo',
    '..obbbbbbbbbbBBo',
    '.obwwbbbBbbbbBBo',
    '.obwkbbbbBbbbBBo',
    '.obbbbbbbBbbbBBo',
    '.orrbbbbBbbbbBBo',
    '..obbbbbbbbbBBBo',
    '...oBBBBBBBBooBo',
    '....ooBBBBoo..oo',
    '......oooo......',
    '................',
    '................',
  ],
  // Kamień z oczami.
  mine: [
    '................',
    '................',
    '.....oooooo.....',
    '....oggggggo....',
    '...oggggggggo...',
    '..oggggggggggo..',
    '..ogwwggggwwgo..',
    '.oggwkggggwkgGo.',
    '.oggwkggggwkgGo.',
    '.oggggggggggGGo.',
    '.ogggkggggkgGGo.',
    '.oggggkkkkggGGo.',
    '.oGggggggggGGGo.',
    '..oGGGGGGGGGGo..',
    '...oooooooooo...',
    '................',
  ],
  // Topniejące lody.
  forge: [
    '......oooo......',
    '....oopppPoo....',
    '...oppwpppPPo...',
    '...opwppppPPo...',
    '..opppppppPPPo..',
    '..opppppppPPPo..',
    '..oPppoppPoPPo..',
    '..opponppnoppo..',
    '...oonynynnoo...',
    '....onnynyno.o..',
    '....oynynynoopo.',
    '.....onnyno..o..',
    '.....oynyno.....',
    '......onno...oo.',
    '......oyno..oppo',
    '.......oo....oo.',
  ],
  // Banan z bazaru.
  bazaar: [
    '...........ooo..',
    '...........onno.',
    '...........oyo..',
    '..........oyyo..',
    '..........oyyYo.',
    '.........oyyyYo.',
    '.........oyyyYo.',
    '........oyyyyYo.',
    '.......oyyyyYYo.',
    '......oyyyyyYo..',
    '.oo.ooyyyyyYYo..',
    'onyoyyyyyyYYo...',
    '.onyyyyyYYYo....',
    '..ooYYYYYoo.....',
    '....ooooo.......',
    '................',
  ],
  // Pizza, czyli dwa i dwa.
  school: [
    '................',
    '.oooooooooooooo.',
    'onnnnnnnnnnnnnno',
    'onYYYYYYYYYYYYno',
    '.ooyyyyyyyyyyoo.',
    '..oyrryyyyvyyo..',
    '..oyrRyyyyyyyo..',
    '...oyyyyrryyo...',
    '...oyvyyrRyyo...',
    '....oyyyyyyo....',
    '....oyrryyyo....',
    '.....orRyyo.....',
    '.....oyyvyo.....',
    '......oyyo......',
    '......oyyo......',
    '.......oo.......',
  ],
};

/** Rzeczy, które Czekuś pogubił w kopalni. */
const FINDS: Readonly<Record<FindId, readonly string[]>> = {
  sock: [
    '................',
    '.....ooooooo....',
    '.....owwwwWo....',
    '.....owwwwWo....',
    '.....orrrrRo....',
    '.....owwwwWo....',
    '.....orrrrRo....',
    '.....owwwwWo....',
    '.....orrrrRo....',
    '....oowwwwWo....',
    '..oowwwrrrRo....',
    '.orrwwwwwwWo....',
    '.orrrwwwwwWo....',
    '.oRRRWWWWWo.....',
    '..oooooooo......',
    '................',
  ],
  umbrella: [
    '.......oo.......',
    '.....oobboo.....',
    '...oobbbbwwoo...',
    '..obbbbbbwwwwo..',
    '.obwwbbbbwwwWBo.',
    '.owwwbbbbwwwWBo.',
    'obwwwbbbbwwwWBBo',
    'oooowoooooowoooo',
    '...o..onno..o...',
    '......onno......',
    '......onno......',
    '......onno......',
    '......onno.oo...',
    '......onno.ono..',
    '......onnoono...',
    '.......oooo.....',
  ],
  cup: [
    '....w....w......',
    '.....w....w.....',
    '....w....w......',
    '................',
    '..oooooooooo....',
    '.onnnnnnnnnno...',
    '.oyyyyyyyyyYooo.',
    '.oyyyyyyyyyYo.oo',
    '.oyyrryrryyYo.oo',
    '.oyyrrrrryyYo.oo',
    '.oyyyrrryyyYooo.',
    '.oyyyyryyyyYo...',
    '.oyyyyyyyyyYo...',
    '..oYYYYYYYYo....',
    '...oooooooo.....',
    '................',
  ],
  teddy: [
    '..ooo.....ooo...',
    '.onnno...onnno..',
    '.onpnooooonpno..',
    '..onnnnnnnnno...',
    '..onnnnnnnnno...',
    '..onknnnnnkno...',
    '..onnnwwwnnno...',
    '...onnwkwnno....',
    '....oonnnoo.....',
    '..oonrrrrrnoo...',
    '.onnnnrrrnnnno..',
    '.onnonnnnnonno..',
    '..oo.onnno.oo...',
    '...onnnonnno....',
    '...onpnonpno....',
    '....ooo.ooo.....',
  ],
  key: [
    '................',
    '....oooo........',
    '..ooyyyyoo......',
    '.oyyyyyyyYo.....',
    '.oyyooooyYo.....',
    'oyyo....oyYo....',
    'oyyo....oyYo....',
    '.oyyooooyYo.....',
    '.oyyyyyyyyyo....',
    '..ooYYYYyyyyo...',
    '....oooooyyyyo..',
    '.........oyyyyo.',
    '........oyyoyyyo',
    '.........ooyyoyo',
    '..........oyo.o.',
    '...........o....',
  ],
  pillow: [
    '................',
    '................',
    '.oo..........oo.',
    'obboooooooooobbo',
    'obbbbbbbbbbbbbBo',
    '.obwbbbbbbwbbBo.',
    '.obbbbwbbbbbbBo.',
    '.obbbbbbbbbbbBo.',
    '.obbwbbbbbwbbBo.',
    '.obbbbbwbbbbbBo.',
    '.obbbbbbbbbbbBo.',
    'obbBBBBBBBBBBBBo',
    'oBBooooooooooBBo',
    '.oo..........oo.',
    '................',
    '................',
  ],
  chair: [
    '..ooooo.........',
    '..onnno.........',
    '..onrno.........',
    '..onrno.........',
    '..onrno.........',
    '..onrno.........',
    '..onrno.........',
    '..onnnooooooo...',
    '..onrrrrrrrrro..',
    '..onRRRRRRRRRo..',
    '..onnnnnnnnnno..',
    '..onnoooooonno..',
    '..ono......ono..',
    '..ono......ono..',
    '..ono......ono..',
    '..ooo......ooo..',
  ],
};

function paintRows(rows: readonly string[]): PixelBuffer {
  const buffer = new PixelBuffer(SOUVENIR_ART_SIZE, SOUVENIR_ART_SIZE);
  rows.forEach((row, y) => {
    [...row].forEach((pixel, x) => {
      const color = PALETTE[pixel];
      if (color !== undefined) buffer.set(x, y, color);
    });
  });
  return buffer;
}

export function paintSouvenir(place: VisitorPlace): PixelBuffer {
  return paintRows(SOUVENIRS[place]);
}

export function paintFind(find: FindId): PixelBuffer {
  return paintRows(FINDS[find]);
}

/** Ciemny kształt zdobyczy, której gracz jeszcze nie ma. */
export function silhouette(art: PixelBuffer, color: number): PixelBuffer {
  const shape = new PixelBuffer(art.width, art.height);
  for (let y = 0; y < art.height; y += 1) {
    for (let x = 0; x < art.width; x += 1) if (art.alphaAt(x, y) > 0) shape.set(x, y, color);
  }
  return shape;
}
