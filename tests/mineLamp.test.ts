import { describe, expect, it } from 'vitest';
import { LAMP_WARN_MS, burnLamp, lampLook, lightLamp } from '../src/systems/mineLamp';

describe('lampa kopalni (W-94)', () => {
  it('świeci tylko przy pytaniu z limitem czasu', () => {
    expect(lightLamp(null)).toBeNull();
    expect(lightLamp(0)).toBeNull();
    expect(lightLamp(10)).toEqual({ totalMs: 10000, remainingMs: 10000 });
  });

  it('gaśnie z czasem, ale nigdy poniżej zera ani w tył', () => {
    const lamp = lightLamp(10)!;
    expect(burnLamp(lamp, 16).remainingMs).toBe(9984);
    expect(burnLamp(lamp, -50).remainingMs).toBe(10000);
    expect(burnLamp({ totalMs: 10000, remainingMs: 5 }, 16).remainingMs).toBe(0);
  });

  it('po powrocie z tła jedna klatka zabiera najwyżej 0,1 s', () => {
    expect(burnLamp(lightLamp(10)!, 60000).remainingMs).toBe(9900);
  });

  it('na 3 s przed końcem ostrzega i mruga co ćwierć sekundy', () => {
    const lamp = { totalMs: 10000, remainingMs: LAMP_WARN_MS };
    expect(lampLook({ ...lamp, remainingMs: LAMP_WARN_MS + 1 }, 250).warning).toBe(false);
    expect(lampLook({ ...lamp, remainingMs: LAMP_WARN_MS + 1 }, 250).hidden).toBe(false);
    expect(lampLook(lamp, 0)).toEqual({ ratio: 0.3, warning: true, hidden: false });
    expect(lampLook(lamp, 250).hidden).toBe(true);
    expect(lampLook(lamp, 500).hidden).toBe(false);
  });
});
