import { text } from './texts';

/** Krótka nazwa rozdziału: „Rozdział 3”, a dla rozdziału 0 „Wstęp” (W-116). */
export function chapterLabel(chapter: number): string {
  return chapter === 0 ? text('chapter.intro') : text('stats.chapter', { n: chapter });
}

/** Tematy rozdziału, np. „Rzeczy i ubrania”. */
export function chapterName(chapter: number): string {
  return text(`chapter.name.${String(chapter)}`);
}
