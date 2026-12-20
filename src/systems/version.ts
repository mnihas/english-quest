/**
 * Numer wersji builda pokazywany na ekranie startowym.
 * Format: `RRRR-MM-DD GG:MM` w czasie lokalnym maszyny budującej
 * (na GitHub Actions to UTC).
 */
export function formatBuildId(date: Date): string {
  const pad = (value: number): string => String(value).padStart(2, '0');
  const year = date.getFullYear();
  const month = pad(date.getMonth() + 1);
  const day = pad(date.getDate());
  const hours = pad(date.getHours());
  const minutes = pad(date.getMinutes());
  return `${String(year)}-${month}-${day} ${hours}:${minutes}`;
}
