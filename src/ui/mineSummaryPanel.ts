import type Phaser from 'phaser';
import type { AchievementAward } from '../systems/achievements';
import type { SafeAreaInsets } from '../systems/layout';
import { layoutMineSummary, truncateWordList } from '../systems/mineLayout';
import { text } from '../systems/texts';
import type { WordStageCounts } from '../systems/wordStages';
import { AchievementBanner, BANNER_HEIGHT } from './achievementBanner';
import { ModalPanel } from './modalPanel';
import { panelButton, panelText, placeButton, placeText } from './panelParts';
import type { PixelButton } from './pixelButton';
import { RealmBar } from './realmBar';
import { readSafeAreaInsets } from './safeArea';
import { TEXT_COLORS, bodySize, bodyStyle, fitListSize, titleStyle } from './textStyles';

const PANEL_TEXT_DEPTH = 1502;

export interface MineSummaryCallbacks {
  readonly onAgain: () => void;
  readonly onWorkshop: () => void;
  readonly onBack: () => void;
}

export interface MineSummaryContent {
  readonly lines: readonly string[];
  /** Stopnie słówek rozdziału do paska krainy. */
  readonly stages: WordStageCounts;
  /** Pary słów, które awansowały, i do powtórki. */
  readonly advanced: readonly string[];
  readonly review: readonly string[];
}

/** Podsumowanie wyprawy do kopalni (W-95, W-96). */
export class MineSummaryPanel {
  private readonly modal: ModalPanel;
  private readonly title: Phaser.GameObjects.Text;
  private readonly body: Phaser.GameObjects.Text;
  private readonly realm: RealmBar;
  private readonly advancedHeading: Phaser.GameObjects.Text;
  private readonly advancedList: Phaser.GameObjects.Text;
  private readonly reviewHeading: Phaser.GameObjects.Text;
  private readonly reviewList: Phaser.GameObjects.Text;
  private readonly again: PixelButton;
  private readonly workshop: PixelButton;
  private readonly back: PixelButton;
  private readonly banner: AchievementBanner;
  private opened = false;

  constructor(
    private readonly scene: Phaser.Scene,
    callbacks: MineSummaryCallbacks,
  ) {
    const center = { align: 'center' };
    this.modal = new ModalPanel(scene);
    this.title = panelText(
      scene,
      titleStyle(24, TEXT_COLORS.title, center),
      text('mine.summary.title'),
      3,
    );
    this.body = panelText(scene, bodyStyle(20, TEXT_COLORS.body, { ...center, lineSpacing: 1 }));
    this.realm = new RealmBar(scene, PANEL_TEXT_DEPTH);
    this.realm.setVisible(false);
    const heading = bodyStyle(24, TEXT_COLORS.title, center);
    this.advancedHeading = panelText(scene, heading, text('mine.summary.advanced'));
    this.reviewHeading = panelText(scene, heading, text('mine.summary.review'));
    const list = bodyStyle(22, TEXT_COLORS.body, { ...center, lineSpacing: 0 });
    this.advancedList = panelText(scene, list);
    this.reviewList = panelText(scene, list);
    this.again = panelButton(scene, text('mine.summary.again'), callbacks.onAgain);
    this.back = panelButton(scene, text('mine.summary.back'), callbacks.onBack);
    this.banner = new AchievementBanner(scene);
    this.workshop = panelButton(scene, text('mine.workshop.title'), callbacks.onWorkshop);
  }

  isOpen(): boolean {
    return this.opened;
  }

  open(content: MineSummaryContent): void {
    const { width, height } = this.scene.scale;
    const { maxListLines } = layoutMineSummary(width, height, readSafeAreaInsets());
    this.opened = true;
    this.body.setText(content.lines.join('\n'));
    this.realm.update(content.stages);
    this.advancedList.setText(listText(content.advanced, maxListLines));
    this.reviewList.setText(listText(content.review, maxListLines));
    this.modal.show();
    this.showContent(true);
  }

  close(): void {
    this.banner.hide();
    this.opened = false;
    this.modal.hide();
    this.showContent(false);
  }

  showAward(award: AchievementAward): void {
    this.banner.show(award);
  }

  /** Zielony przycisk „Warsztat”, gdy coś można kupić (W-111). */
  setCanBuy(canBuy: boolean): void {
    this.workshop.setTone(canBuy ? 'correct' : 'normal');
  }

  layout(width: number, height: number, insets: SafeAreaInsets): void {
    if (!this.opened) return;
    const l = layoutMineSummary(width, height, insets);
    this.modal.setBackdropSize(width, height);
    this.modal.drawPanel(l.panel.x, l.panel.y, l.panel.width, l.panel.height);
    placeText(this.title, l.title, 24);
    placeText(this.body, l.stats, bodySize(20));
    this.realm.setRect(l.realm.x, l.realm.y, l.realm.width, l.realm.height);
    placeText(this.advancedHeading, l.advancedHeading, bodySize(24));
    placeText(this.reviewHeading, l.reviewHeading, bodySize(24));
    for (const [list, place] of [
      [this.advancedList, l.advancedList],
      [this.reviewList, l.reviewList],
    ] as const) {
      const wrapWidth = place.width - 4;
      placeText(list, place, fitListSize(list.text, wrapWidth, l.listFont), wrapWidth);
    }
    this.banner.setPosition(width / 2, l.again.y - BANNER_HEIGHT - 10);
    placeButton(this.again, l.again);
    placeButton(this.workshop, l.workshop);
    placeButton(this.back, l.back);
  }

  private showContent(visible: boolean): void {
    for (const item of [
      this.title,
      this.body,
      this.realm,
      this.advancedHeading,
      this.advancedList,
      this.reviewHeading,
      this.reviewList,
      this.again,
      this.workshop,
      this.back,
    ]) {
      item.setVisible(visible);
    }
  }
}

function listText(pairs: readonly string[], maxLines: number): string {
  if (pairs.length === 0) return text('mine.summary.none');
  return truncateWordList([...pairs], maxLines, (hidden) =>
    text('mine.summary.more', { n: hidden }),
  ).lines.join('\n');
}
