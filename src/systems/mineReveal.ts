import type { MineRound } from './mine';
import { text } from './texts';
import type { Sentence, Word } from './types';

/** Co gra czyta po odpowiedzi: słowo albo całe zdanie bez luki. */
export function answerSpeech(round: MineRound, answer: string): string {
  return round.kind === 'sentence' ? round.prompt.replace('___', answer) : answer;
}

export interface RevealContent {
  readonly display: string;
  /** Tłumaczenie zdania; przy słowie puste. */
  readonly sub: string;
  readonly speech: string;
}

/** Para „kurtka = jacket” albo zdanie z tłumaczeniem, pokazane po pudle. */
export function revealContent(
  round: MineRound,
  answer: string,
  sentences: readonly Sentence[],
): RevealContent {
  const speech = answerSpeech(round, answer);
  if (round.kind === 'sentence') {
    const sentence = sentences.find((item) => item.id === round.sentenceId);
    return { display: speech, sub: sentence?.pl ?? '', speech };
  }
  return { display: text('battle.missPair', { pl: round.prompt, en: answer }), sub: '', speech };
}

/** Pary „jacket = kurtka” do list w podsumowaniu. */
export function wordPairs(ids: readonly string[], words: readonly Word[]): string[] {
  return ids.flatMap((id) => {
    const word = words.find((item) => item.id === id);
    return word === undefined ? [] : [`${word.en} = ${word.pl}`];
  });
}
