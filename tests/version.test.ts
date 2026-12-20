import { describe, expect, it } from 'vitest';
import { formatBuildId, formatVersionLabel } from '../src/systems/version';

describe('formatBuildId', () => {
  it('formatuje datę jako RRRR-MM-DD GG:MM', () => {
    // Czas lokalny — taka sama data w każdym mieście, bo budujemy z lokalnych pól.
    expect(formatBuildId(new Date(2026, 11, 21, 0, 10))).toBe('2026-12-21 00:10');
  });

  it('dopełnia jednocyfrowe miesiące, dni, godziny i minuty zerami', () => {
    expect(formatBuildId(new Date(2026, 0, 5, 7, 3))).toBe('2026-01-05 07:03');
  });

  it('nie pokazuje sekund — wersja zmienia się najwyżej co minutę', () => {
    expect(formatBuildId(new Date(2026, 11, 21, 23, 59, 59))).toBe('2026-12-21 23:59');
  });
});

describe('formatVersionLabel', () => {
  it('łączy wersję, numer builda, hash commita i datę', () => {
    expect(formatVersionLabel('0.1.0', '42', 'a037b4e', '2026-12-21 00:14')).toBe(
      'v 0.1.0 · build 42 · a037b4e · 2026-12-21 00:14',
    );
  });

  it('pomija hash, gdy build powstał lokalnie', () => {
    expect(formatVersionLabel('0.1.0', 'dev', '', '2026-12-21 00:14')).toBe(
      'v 0.1.0 · build dev · 2026-12-21 00:14',
    );
  });
});
