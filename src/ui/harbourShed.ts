import type Phaser from 'phaser';
import { HARBOUR_UPGRADE_IDS, type HarbourUpgradeId } from '../systems/harbourData';
import { harbourUpgradeOffer, harbourUpgradeValue, type HarbourSave } from '../systems/harbourSave';
import { HARBOUR_DATA } from '../systems/gameData';
import { getUiLang } from '../systems/settings';
import { text } from '../systems/texts';
import { gearTexture } from './harbourTextures';
import { UpgradePanel } from './upgradePanel';

export interface HarbourShedCallbacks {
  getHarbour: () => HarbourSave;
  getCoins: () => number;
  getMasteredWords: () => number;
  onBuy: (id: HarbourUpgradeId) => boolean;
  onClose: () => void;
}

function valueLabel(id: HarbourUpgradeId, level: number): string {
  const n = harbourUpgradeValue(HARBOUR_DATA, id, level);
  if (id === 'rod') return text('harbour.shed.valueZone', { n });
  if (id === 'reel') return text('mine.workshop.valueSeconds', { n: n.toLocaleString(getUiLang()) });
  return String(n);
}

/** Szopa rybacka (W-140): wędka, kołowrotek i pudełko na przynęty za monety. */
export class HarbourShed extends UpgradePanel {
  constructor(scene: Phaser.Scene, callbacks: HarbourShedCallbacks) {
    super(scene, {
      titleKey: 'harbour.shed',
      currencyKey: 'harbour.shed.coinsLabel',
      artScale: 3,
      getOre: callbacks.getCoins,
      getItems: () => {
        const harbour = callbacks.getHarbour();
        return HARBOUR_UPGRADE_IDS.map((id) => ({
          name: text(`harbour.shed.${id}`),
          desc: text(`harbour.shed.${id}.desc`),
          offer: harbourUpgradeOffer(
            harbour,
            HARBOUR_DATA,
            id,
            callbacks.getCoins(),
            callbacks.getMasteredWords(),
          ),
          value: (level: number) => valueLabel(id, level),
          texture: gearTexture(scene, id, harbour.upgrades[id]),
        }));
      },
      onBuy: (index) => callbacks.onBuy(HARBOUR_UPGRADE_IDS[index]!),
      onClose: callbacks.onClose,
    });
  }
}
