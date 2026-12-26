import type { DeckCard, FactionId } from '../systems/types';
import { paintCoin, paintHammer, paintShield } from './cardIcons';
import type { CardIconPainter } from './cardIcons';

/** Wygląd drużyny: kolor ramki, ciemniejszy badge i ikona. */
export interface FactionStyle {
  /** Kolor ramki, poświaty i akcentów. */
  accent: number;
  /** Ciemniejszy kolor tarczy z ikoną drużyny. */
  badge: number;
  icon: CardIconPainter;
}

/**
 * Wspólne kolory drużyn dla kart, miniatur i napisów.
 * Kowale: czerwień i pomarańcz, Kupcy: złoto, Strażnicy: stalowy błękit.
 */
export const FACTION_STYLES: Record<FactionId, FactionStyle> = {
  kowale: { accent: 0xe4572e, badge: 0x7f2b18, icon: paintHammer },
  kupcy: { accent: 0xf2c14e, badge: 0x7a5a12, icon: paintCoin },
  straznicy: { accent: 0x5aa9e6, badge: 0x24557f, icon: paintShield },
};

/** Ramka karty według jakości z kuźni: 0 niewykuta, 1 brąz, 2 srebro, 3 złoto (W-128). */
export const QUALITY_COLORS = [0x4a4270, 0xc97b3f, 0xc6d2e6, 0xffc53d] as const;

/** Kolor ramki karty: jakość z kuźni, a bez niej kolor drużyny. */
export function cardFrameColor(card: Pick<DeckCard, 'faction' | 'quality'>): number {
  return card.quality === undefined ? factionAccent(card.faction) : QUALITY_COLORS[card.quality];
}

/** Kolor drużyny jako liczba (do Graphics). */
export function factionAccent(faction: FactionId): number {
  return FACTION_STYLES[faction].accent;
}

/** Kolor drużyny jako napis dla Phaser.Text, np. "#e4572e". */
export function factionColor(faction: FactionId): string {
  return `#${factionAccent(faction).toString(16).padStart(6, '0')}`;
}
