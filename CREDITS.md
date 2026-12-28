# CREDITS

Lista wszystkich zasobów graficznych, dźwiękowych i fontów użytych w grze.
Każdy plik musi mieć wpis: autor, link i licencja.

## Ikony PWA (`public/icons/`)

Wykonane na potrzeby projektu skryptem `tools/make-icons.mjs` (`npm run icons`), bez użycia cudzych grafik.

| Plik | Autor | Licencja |
| --- | --- | --- |
| `public/icons/icon-192.png` | WordHill (własne) | CC0 |
| `public/icons/icon-512.png` | WordHill (własne) | CC0 |
| `public/icons/icon-maskable-512.png` | WordHill (własne) | CC0 |
| `public/icons/apple-touch-icon.png` | WordHill (własne) | CC0 |

## Grafiki: paczki Kenney (`public/assets/`)

Paczki pobrane z https://kenney.nl (każda zawiera plik `License.txt` — Creative Commons Zero, CC0).
Do repozytorium trafiły tylko pliki PNG (kafelki) i tekst licencji; pliki źródłowe
(`.tmx`, `.tsx`, pliki `.url`, podglądy) zostały pominięte.

| Folder | Zawartość | Autor | Licencja | Źródło |
| --- | --- | --- | --- | --- |
| `public/assets/kenney-tiny-dungeon/` | `Tiles/*.png` (132 kafelki 16×16), `Tilemap/tilemap.png`, `Tilemap/tilemap_packed.png` | Kenney | CC0 1.0 | https://kenney.nl/assets/tiny-dungeon |
| `public/assets/kenney-tiny-town/` | `Tiles/*.png` (132 kafelki 16×16), `Tilemap/tilemap.png`, `Tilemap/tilemap_packed.png` | Kenney | CC0 1.0 | https://kenney.nl/assets/tiny-town |

## Grafiki kuźni (`public/assets/forge/`)

Tło, ogień, rysunki ulepszeń i budynek na mapie (`forge-backdrop.png`, `forge-fire.png`, `forge-upgrades.png`,
`forge-house.png`): WordHill, własne, CC0.

## Grafiki przystani (`public/assets/harbour/`)

Ikona ryby (`fish-icon.png`): WordHill, własna, CC0. Ryby, wędki, morze i pomost rysuje kod gry
(`src/systems/harbourArt.ts`, `src/ui/harbourBackdrop.ts`; WordHill, własne, CC0).

## Grafiki bazaru

Towary, prezenty, ulepszenia, lada i stragany rysuje kod gry (`src/systems/bazaarArt.ts`, `src/ui/bazaarBackdrop.ts`;
WordHill, własne, CC0). Klienci (niektórzy z innym kolorem stroju albo włosów), domy, drzewa i ikona bazaru:
kafelki Kenney Tiny Dungeon i Tiny Town, CC0.

## Czekuś

Postać gościa rysuje kod gry (`src/systems/visitorArt.ts`; WordHill, własne, CC0).

## Mapa i pozostałe rysunki

Mapa wyspy na ekranie wyboru i rekwizyty w kopalni używają arkuszy `Tilemap/tilemap_packed.png`
z obu paczek (Kenney, CC0). Teren wyspy, góry, ściany kopalni i skały rysuje kod gry
(`src/systems/worldMapArt.ts`, `src/systems/mineArt.ts`; WordHill, własne, CC0).
Rysunki komór kopalni są w `src/data/mineRooms.json` (WordHill, własne, CC0).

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

## Magiczne ziemniaki (`public/assets/potatoes/`)

Własne postacie i tła, narysowane skryptem `tools/make-potatoes.py`.

| Plik | Rola | Autor | Licencja |
| --- | --- | --- | --- |
| `public/assets/potatoes/potatoes.png` | 17 ziemniaków (W-202) | WordHill (własne) | CC0 |
| `public/assets/potatoes/backgrounds.png` | 17 teł ziemniaków (W-202) | WordHill (własne) | CC0 |

## Dźwięki (`public/assets/sfx/`)

Efekty wygenerowane własnym skryptem `tools/make-sfx.mjs` (synteza fal w stylu retro,
bez pobierania cudzych plików). Można je odtworzyć komendą `npm run sfx`.

