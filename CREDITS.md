# CREDITS

Lista wszystkich zasobów graficznych, dźwiękowych i fontów użytych w grze.
Każdy plik musi mieć wpis: autor, link i licencja.

## Ikony PWA (`public/icons/`)

Wykonane na potrzeby projektu skryptem, bez użycia cudzych grafik.

| Plik | Autor | Licencja |
| --- | --- | --- |
| `public/icons/icon-192.png` | English Quest (własne) | CC0 |
| `public/icons/icon-512.png` | English Quest (własne) | CC0 |
| `public/icons/icon-maskable-512.png` | English Quest (własne) | CC0 |
| `public/icons/apple-touch-icon.png` | English Quest (własne) | CC0 |

## Grafiki: paczki Kenney (`public/assets/`)

Paczki pobrane z https://kenney.nl (każda zawiera plik `License.txt` — Creative Commons Zero, CC0).
Do repozytorium trafiły tylko pliki PNG (kafelki) i tekst licencji; pliki źródłowe
(`.tmx`, `.tsx`, pliki `.url`, podglądy) zostały pominięte.

| Folder | Zawartość | Autor | Licencja | Źródło |
| --- | --- | --- | --- | --- |
| `public/assets/kenney-tiny-dungeon/` | `Tiles/*.png` (132 kafelki 16×16), `Tilemap/tilemap.png`, `Tilemap/tilemap_packed.png` | Kenney | CC0 1.0 | https://kenney.nl/assets/tiny-dungeon |
| `public/assets/kenney-tiny-town/` | `Tiles/*.png` (132 kafelki 16×16), `Tilemap/tilemap.png`, `Tilemap/tilemap_packed.png` | Kenney | CC0 1.0 | https://kenney.nl/assets/tiny-town |

Tekst licencji dołączony w paczkach: `public/assets/kenney-tiny-dungeon/License.txt`
oraz `public/assets/kenney-tiny-town/License.txt` (Tiny Dungeon 1.0 z 05.07.2022,
Tiny Town 1.1 z 11.01.2023 — „License: (Creative Commons Zero, CC0)”).

Grafiki użyte w grze (bohater w scenie walki i wrogowie z `src/data/enemies.json`):

| Plik | Rola | Autor | Licencja |
| --- | --- | --- | --- |
| `public/assets/kenney-tiny-dungeon/Tiles/tile_0085.png` | bohater (chłopiec w tunice) | Kenney | CC0 1.0 |
| `public/assets/kenney-tiny-dungeon/Tiles/tile_0108.png` | wróg: Śluz | Kenney | CC0 1.0 |
| `public/assets/kenney-tiny-dungeon/Tiles/tile_0120.png` | wróg: Nietoperz | Kenney | CC0 1.0 |
| `public/assets/kenney-tiny-dungeon/Tiles/tile_0122.png` | wróg: Pająk | Kenney | CC0 1.0 |
| `public/assets/kenney-tiny-dungeon/Tiles/tile_0121.png` | wróg: Duch | Kenney | CC0 1.0 |
| `public/assets/kenney-tiny-dungeon/Tiles/tile_0111.png` | wróg: Wilkołak (boss) | Kenney | CC0 1.0 |

## Dźwięki (`public/assets/sfx/`)

Efekty wygenerowane własnym skryptem `tools/make-sfx.mjs` (synteza fal w stylu retro,
bez pobierania cudzych plików). Można je odtworzyć komendą `npm run sfx`.

| Plik | Zastosowanie | Autor | Licencja |
| --- | --- | --- | --- |
| `public/assets/sfx/correct.wav` | poprawna odpowiedź | English Quest (własne) | CC0 |
| `public/assets/sfx/wrong.wav` | błędna odpowiedź | English Quest (własne) | CC0 |
| `public/assets/sfx/special.wav` | cios specjalny | English Quest (własne) | CC0 |
| `public/assets/sfx/win.wav` | wygrana | English Quest (własne) | CC0 |
| `public/assets/sfx/squash.wav` | efekt „naleśnik” | English Quest (własne) | CC0 |
| `public/assets/sfx/stars.wav` | efekt „gwiazdki” | English Quest (własne) | CC0 |
| `public/assets/sfx/comic.wav` | efekt „komiks” | English Quest (własne) | CC0 |
| `public/assets/sfx/flight.wav` | efekt „odlot” | English Quest (własne) | CC0 |

## Silnik i biblioteki

- Phaser 4 — MIT, https://phaser.io
