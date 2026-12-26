import { effectLabel, factionName } from '../systems/cardText';
import {
  FACTION_ORDER,
  arenaDeck,
  cardQuality,
  cardWithQuality,
  forgeOffer,
  isCardRevealed,
  qualityGain,
  raiseQuality,
  type ForgeOffer,
  type ForgeSave,
} from '../systems/forgeAlbum';
import type { ForgeFrame } from '../systems/forgeLayout';
import { CARDS, FORGE_DATA, STARTING_DECK } from '../systems/gameData';
import { text } from '../systems/texts';
import type { DeckCard } from '../systems/types';
import { factionColor } from './factions';
import { drawForgeCard } from './forgeCard';
import { paintArrowIcon } from './icons';
import type { Sketch } from './sketch';

const MUTED = '#c9c1f0';
const GOLD = '#ffd166';
const GOOD = '#8ef0b0';

export interface ForgeAlbumState {
  readonly forge: ForgeSave;
  readonly ore: number;
  readonly selectedId: string;
}

export interface ForgeAlbumHandlers {
  onExit: () => void;
  onHelp: () => void;
  onWorkshop: () => void;
  onSelect: (cardId: string) => void;
  onForge: () => void;
}

export function forgeCardById(id: string): DeckCard {
  return CARDS.find((card) => card.id === id) ?? CARDS[0]!;
}

/** Pierwszy ekran kuźni: 13 kart i wybrana karta (W-128, W-160). */
export function drawForgeAlbum(
  sketch: Sketch,
  frame: ForgeFrame,
  state: ForgeAlbumState,
  handlers: ForgeAlbumHandlers,
): void {
  const top = frame.middleTop;
  const left = frame.centerX - 460;

  sketch.button(frame.left + 12, frame.top + 10, 56, 56, '', handlers.onExit, {
    icon: paintArrowIcon(-1),
  });
  sketch.text(frame.left + 84, frame.top + 10, 300, 56, text('forge.title'), {
    size: 24,
    color: GOLD,
    title: true,
  });
  sketch.button(frame.right - 182, frame.top + 10, 170, 56, text('forge.upgrades'), handlers.onWorkshop);
  sketch.button(frame.right - 246, frame.top + 10, 56, 56, '?', handlers.onHelp, { size: 30 });
  sketch.line(frame.right - 420, frame.top + 23, 30, [
    [`${text('forge.ore')} `, '#e8e3ff'],
    [String(state.ore), GOLD],
  ]);

  const deck = arenaDeck(state.forge, FORGE_DATA, STARTING_DECK);
  let y = top + 80;
  for (const faction of FACTION_ORDER) {
    sketch.text(left, y + 34, 112, 30, factionName(faction), { size: 26, color: factionColor(faction) });
    sketch.text(left, y + 62, 112, 26, text(`forge.forms.${FORGE_DATA.forms[faction]}`), {
      size: 20,
      color: MUTED,
    });
    FORGE_DATA.albumOrder[faction].forEach((id, index) => {
      const x = left + 116 + index * 110;
      drawForgeCard(sketch, x, y, 102, 132, forgeCardById(id), {
        quality: cardQuality(state.forge, id),
        hidden: !isCardRevealed(state.forge, FORGE_DATA, id),
        selected: id === state.selectedId,
        inDeck: deck.includes(id),
      });
      sketch.tap(x, y, 102, 132, () => handlers.onSelect(id));
    });
    y += 142;
  }

  drawSelectedCard(sketch, left + 676, top + 80, state, handlers);
}

