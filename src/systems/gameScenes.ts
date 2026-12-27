/** Scena Phasera dla gry z `games.json`. */
export const GAME_SCENES: Readonly<Record<string, string>> = {
  arena: 'Battle',
  bazaar: 'Bazaar',
  forge: 'Forge',
  harbour: 'Harbour',
  mine: 'Mine',
  school: 'School',
};

/** Id gry dla nazwy sceny; null poza grami, np. na mapie. */
export function placeOfScene(sceneKey: string): string | null {
  return Object.keys(GAME_SCENES).find((id) => GAME_SCENES[id] === sceneKey) ?? null;
}
