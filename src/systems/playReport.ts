/**
 * Podsumowanie licznika gry (W-193): tabela w okienku „Statystyki gry”
 * i tekst do skopiowania. Bez Phasera.
 */

import { GAMES } from './gameData';
import { emptyCounts, type PlayCounts, type PlayDays } from './playLog';
import { text } from './texts';
import { localDateKey } from './wordStages';

export const REPORT_PERIODS = [7, 30] as const;

export interface PlaceSummary extends PlayCounts {
  readonly place: string;
  /** Zaczęte, a nieskończone: gracz wyszedł albo zamknął grę. */
  readonly dropped: number;
}

/** Kolumny tabeli po nazwie miejsca; `open` to liczba dni, w których było otwarte. */
export const REPORT_COLUMNS = ['minutes', 'first', 'starts', 'again', 'dropped', 'locked', 'open'] as const;
export type ReportColumn = (typeof REPORT_COLUMNS)[number];

/** Daty ostatnich `count` dni razem z dzisiejszym, od najstarszej. */
export function lastDays(count: number, today: Date): string[] {
  return Array.from({ length: count }, (_, index) =>
    localDateKey(
      new Date(today.getFullYear(), today.getMonth(), today.getDate() - (count - 1 - index)),
    ),
  );
}

/** Suma z podanych dni dla każdego miejsca; najpierw te, w których gracz był najdłużej. */
export function summarize(days: PlayDays, dates: readonly string[]): PlaceSummary[] {
  return GAMES.map(({ id }) => {
    const total = emptyCounts();
    for (const date of dates) {
      const counts = days[date]?.[id];
      if (counts === undefined) continue;
      for (const key of Object.keys(total) as (keyof PlayCounts)[]) total[key] += counts[key];
    }
    return { ...total, place: id, dropped: Math.max(0, total.starts - total.ends) };
  }).sort((a, b) => b.ms - a.ms);
}

export function minutes(ms: number): number {
  return Math.round(ms / 60_000);
}

export function columnValue(row: PlaceSummary, column: ReportColumn): number {
  return column === 'minutes' ? minutes(row.ms) : row[column];
}

export function placeName(place: string): string {
  return text(`menu.${place}`);
}

/** Cały raport jako zwykły tekst: obie tabele i minuty dzień po dniu. */
export function reportText(days: PlayDays, now: Date): string {
  const header = [text('play.place'), ...REPORT_COLUMNS.map((column) => text(`play.${column}`))];
  const lines = [`${text('app.title')}: ${text('play.title')}, ${localDateKey(now)}`];
  for (const period of REPORT_PERIODS) {
    lines.push('', text('play.period', { n: period }), header.join(' | '));
    for (const row of summarize(days, lastDays(period, now))) {
      const values = REPORT_COLUMNS.map((column) => columnValue(row, column));
      lines.push([placeName(row.place), ...values].join(' | '));
    }
  }
  lines.push('', text('play.daily'));
  for (const date of lastDays(Math.max(...REPORT_PERIODS), now)) {
    const played = summarize(days, [date]).filter(({ ms }) => minutes(ms) > 0);
    if (played.length === 0) continue;
    const list = played.map(({ place, ms }) => `${placeName(place)} ${String(minutes(ms))}`);
    lines.push(`${date}: ${list.join(', ')}`);
  }
  lines.push('', text('play.legend'));
  return lines.join('\n');
}
