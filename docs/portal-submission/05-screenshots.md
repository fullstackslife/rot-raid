# Screenshot and thumbnail list

The portal art is ready in `store/`. Nothing has been uploaded yet. All screenshots come from the production build (`npm run build`, then `npm run preview`), played with the keyboard or a touch pointer. No dev API, no debug overlay, no browser chrome.

- Screenshots: 1280x720 PNG (true game resolution of the 1280x720 canvas, 16:9).
- Thumbnails and icon: drawn with the game's own Canvas draw functions (`drawNib`, `drawWobblet`, `drawWhirlvine`, `drawGeyser`, `drawChompGate`) through the dev-only board `scripts/store-art/art.html`. The board is not part of the production build.
- Original cast only: Nib, Wobblet, Gristle's Grub Vault, Whirlvine, Gloop Geyser, Chomp Gate. No copyrighted characters.
- No tracking, no external requests; every image is a local file.

## In-game screenshots (`store/screenshots/`)

| # | File | Size (px) | Bytes | What it shows |
| --- | --- | --- | --- | --- |
| 1 | `store/screenshots/01-title.png` | 1280x720 | 447 kB | Title card on desktop: ROT RAID logo, Wobblet mascot, 3 numbered steps, RAID! button, BEST pill and CONTROLS button. |
| 2 | `store/screenshots/02-base-wobblet-nook.png` | 1280x720 | 321 kB | Start of a raid: Nib on START, Wobblet in the top-right nook, 1:00 clock, 3 hearts, all three traps visible. |
| 3 | `store/screenshots/03-geyser-warning.png` | 1280x720 | 327 kB | Trap about to fire: Nib steps up to the Gloop Geyser in its yellow warning ring, bubbles up, right before the blast. |
| 4 | `store/screenshots/04-steal-wobblet.png` | 1280x720 | 321 kB | Steal moment: Nib carrying Wobblet in the nook with the "GOT WOBBLET!" banner, confetti, "Wobblet: stolen" HUD pill and the EXIT pad lit. |
| 5 | `store/screenshots/05-exit-run.png` | 1280x720 | 326 kB | Exit run: Nib carrying Wobblet through the open Chomp Gate toward the glowing EXIT pad, timer at 0:46. |
| 6 | `store/screenshots/06-win-result.png` | 1280x720 | 474 kB | ESCAPED! card with full score breakdown, NEW BEST badge, RAID AGAIN button and BEST pill. |
| 7 | `store/screenshots/07-loss-result.png` | 1280x720 | 504 kB | BUSTED! card with the cause line (Gloop Geyser) and a tip. |
| 8 | `store/screenshots/08-controls.png` | 1280x720 | 490 kB | CONTROLS card on desktop: name, short description, keyboard list, goal, privacy line and BACK button. |
| 9 | `store/screenshots/09-touch-gameplay.png` | 1280x720 | 348 kB | Touch gameplay: left stick held, Nib on the move, Wobblet in the nook, pause and mute buttons top right. |
| 10 | `store/screenshots/10-touch-controls.png` | 1280x720 | 491 kB | CONTROLS card with the touch list (Stick, Pause, Mute, Buttons). |

All ten are 16:9, readable at small size, and show real states of the production build. The first six are the core upload set if a portal limits the count.

## Portal thumbnails (`store/thumbnails/`)

| File | Size (px) | Bytes | Use |
| --- | --- | --- | --- |
| `store/thumbnails/key-art-1920x1080.jpg` | 1920x1080 | 189 kB | 16:9 key image for CrazyGames cover and any 16:9 thumbnail field: ROT RAID logo, Nib carrying Wobblet, Whirlvine left, closed Chomp Gate right, Gloop Geyser warning. |
| `store/thumbnails/poki-thumbnail-628x628.png` | 628x628 | 489 kB | Poki square thumbnail: full-bleed, no text, no border. Nib carrying Wobblet as the one clear subject, Whirlvine left, closed Chomp Gate right, Geyser bubbles bottom right. Not the Poki mint background. |

Still needed for Poki global release: the **animated thumbnail** (short loop, for example Nib grabbing Wobblet and dodging the Whirlvine). Not made yet; the static 628x628 is ready for the first playtest. Animate it from the same Canvas draw functions so the style matches.

Check the CrazyGames upload form for the exact cover and thumbnail fields at upload time, since they are shown there.

## App icon (`store/icons/`)

| File | Size (px) | Bytes | Use |
| --- | --- | --- | --- |
| `store/icons/app-icon-512.png` | 512x512 | 363 kB | 512x512 app icon: Wobblet face with the lime ring and sparkles on the purple vault background. No text. |

## Rules every file follows

- Captured or drawn from the production art; no extra characters, traps or text added.
- HUD in frame, normal numbers (BEST 0 on title and controls; 6,260 NEW BEST on the win card), no personal data.
- Original cast and art style only; no copyrighted characters.
- PNG for screenshots, square thumbnail and icon; JPEG (quality 92) for the 1920x1080 key art to keep the folder light. Whole `store/` folder: about 4.9 MB.
- `tests/store.test.ts` fails if a file is missing, has the wrong size, grows past its byte cap, or is not listed in `PORTAL-READY.md` and this file.
