import type { HarbourTrip } from '../systems/harbour';
import { HARBOUR_ZONES, type HarbourMeal } from '../systems/harbourData';
import {
  albumFish,
  basketFish,
  basketValue,
  canCook,
  fishAlbumProgress,
  type HarbourSave,
} from '../systems/harbourSave';
import { HARBOUR_DATA } from '../systems/gameData';
import type { GameFrame } from '../systems/gameFrame';
import type { LegendFish, LegendProgress } from '../systems/legends';
import { text } from '../systems/texts';
import { drawLegendBanner, type LegendBannerHandlers } from './harbourLegendViews';
import { ZONE_COLORS, drawFishImage } from './harbourTripViews';
import { paintArrowIcon } from './icons';
import type { Sketch } from './sketch';

const GOLD = '#ffd166';
const NOTE = '#c9c1f0';
const WATER = 0x205c88;
const UNKNOWN_FISH = 0x4d6f96;
/** Tyle gatunków mieści się w koszu z nazwami; więcej pokazujemy mniejszych. */
const NAMED_FISH = 8;

export interface PierState {
  readonly harbour: HarbourSave;
  readonly coins: number;
  /** Właśnie skończona wyprawa; null = gracz dopiero przyszedł. */
  readonly trip: HarbourTrip | null;
  /** Wielka ryba wybranego zestawu (W-194). */
  readonly legend: { readonly fish: LegendFish; readonly progress: LegendProgress };
}

export interface PierHandlers extends LegendBannerHandlers {
  onExit: () => void;
  onHelp: () => void;
  onSell: () => void;
  onCook: (meal: HarbourMeal) => void;
  onStart: () => void;
  onAlbum: () => void;
  onShed: () => void;
}

/** Pomost: wielka ryba, kosz z rybami, kuchnia, album, szopa i nowa wyprawa. */
export function drawPier(
  sketch: Sketch,
  frame: GameFrame,
  { harbour, coins, trip, legend }: PierState,
  handlers: PierHandlers,
): (timeMs: number) => void {
  const { x, y, left, right, top } = frame;
  sketch.box(0, 0, frame.width, top + 68, { fill: 0x14121f, alpha: 0.86 });
  sketch.button(left + 12, top + 6, 56, 56, '', handlers.onExit, { icon: paintArrowIcon(-1) });
  sketch.text(left + 84, top + 6, 400, 56, text('harbour.title'), { size: 24, color: GOLD, title: true });
  sketch.text(right - 290, top + 6, 200, 56, text('harbour.coins', { n: coins }), {
    size: 30,
    color: GOLD,
    align: 'right',
  });
  sketch.button(right - 68, top + 6, 56, 56, '?', handlers.onHelp, { size: 30 });

  sketch.box(x + 80, y + 78, 800, 440, { fill: 0x1c1830, alpha: 0.95, stroke: 0xffd166, radius: 14 });
  const line =
    trip === null
      ? text('harbour.intro')
      : text('harbour.summary', {
          n: trip.results.filter(Boolean).length,
          heard: trip.heard,
          all: trip.casts,
        });
  sketch.text(x + 100, y + 84, 760, 32, line, { size: 26, align: 'center' });
  const animate = drawLegendBanner(sketch, x + 100, y + 120, legend, handlers);
  drawBasket(sketch, x + 100, y + 182, harbour);

  const value = basketValue(harbour, HARBOUR_DATA);
  const actions: ReadonlyArray<{
    label: string;
    note: string;
    enabled: boolean;
    onClick: () => void;
  }> = [
    {
      label: text('harbour.sell', { n: value }),
      note: text('harbour.sellNote'),
      enabled: value > 0,
      onClick: handlers.onSell,
    },
    ...(['soup', 'sandwich'] as const).map((meal) => ({
      label: harbour.meals[meal]
        ? text(`harbour.${meal}Ready`)
        : text(`harbour.${meal}`, { n: HARBOUR_DATA.meals[meal] }),
      note: text(`harbour.${meal}Note`),
      enabled: canCook(harbour, HARBOUR_DATA, meal),
      onClick: () => handlers.onCook(meal),
    })),
  ];
  actions.forEach(({ label, note, enabled, onClick }, index) => {
    const at = x + 100 + index * 258;
    const button = sketch.button(at, y + 334, 244, 50, label, onClick, { size: 26 });
    button.setEnabled(enabled);
    if (!enabled) button.root.setAlpha(0.55);
    sketch
      .text(at, y + 386, 244, 46, note, { size: 20, color: NOTE, align: 'center', wrap: true })
      .setLineSpacing(-4);
  });

  sketch.gold(x + 100, y + 442, 244, 60, text('harbour.start'), handlers.onStart);
  sketch.button(x + 358, y + 442, 244, 60, text('harbour.album'), handlers.onAlbum, { size: 28 });
  sketch.button(x + 616, y + 442, 244, 60, text('harbour.shed'), handlers.onShed, { size: 28 });
  return animate;
}