| Plik | Zastosowanie | Autor | Licencja |
| --- | --- | --- | --- |
| `public/assets/sfx/correct.wav` | poprawna odpowiedź | WordHill (własne) | CC0 |
| `public/assets/sfx/wrong.wav` | błędna odpowiedź | WordHill (własne) | CC0 |
| `public/assets/sfx/special.wav` | cios specjalny | WordHill (własne) | CC0 |
| `public/assets/sfx/win.wav` | wygrana | WordHill (własne) | CC0 |
| `public/assets/sfx/squash.wav` | efekt „naleśnik” | WordHill (własne) | CC0 |
| `public/assets/sfx/stars.wav` | efekt „gwiazdki” | WordHill (własne) | CC0 |
| `public/assets/sfx/comic.wav` | efekt „komiks” | WordHill (własne) | CC0 |
| `public/assets/sfx/flight.wav` | efekt „odlot” | WordHill (własne) | CC0 |
| `public/assets/sfx/hit.wav` | uderzenie młota w dobrą skałę | WordHill (własne) | CC0 |
| `public/assets/sfx/hitDull.wav` | uderzenie młota w złą skałę | WordHill (własne) | CC0 |
| `public/assets/sfx/bellows.wav` | podmuch miecha w kuźni | WordHill (własne) | CC0 |
| `public/assets/sfx/quench.wav` | syk pary przy hartowaniu | WordHill (własne) | CC0 |
| `public/assets/sfx/splash.wav` | plusk spławika i ryby w przystani | WordHill (własne) | CC0 |
| `public/assets/sfx/dance.wav` | taniec Czekusia | WordHill (własne) | CC0 |

## Muzyka (`public/assets/music/`)

Własna melodia i własna synteza ze skryptu `tools/make-music.mjs` (napisane z pomocą AI, Claude), bez cudzych
nagrań i próbek. Można ją odtworzyć komendą `npm run music`.

| Plik | Zastosowanie | Autor | Licencja |
| --- | --- | --- | --- |
| `public/assets/music/menu.mp3` | „Wesoły targ”, ekran główny | WordHill (własne) | CC0 |

## Głosy wrogów, Czekusia i ziemniaków (`public/assets/voices/`)

Nagrania wygenerowane AI: Seed-TTS 3.0 (ByteDance) przez OpenRouter,
https://openrouter.ai/bytedance-seed/seed-tts-3-0. Nie są to nagrania żadnej
prawdziwej osoby — to głosy presetowe modelu, użyte na potrzeby tego projektu.
Skrypt `scripts/generate-voices.mjs` (`npm run voices`) tworzy pliki z kwestii
w `src/data/enemies.json`, `src/data/visitor.json` i `src/data/potatoes.json` oraz manifest `public/assets/voices/voices.json`.

| Folder | Zawartość | Autor | Źródło | Licencja |
| --- | --- | --- | --- | --- |
| `public/assets/voices/<wróg>/` | okrzyki (EN) i kwestie po trafieniu (PL) każdego wroga, MP3 | wygenerowane AI (Seed-TTS 3.0, głosy presetowe ByteDance) | https://openrouter.ai/bytedance-seed/seed-tts-3-0 | według warunków ByteDance/OpenRouter, nagrania na potrzeby tego projektu |
| `public/assets/voices/potato/` | powitania, pochwały i kartki magicznych ziemniaków (EN i PL), wysokość podniesiona w ffmpeg, MP3 | wygenerowane AI (Seed-TTS 3.0, głos presetowy ByteDance) | https://openrouter.ai/bytedance-seed/seed-tts-3-0 | według warunków ByteDance/OpenRouter, nagrania na potrzeby tego projektu |
| `public/assets/voices/visitor/` | zdania Czekusia (EN i PL), MP3 | wygenerowane AI (Seed-TTS 3.0, głos presetowy ByteDance) | https://openrouter.ai/bytedance-seed/seed-tts-3-0 | według warunków ByteDance/OpenRouter, nagrania na potrzeby tego projektu |

## Czcionki (`public/fonts/`)

Pliki `.woff2` lokalnie w grze (bez pobierania z Google Fonts), licencja SIL Open Font License 1.1 (OFL).
Oba fonty mają polskie znaki: ą ć ę ł ń ó ś ź ż (sprawdzone w tablicy znaków).

| Plik | Autor | Licencja | Źródło |
| --- | --- | --- | --- |
| `public/fonts/press-start-2p.woff2` | CodeMan38 | SIL OFL 1.1 (`public/fonts/OFL-PressStart2P.txt`) | https://fonts.google.com/specimen/Press+Start+2P |
| `public/fonts/vt323.woff2` | Peter Hull | SIL OFL 1.1 (`public/fonts/OFL-VT323.txt`) | https://fonts.google.com/specimen/VT323 |

## Silnik i biblioteki

- Phaser 4 — MIT, https://phaser.io
