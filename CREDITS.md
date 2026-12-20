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

Grafiki użyte w grze (bohater i wróg w scenie walki; wcześniej ekran testowy z zadania 0.6):

| Plik | Rola | Autor | Licencja |
| --- | --- | --- | --- |
| `public/assets/kenney-tiny-dungeon/Tiles/tile_0085.png` | bohater (chłopiec w tunice) | Kenney | CC0 1.0 |
| `public/assets/kenney-tiny-dungeon/Tiles/tile_0109.png` | wróg (troll/ogr) | Kenney | CC0 1.0 |

## Silnik i biblioteki

- Phaser 4 — MIT, https://phaser.io