function drawSelectedCard(
  sketch: Sketch,
  x: number,
  y: number,
  state: ForgeAlbumState,
  handlers: ForgeAlbumHandlers,
): void {
  sketch.panel(x, y, 244, 416);
  const offer = forgeOffer(
    state.forge,
    FORGE_DATA,
    state.selectedId,
    state.ore,
  );
  const base = forgeCardById(state.selectedId);
  if (offer.blockedBy === 'hidden') {
    sketch.text(x + 14, y + 120, 216, 60, '?', { size: 56, align: 'center' });
    sketch.text(x + 14, y + 190, 216, 90, text('forge.hidden'), {
      size: 24,
      color: MUTED,
      align: 'center',
      wrap: true,
    });
    return;
  }

  drawForgeCard(sketch, x + 14, y + 14, 88, 112, base, {
    quality: offer.current,
    nameSize: 20,
  });
  const card = cardWithQuality(base, offer.current);
  const lines: string[] = [];
  const damage = card.damage + (card.effect?.type === 'damage' ? card.effect.value : 0);
  if (damage > 0) lines.push(effectLabel('damage', damage));
  if (card.effect !== null && card.effect.type !== 'damage') lines.push(effectLabel(card.effect.type, card.effect.value));
  lines.forEach((label, index) => {
    sketch.text(x + 114, y + 18 + index * 28, 122, 28, label, { size: 26, color: '#ffffff' });
  });
  if (card.ally !== null) {
    const effect = effectLabel(card.ally.type, card.ally.value);
    const label = sketch.text(x + 114, y + 76, 122, 50, text('forge.ally', { effect }), {
      size: 22,
      color: factionColor(card.faction),
      wrap: true,
    });
    label.setLineSpacing(-4);
  }

  if (offer.next === null) {
    sketch.text(x + 14, y + 200, 216, 60, text('forge.top'), {
      size: 26,
      color: GOLD,
      align: 'center',
      wrap: true,
    });
    return;
  }
  const gain = qualityGain(base, offer.current);
  // Czy po udanym kuciu karta będzie w talii na start areny (W-161).
  const joins = arenaDeck(raiseQuality(state.forge, base.id), FORGE_DATA, STARTING_DECK).includes(base.id);
  const change =
    gain === null
      ? ''
      : `${text(`forge.stat.${gain.type}`)} ${String(gain.from)} > ${String(gain.to)}`;
  sketch.line(x + 16, y + 154, gain?.ally === true ? 20 : 24, [
    [`${text(`forge.quality.${offer.next.id}`)}: `, '#ffffff'],
    [gain?.ally === true ? text('forge.ally', { effect: change }) : change, GOOD],
  ]);
  if (gain === null) {
    sketch.text(x + 16, y + 180, 214, 24, text(joins ? 'forge.joinsDeck' : 'forge.unlocks'), { size: 22, color: GOOD });
  }
  sketch
    .text(x + 16, y + 216, 214, 72, text(deckHint(state)), { size: 22, color: MUTED, wrap: true })
    .setLineSpacing(-4);
  sketch.text(
    x + 16,
    y + 308,
    214,
    24,
    text('forge.hotNeeded', { n: offer.next.hotNeeded, all: FORGE_DATA.sentencesPerForging + 1 }),
    { size: 22, color: '#ff9a3d' },
  );

  if (offer.blockedBy === null) {
    sketch.gold(x + 16, y + 346, 212, 52, text('forge.forge', { cost: offer.next.cost }), handlers.onForge);
    return;
  }
  sketch.box(x + 16, y + 346, 212, 52, { fill: 0x2a2545, stroke: 0x4a4270, strokeWidth: 2, radius: 10 });
  sketch
    .text(x + 22, y + 346, 200, 52, blockedLabel(offer), {
      size: 20,
      color: MUTED,
      align: 'center',
      wrap: true,
    })
    .setLineSpacing(-4);
}

/** Napis o arenie: karta w talii, wykuta poza talią albo jeszcze niewykuta (W-161). */
function deckHint(state: ForgeAlbumState): string {
  if (arenaDeck(state.forge, FORGE_DATA, STARTING_DECK).includes(state.selectedId)) {
    return 'forge.deckHint.in';
  }
  return cardQuality(state.forge, state.selectedId) > 0 ? 'forge.deckHint.out' : 'forge.deckHint.new';
}

function blockedLabel(offer: ForgeOffer): string {
  return text('mine.workshop.needOre', { cost: offer.next?.cost ?? 0, n: offer.oreMissing });
}