function drawBasket(sketch: Sketch, x: number, y: number, harbour: HarbourSave): void {
  const fish = basketFish(harbour, HARBOUR_DATA).reverse();
  if (fish.length === 0) {
    sketch.box(x, y, 760, 142, { fill: 0x143c5c, radius: 10 });
    sketch.text(x + 20, y, 720, 142, text('harbour.basketEmpty'), { size: 28, align: 'center' });
    return;
  }
  const named = fish.length <= NAMED_FISH;
  const columns = named ? 4 : 6;
  const width = (760 - (columns - 1) * 8) / columns;
  const height = named ? 67 : 42;
  fish.forEach(({ fish: species, count }, index) => {
    const left = x + (index % columns) * (width + 8);
    const top = y + Math.floor(index / columns) * (height + 8);
    sketch.box(left, top, width, height, { fill: WATER, radius: 8 });
    if (named) {
      drawFishImage(sketch, species.id, left + width / 2, top + 21, 1.8);
      sketch.text(left + 4, top + 40, width - 8, 26, `${species.pl} ×${String(count)}`, {
        size: 24,
        color: '#ffffff',
        align: 'center',
      });
    } else {
      drawFishImage(sketch, species.id, left + 42, top + 21, 1.8);
      sketch.text(left + 78, top, 40, 40, `×${String(count)}`, { size: 26, color: '#ffffff' });
    }
  });
}

export interface AlbumHandlers {
  onBack: () => void;
  onSelect: (fishId: string) => void;
}

/** Album: 18 gatunków w trzech strefach i opis wybranej ryby. */
export function drawFishAlbum(
  sketch: Sketch,
  frame: GameFrame,
  { harbour, selectedId }: { readonly harbour: HarbourSave; readonly selectedId: string },
  handlers: AlbumHandlers,
): void {
  const { x, y, left, right, top } = frame;
  sketch.box(0, 0, frame.width, frame.height, { fill: 0x14121f });
  sketch.button(left + 12, top + 6, 56, 56, '', handlers.onBack, { icon: paintArrowIcon(-1) });
  sketch.text(left + 84, top + 6, 400, 56, text('harbour.album'), { size: 24, color: GOLD, title: true });
  sketch.text(
    right - 312,
    top + 6,
    300,
    56,
    text('harbour.albumCount', fishAlbumProgress(harbour, HARBOUR_DATA)),
    { size: 28, align: 'right' },
  );

  HARBOUR_ZONES.forEach((zone, row) => {
    sketch.text(x + 14, y + 74 + row * 124, 100, 116, text(`harbour.zone.${zone}`), {
      size: 26,
      color: ZONE_COLORS[zone],
    });
  });
  const fish = albumFish(HARBOUR_DATA);
  fish.forEach(({ id, pl, zone }, index) => {
    const row = HARBOUR_ZONES.indexOf(zone);
    const column = index - fish.findIndex((item) => item.zone === zone);
    const at = x + 118 + column * 139;
    const cellTop = y + 74 + row * 124;
    const best = harbour.album[id];
    const known = best !== undefined;
    sketch.box(at, cellTop, 131, 116, {
      fill: known ? WATER : 0x1d2b48,
      stroke: id === selectedId ? 0xffffff : known ? 0xffd166 : 0x4a4270,
      radius: 10,
    });
    drawFishImage(sketch, id, at + 65, cellTop + 40, 3, known ? null : UNKNOWN_FISH);
    sketch.text(at + 4, cellTop + 70, 123, 24, known ? pl : '?', {
      size: 24,
      color: known ? '#ffffff' : NOTE,
      align: 'center',
    });
    if (known) {
      sketch.text(at + 4, cellTop + 92, 123, 20, text('harbour.size', { n: best }), {
        size: 20,
        color: GOLD,
        align: 'center',
      });
    }
    sketch.tap(at, cellTop, 131, 116, () => handlers.onSelect(id));
  });

  const selected = fish.find((item) => item.id === selectedId) ?? fish[0]!;
  const best = harbour.album[selected.id];
  sketch.box(x + 14, y + 450, 932, 62, { fill: 0x1b1730, stroke: 0xffd166, radius: 10 });
  drawFishImage(sketch, selected.id, x + 66, y + 481, 2, best === undefined ? UNKNOWN_FISH : null);
  sketch.text(
    x + 116,
    y + 452,
    400,
    56,
    best === undefined ? text('harbour.unknown') : `${selected.pl} = ${selected.en}`,
    { size: 30, color: GOLD },
  );
  sketch.text(
    x + 520,
    y + 452,
    412,
    56,
    best === undefined
      ? text(`harbour.bites.${selected.time}`)
      : text('harbour.best', { cm: best, n: selected.coins }),
    { size: 26, color: '#8ef0b0', align: 'right' },
  );
}
