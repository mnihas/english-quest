/**
 * Taniec Czekusia (W-175): po udanym końcu gry czasem wpada i tańczy przez 4 sekundy.
 * Kroki i losowanie, czysty TypeScript bez Phasera; pokazuje je `ui/visitorDance.ts`.
 */

import type { Rng } from './rng';

export const DANCE_IDS = ['wave', 'jump', 'spin'] as const;
export type DanceId = (typeof DANCE_IDS)[number];

/** Ręce i nogi w jednym kroku: w górze lewa ręka, prawa, obie albo żadna. */
export const DANCE_POSES = ['left', 'right', 'up', 'down'] as const;
export type DancePose = (typeof DANCE_POSES)[number];

export interface DanceStep {
  readonly pose: DancePose;
  /** O ile pikseli rysunku jest nad podłogą. */
  readonly lift: number;
  /** Przesunięcie w bok w pikselach rysunku. */
  readonly shift: number;
  readonly angle: number;
  readonly flip: boolean;
}

/** Jeden krok trwa pół uderzenia muzyki `dance.wav`. */
export const DANCE_STEP_MS = 250;
export const DANCE_STEPS = 16;
export const DANCE_MS = DANCE_STEP_MS * DANCE_STEPS;

const step = (pose: DancePose, change: Partial<DanceStep> = {}): DanceStep => ({
  pose,
  lift: 0,
  shift: 0,
  angle: 0,
  flip: false,
  ...change,
});

/** Kroki powtarzają się do końca muzyki. */
const DANCES: Readonly<Record<DanceId, readonly DanceStep[]>> = {
  wave: [
    step('left', { shift: -3, angle: -8 }),
    step('left', { shift: -5, angle: -8, lift: 2 }),
    step('right', { shift: 3, angle: 8 }),
    step('right', { shift: 5, angle: 8, lift: 2 }),
  ],
  jump: [step('down'), step('up', { lift: 8 }), step('down'), step('up', { lift: 4 })],
  spin: [
    step('left', { shift: -8 }),
    step('up', { shift: -3, flip: true, lift: 3 }),
    step('right', { shift: 3 }),
    step('up', { shift: 8, flip: true, lift: 3 }),
    step('right', { shift: 8 }),
    step('up', { shift: 3, flip: true, lift: 3 }),
    step('left', { shift: -3 }),
    step('up', { shift: -8, flip: true, lift: 3 }),
  ],
};

export function danceStep(id: DanceId, index: number): DanceStep {
  const steps = DANCES[id];
  return steps[index % steps.length]!;
}

export function isDanceTime(rng: Rng, oneIn: number): boolean {
  return rng.chance(1 / oneIn);
}

/** Najpierw tańce, których gracz jeszcze nie widział, żeby szybko zebrać wszystkie. */
export function pickDance(seen: readonly DanceId[], rng: Rng): DanceId {
  const fresh = DANCE_IDS.filter((id) => !seen.includes(id));
  return rng.pick(fresh.length > 0 ? fresh : DANCE_IDS);
}
