import { text } from './texts';

export interface MineSummaryInfo {
  readonly collapsed: boolean;
  /** Najgłębszy przebyty poziom albo null, gdy nie rozbito żadnej skały. */
  readonly reachedLevel: number | null;
  readonly oreBanked: number;
  /** Druga taka sama ruda za pierwszą wyprawę po otwarciu kluczem (W-185); 0 = brak. */
  readonly keyBonus: number;
  readonly newRecord: boolean;
  /** Przetłumaczona nazwa medalu (np. „Brązowy medal”). */
  readonly medalLabel: string;
  readonly goldWordsMissing: number;
}

/** Napisy podsumowania wyprawy (W-95) w kolejności wyświetlania. */
export function mineSummaryLines(info: MineSummaryInfo): string[] {
  const lines: string[] = [];
  if (info.collapsed) lines.push(text('mine.summary.collapsed'));
  if (info.reachedLevel !== null) {
    lines.push(text('mine.summary.level', { n: info.reachedLevel }));
  }
  const ore = text('mine.summary.ore', { n: info.oreBanked });
  // W tym samym wierszu, bo pełne podsumowanie nie ma miejsca na siódmy.
  lines.push(info.keyBonus > 0 ? `${ore} ${text('mine.summary.keyBonus', { n: info.keyBonus })}` : ore);
  if (info.newRecord) lines.push(text('mine.summary.record'));
  lines.push(text('mine.summary.medal', { medal: info.medalLabel }));
  if (info.goldWordsMissing > 0) {
    lines.push(text('mine.summary.goldMissing', { n: info.goldWordsMissing }));
  }
  return lines;
}
