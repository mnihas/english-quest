/**
 * Licznik gry (W-192): co gracz wybiera i ile czasu gdzie spędza.
 *
 * Wszystko zostaje na urządzeniu, pod osobnym kluczem: gra niczego nie wysyła,
 * a „Zacznij od nowa” licznika nie kasuje. Czysty TypeScript bez Phasera;
 * czas i magazyn można podać z zewnątrz (testy).
 */

import { GAMES } from './gameData';
import { isDateKey, localDateKey } from './wordStages';

export const PLAY_LOG_KEY = 'english-quest/play-log';
export const PLAY_LOG_VERSION = 1;
/** Ile ostatnich dni zostaje w zapisie. */
export const PLAY_LOG_DAYS = 60;
/** Tyle po ostatnim dotknięciu czas jeszcze się liczy. */
export const IDLE_MS = 60_000;
/** Po takiej przerwie następny wybór na mapie znów jest „pierwszy”. */
export const SESSION_GAP_MS = 30 * 60_000;
/** Kolejna rozgrywka w tej samej grze do tylu po końcu poprzedniej to „jeszcze raz”. */
export const AGAIN_MS = 5 * 60_000;
/** Dłuższy odstęp między tyknięciami to uśpiony telefon, a nie gra. */
const MAX_TICK_MS = 5_000;
/** Co ile czasu gry zapisujemy same minuty; zdarzenia zapisują się od razu. */
const SAVE_EVERY_MS = 15_000;

const COUNTERS = ['ms', 'first', 'starts', 'ends', 'again', 'locked', 'open'] as const;

/**
 * Liczniki jednego miejsca na mapie w jednym dniu: czas aktywnej gry, pierwszy
 * wybór po włączeniu, zaczęte i skończone rozgrywki, „jeszcze raz”, dotknięcia
 * kłódki i czy miejsce było tego dnia otwarte (0 albo 1).
 */
export type PlayCounts = Record<(typeof COUNTERS)[number], number>;
type PlayDay = Record<string, PlayCounts>;
export type PlayDays = Record<string, PlayDay>;

interface PlayStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export function emptyCounts(): PlayCounts {
  return { ms: 0, first: 0, starts: 0, ends: 0, again: 0, locked: 0, open: 0 };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function trimDays(days: PlayDays): PlayDays {
  const kept = Object.keys(days).sort().slice(-PLAY_LOG_DAYS);
  return Object.fromEntries(kept.map((date) => [date, days[date]!]));
}

/** Czyta zapis; uszkodzone wpisy są pomijane, a nieznany format daje pusty licznik. */
export function parsePlayLog(raw: string | null): PlayDays {
  let data: unknown;
  try {
    data = JSON.parse(raw ?? 'null');
  } catch {
    return {};
  }
  if (!isRecord(data) || data.version !== PLAY_LOG_VERSION || !isRecord(data.days)) return {};
  const days: PlayDays = {};
  for (const [date, places] of Object.entries(data.days)) {
    if (!isDateKey(date) || !isRecord(places)) continue;
    const day: PlayDay = {};
    for (const { id } of GAMES) {
      const stored = places[id];
      if (!isRecord(stored)) continue;
      const counts = emptyCounts();
      for (const key of COUNTERS) {
        const value = stored[key];
        if (typeof value === 'number' && Number.isFinite(value) && value > 0) {
          counts[key] = Math.floor(value);
        }
      }
      day[id] = counts;
    }
    days[date] = day;
  }
  return trimDays(days);
}

function browserStorage(): PlayStorage | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null;
  }
}

export class PlayLog {
  private stored: PlayDays | null = null;
  private lastTouch: number | null = null;
  private lastTick: number | null = null;
  /** Gracz jeszcze nic nie wybrał od włączenia gry. */
  private fresh = true;
  /** Rozgrywka, która trwa. */
  private running: string | null = null;
  private finished: { readonly place: string; readonly at: number } | null = null;
  private unsavedMs = 0;

  constructor(
    private readonly storage: () => PlayStorage | null = browserStorage,
    private readonly now: () => number = Date.now,
  ) {}

  /** Wszystkie dni, od najstarszego. */
  days(): PlayDays {
    this.stored ??= this.load();
    return this.stored;
  }

  /** Każde dotknięcie ekranu. */
  touch(): void {
    const now = this.now();
    if (this.lastTouch !== null && now - this.lastTouch > SESSION_GAP_MS) this.fresh = true;
    this.lastTouch = now;
  }

  /** Wołane co sekundę; `place` to miejsce na ekranie albo null (mapa, ukryta gra). */
  tick(place: string | null): void {
    const now = this.now();
    const passed = this.lastTick === null ? 0 : now - this.lastTick;
    this.lastTick = now;
    if (place === null || passed <= 0 || passed > MAX_TICK_MS) return;
    if (this.lastTouch === null || now - this.lastTouch > IDLE_MS) return;
    this.counts(place).ms += passed;
    this.unsavedMs += passed;
    if (this.unsavedMs >= SAVE_EVERY_MS) this.save();
  }

  /** Miejsca bez kłódki; liczy się raz dziennie. */
  opened(places: readonly string[]): void {
    const today = this.days()[this.today()];
    const missing = places.filter((place) => (today?.[place]?.open ?? 0) === 0);
    if (missing.length === 0) return;
    for (const place of missing) this.counts(place).open = 1;
    this.save();
  }

  /** Gracz wszedł do gry z mapy. */
  chosen(place: string): void {
    if (!this.fresh) return;
    this.fresh = false;
    this.add(place, 'first');
  }

  /** Gracz dotknął gry zamkniętej na kłódkę. */
  lockTapped(place: string): void {
    this.add(place, 'locked');
  }

  /** Do lekcji zaprowadziła kłódka, więc Szkoła nie jest „pierwszym wyborem”. */
  sentToLesson(): void {
    this.fresh = false;
  }

  /** Początek rozgrywki: walka, wyprawa, kucie, dzień na bazarze albo lekcja. */
  started(place: string): void {
    const { finished } = this;
    const again = finished?.place === place && this.now() - finished.at <= AGAIN_MS;
    this.running = place;
    this.finished = null;
    if (again) this.counts(place).again += 1;
    this.add(place, 'starts');
  }

  /** Rozgrywka doszła do końca, wygrana albo przegrana. Bez tego jest przerwana. */
  ended(place: string): void {
    if (this.running !== place) return;
    this.running = null;
    this.finished = { place, at: this.now() };
    this.add(place, 'ends');
  }

  /** Błąd magazynu (np. pełna pamięć) nie psuje gry. */
  save(): void {
    this.unsavedMs = 0;
    this.stored = trimDays(this.days());
    try {
      this.storage()?.setItem(
        PLAY_LOG_KEY,
        JSON.stringify({ version: PLAY_LOG_VERSION, days: this.stored }),
      );
    } catch {
      // Licznik zostaje w pamięci do zamknięcia gry.
    }
  }

  private load(): PlayDays {
    try {
      return parsePlayLog(this.storage()?.getItem(PLAY_LOG_KEY) ?? null);
    } catch {
      return {};
    }
  }

  private today(): string {
    return localDateKey(new Date(this.now()));
  }

  private counts(place: string): PlayCounts {
    const day = (this.days()[this.today()] ??= {});
    return (day[place] ??= emptyCounts());
  }

  private add(place: string, counter: keyof PlayCounts): void {
    this.counts(place)[counter] += 1;
    this.save();
  }
}

/** Licznik działającej gry. */
export const playLog = new PlayLog();
