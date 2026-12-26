import type { ForgeFrame } from '../systems/forgeLayout';
import { text } from '../systems/texts';
import type { Sketch } from './sketch';
import { speechBubble, speechRow } from './visitorBubble';

const CARD = { width: 220, height: 290 };

/** Zamiast wykutej karty wychodzi karta z Czekusiem (W-182); przycisk oddaje prawdziwą. */
export function drawForgeJoke(
  sketch: Sketch,
  { centerX, middleTop: top }: ForgeFrame,
  { texture, speech }: { readonly texture: string; readonly speech: string },
  onNext: () => void,
): void {
  sketch.panel(centerX - 330, top + 46, 660, 448);
  const center = { align: 'center' as const };
  sketch.text(centerX - 320, top + 62, 640, 34, text('visitor.card'), {
    ...center,
    size: 24,
    color: '#ffd166',
    title: true,
  });

  const x = centerX - 280;
  const y = top + 106;
  sketch.box(x, y, CARD.width, CARD.height, {
    fill: 0x1c1830,
    stroke: 0xffd166,
    strokeWidth: 4,
    radius: 10,
  });
  sketch.box(x + 4, y + 4, CARD.width - 8, 34, { fill: 0xb2a49e });
  sketch.text(x + 8, y + 4, CARD.width - 16, 34, text('visitor.name'), {
    ...center,
    size: 28,
    color: '#14121f',
  });
  sketch.image(texture, x + CARD.width / 2, y + 220, 6).setOrigin(0.5, 1);
  sketch.text(x + 8, y + 220, CARD.width - 16, 30, text('visitor.cardAttack'), {
    ...center,
    size: 26,
    color: '#ff9aa8',
  });
  sketch.text(x + 8, y + 250, CARD.width - 16, 30, text('visitor.cardWaiting'), {
    ...center,
    size: 26,
    color: '#8ef0b0',
  });

  const bubble = speechBubble(sketch.scene, [speechRow(sketch.scene, speech)]);
  sketch.add(bubble.setPosition(centerX + 130, y + 130));
  sketch.gold(centerX - 170, top + 412, 340, 68, text('visitor.cardNext'), onNext);
}
