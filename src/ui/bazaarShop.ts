import type Phaser from 'phaser';
import { BAZAAR_UPGRADE_IDS, type BazaarUpgradeId } from '../systems/bazaarData';
import { bazaarUpgradeOffer, bazaarUpgradeValue, type BazaarSave } from '../systems/bazaarSave';
import { BAZAAR_DATA } from '../systems/gameData';
import { text } from '../systems/texts';
import { BAZAAR_GEAR_SCALE, bazaarGearTexture } from './bazaarTextures';
import { UpgradePanel } from './upgradePanel';

export interface BazaarShopCallbacks {
  getBazaar: () => BazaarSave;
  getCoins: () => number;
  getMasteredWords: () => number;
  onBuy: (id: BazaarUpgradeId) => boolean;
  onExchange: () => void;
  onClose: () => void;
}

function valueLabel(id: BazaarUpgradeId, level: number): string {
  const n = bazaarUpgradeValue(BAZAAR_DATA, id, level);
  return id === 'tea' ? String(n) : text('bazaar.shop.percent', { n });
}

/** Rozbudowa bazaru (W-148): daszek, herbata i szyld za monety oraz wymiana na rudę. */
export class BazaarShop extends UpgradePanel {
  constructor(scene: Phaser.Scene, callbacks: BazaarShopCallbacks) {
    super(scene, {
      titleKey: 'bazaar.shop',
      currencyKey: 'harbour.shed.coinsLabel',
      artScale: BAZAAR_GEAR_SCALE,
      getOre: callbacks.getCoins,
      getItems: () => {
        const bazaar = callbacks.getBazaar();
        return BAZAAR_UPGRADE_IDS.map((id) => ({
          name: text(`bazaar.shop.${id}`),
          desc: text(`bazaar.shop.${id}.desc`),
          offer: bazaarUpgradeOffer(
            bazaar,
            BAZAAR_DATA,
            id,
            callbacks.getCoins(),
            callbacks.getMasteredWords(),
          ),
          value: (level: number) => valueLabel(id, level),
          texture: bazaarGearTexture(scene, id, bazaar.upgrades[id]),
        }));
      },
      onBuy: (index) => callbacks.onBuy(BAZAAR_UPGRADE_IDS[index]!),
      onClose: callbacks.onClose,
      extra: {
        label: () => text('bazaar.exchange', { ...BAZAAR_DATA.exchange }),
        enabled: () => callbacks.getCoins() >= BAZAAR_DATA.exchange.coins,
        onClick: callbacks.onExchange,
      },
    });
  }
}
