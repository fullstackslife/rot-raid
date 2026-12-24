# Screenshot and thumbnail list

No portal art has been captured yet. This is the shot list to capture before submitting.

## Rules for every screenshot

- Capture from the production build (`npm run build` then `npm run preview`), never from dev mode.
- Use 16:9 at 1920x1080 PNG (1280x720 is an acceptable fallback). No browser chrome, no cursor, no console, no dev overlays.
- Show real game states that exist in the build. Do not add extra characters, traps or text.
- Keep the HUD in frame and keep the frame free of personal data. Best score should be a normal number (or 0 on the title shot).
- Save files as `docs/portal-submission/screenshots/<name>.png` or keep them outside the repo until upload.

## In-game screenshots

| # | File name | Size | What it must show |
| --- | --- | --- | --- |
| 1 | `01-title-desktop.png` | 1920x1080 | Title card on desktop: ROT RAID logo, Wobblet mascot, 3 numbered steps, RAID! button, BEST pill and CONTROLS button. HUD hidden or dimmed behind the overlay. |
| 2 | `02-steal-desktop.png` | 1920x1080 | Nib touching Wobblet in the top-right nook. "GOT WOBBLET!" pop, "Wobblet: stolen" HUD pill, and at least one trap in a warning color. Shows the core action. |
| 3 | `03-escape-desktop.png` | 1920x1080 | Nib carrying Wobblet next to the open Chomp Gate and the glowing EXIT pad. Shows the goal and the final obstacle. |
| 4 | `04-traps-desktop.png` | 1920x1080 | Mid-run view that shows all three traps at once with their warning visuals (Whirlvine ring, Gloop Geyser bubbles, Chomp Gate warning). Good for the "three traps" feature bullet. |
| 5 | `05-controls-desktop.png` | 1920x1080 | The CONTROLS card on desktop: name, short description, keyboard list, goal, privacy line and BACK button. |
| 6 | `06-win-desktop.png` | 1920x1080 | ESCAPED! card with full score breakdown, NEW BEST badge, RAID AGAIN button and BEST pill. |
| 7 | `07-loss-desktop.png` | 1920x1080 | BUSTED! card with the cause line and a tip. |
| 8 | `08-gameplay-phone.png` | 1688x780 or 844x390 at 2x | Landscape phone view during a raid: touch stick visible bottom left, pause and mute buttons top right, HUD readable. Capture at device pixel ratio 2 for sharpness. |
| 9 | `09-controls-phone.png` | 1688x780 or 844x390 at 2x | CONTROLS card on a landscape phone, showing the touch control list. |
| 10 | `10-title-phone.png` | 1688x780 or 844x390 at 2x | Title card on a landscape phone with RAID! and CONTROLS buttons fully visible. |

Optional, only if the portal form has a mobile-specific slot:

| # | File name | Size | What it must show |
| --- | --- | --- | --- |
| 11 | `11-rotate-prompt.png` | 780x1688 (portrait) | Portrait "Turn your phone sideways" prompt. Not a gameplay shot; use only where portrait behaviour is asked for. |

Capture tips for shot 2 and 3: play with the keyboard on a 1920x1080 window, or use the Vite dev debug API only to move Nib into place and then reproduce the state in the production build by playing. The frames must match what a real player sees.

## Portal thumbnails (separate from screenshots)

### Poki

- Static thumbnail: full-bleed square, at least **628x628 px**, no text, no borders or padding, no letterboxing. Show one clear subject: Nib mid-run carrying Wobblet, with a trap warning behind. Keep the background contrasty; avoid the Poki playground mint `#83FFE7`. Check it still reads at small tile size.
- Animated thumbnail: a short loop that matches the game (for example, Nib grabbing Wobblet and dodging the Whirlvine). Required before global release, not for the first playtest.
- The thumbnail must match the real art style. Do not invent characters or scenes that are not in the build.

### CrazyGames

- Cover and thumbnail sizes follow the upload fields in the CrazyGames developer portal. Use the same 16:9 key art idea as the desktop screenshots, with Nib, Wobblet and one trap, no text.
- Check the portal form for the exact pixel sizes and formats at upload time, since they are shown there.
