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

/**
 * Etykieta w stopce ekranu startowego: `v 0.1.0 · build 42 · 2026-12-21 00:14`.
 * Numer wersji pochodzi z package.json, numer builda z GitHub Actions
 * (lokalnie `dev`), a data z czasu builda.
 */
export function formatVersionLabel(
  version: string,
  buildNumber: string,
  buildId: string,
): string {
  return `v ${version} · build ${buildNumber} · ${buildId}`;
}
