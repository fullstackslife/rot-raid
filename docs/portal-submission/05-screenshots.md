# Screenshot, thumbnail and video list

The portal art is ready in `store/`. Nothing has been uploaded yet. All screenshots and preview videos come from the production build (`npm run build`, then `npm run preview`), played with keyboard or touch input. No dev API, no debug overlay, no browser chrome.

- Screenshots: 1280x720 PNG (true game resolution of the 1280x720 canvas, 16:9).
- Thumbnails, covers and icon: drawn with the game's own Canvas draw functions (`drawNib`, `drawWobblet`, `drawWhirlvine`, `drawGeyser`, `drawChompGate`) through the dev-only board `scripts/store-art/art.html` (`?art=key`, `poki`, `icon`, `cover-portrait`, `cover-square`, `frame-portrait`, `anim`). The board is not part of the production build.
- Preview videos: MP4 (H.264). The two 16:9 files are 1920x1080: the 1280x720 game canvas is scaled 1.5x to fill the 1080p window, recorded in real time from the production build with scripted keyboard input. The 2:3 portrait file is 1080x1620: real 1280x720 gameplay recorded from the production build is placed in the 16:9 window of a 1080x1620 portrait frame drawn with the game's own art board (`?art=frame-portrait`), so there are no black bars. No fast-forward, no added text, no portal logos, no music.
- Original cast only: Nib, Wobblet, Gristle's Grub Vault, Whirlvine, Gloop Geyser, Chomp Gate. No copyrighted characters.
- No tracking, no external requests; every file is a local file.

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
| `store/thumbnails/poki-animated-thumbnail-1080x1080.mp4` | 1080x1080, 50 fps, 4.8 s | 574 kB | Poki animated thumbnail: H.264 MP4, muted, no audio track, no words. See the animated thumbnail notes below. |
| `store/thumbnails/crazygames-cover-portrait-800x1200.jpg` | 800x1200 (2:3) | 119 kB | CrazyGames 2:3 cover, same key-art style, title only (ROT RAID logo): Nib carrying Wobblet, Whirlvine left, closed Chomp Gate right, Gloop Geyser warning. No other text. |
| `store/thumbnails/crazygames-cover-square-800x800.jpg` | 800x800 (1:1) | 101 kB | CrazyGames 1:1 cover, same key-art style, title only (ROT RAID logo). No other text. |

### Animated Poki thumbnail

- **Loop:** one 2.4 s seamless loop (frame 0 and frame 2.4 s are identical), played twice for a 4.8 s file. The loop itself is under 3 s as asked; the file length sits inside Poki's documented 4 to 6 s window for the animated thumbnail, so it can be uploaded as is.
- **Content:** the same scene as the square thumbnail. Wobblet waits above the Gloop Geyser; Nib runs in from the left, grabs Wobblet (ring burst, confetti, Wobblet lands on Nib's head); the geyser warns (yellow ring, bubbles, the in-game "!" warning glyph) and fires behind Nib; Nib carries Wobblet out through the open Chomp Gate; Wobblet pops back in with sparkles so the loop starts clean. There are no words, only the game's own art and warning glyph.
- **Specs met (Poki docs, checked 2026-12-24):** 1:1, 1080x1080 (Poki asks 1080x1080 or higher), 50 fps (Poki asks 50 fps or more), 4.8 s (Poki asks 4 to 6 s), muted MP4 (Poki asks .mp4), 574 kB (Poki max is 100 MB).
- **How it was made:** `scripts/store-art/art.html?art=anim` draws every frame with the game's Canvas functions; each frame is piped to the local H.264 encoder. The art board is not part of the production build.

## Preview videos (`store/videos/`)

Recorded for CrazyGames from the production build (real button clicks, real keyboard input, real timers). 30 fps, H.264 MP4 with fast start, no logo screens, no black bars, no cursor, no added text.

| File | Duration | Bytes | Audio | What it shows |
| --- | --- | --- | --- | --- |
| `store/videos/rot-raid-preview-basic-loop-1920x1080.mp4` | 16.3 s | 2.46 MB | None (silent) | The basic loop: title card, RAID click, Nib runs toward the Gloop Geyser and waits out the warning and blast, slips past, climbs the nook, grabs Wobblet ("GOT WOBBLET!"), carries it down to the open Chomp Gate, touches the EXIT pad and lands on the ESCAPED! card with the score breakdown. |
| `store/videos/rot-raid-preview-traps-and-sound-1920x1080.mp4` | 16.6 s | 2.77 MB | AAC mono, the game's own sound effects | The traps and the sound: Whirlvine spins at the top left while Nib waits, Nib steps into the Gloop Geyser ring and takes the blast (hearts 3 to 2, knockback), P opens the PAUSED card and resumes, M mutes then unmutes (HUD speaker icon changes), Nib grabs Wobblet, runs through the Chomp Gate and escapes; end card shows 2/3 hearts. The audio track is the real game output captured from the page: only the nine vendored sound-kit effects, no music. |
| `store/videos/rot-raid-preview-portrait-2x3-1080x1620.mp4` | 16.2 s | 1.96 MB | None (silent) | CrazyGames 2:3 portrait preview (1080x1620). Real gameplay in the 16:9 window of a full-art portrait frame (ROT RAID logo top, Nib carrying Wobblet below, no black bars): title card, LEVELS screen (10 levels, level 2 open), Level 2 "Plop and Plug" played with scripted keys (push the crate up onto the Gloop Geyser, it plugs and locks, walk around it, grab Wobblet, run to EXIT), ESCAPED! card with score 6,090, NEW BEST and NEXT LEVEL. |

Notes for upload:

- **No Daily Challenge in the build.** Rot Raid has no Daily Challenge mode (there is no such mode, screen or string in the code or docs; checked 2026-12-24). The second preview shows the traps and the sound instead, which is what the build really has. Do not label it as a Daily Challenge.
- **CrazyGames preview rules (checked 2026-12-24 on docs.crazygames.com/requirements/game-covers):** 15 to 20 s, 50 MB max, 1080p 16:9 landscape **and** 1080p 2:3 portrait are both mandatory, no sound, and the static covers are 16:9 (1920x1080), 2:3 (800x1200) and 1:1 (800x800). All five files are now in `store/`: the two 16:9 previews, the 2:3 portrait preview (1080x1620, silent), the 16:9 key art and the 2:3 and 1:1 covers. The traps video carries sound because it was asked for; CrazyGames asks for silent previews, so upload the basic-loop or the portrait file if the form rejects audio. The game is 16:9 landscape only, so the portrait preview puts the real gameplay window inside a portrait art frame rather than cropping the landscape take.
- The opening frame of both videos is the title card, not the cover image. If CrazyGames insists on cover-as-first-frame, a still of the key art can be prepended, or the videos can open on the nook scene instead.

## App icon (`store/icons/`)

| File | Size (px) | Bytes | Use |
| --- | --- | --- | --- |
| `store/icons/app-icon-512.png` | 512x512 | 363 kB | 512x512 app icon: Wobblet face with the lime ring and sparkles on the purple vault background. No text. |

## Rules every file follows

- Captured or drawn from the production art; no extra characters, traps or text added.
- HUD in frame, normal numbers (BEST 0 on title and controls; 6,260 NEW BEST on the win screenshot, 6,440 on the traps preview, 6,690 on the basic preview), no personal data.
- Original cast and art style only; no copyrighted characters. No music at all; the only audio is the game's own nine sound-kit effects in the traps video.
- PNG for screenshots, square thumbnail and icon; JPEG (quality 92-93) for the 1920x1080 key art and the CrazyGames 2:3 and 1:1 covers; H.264 MP4 for the animated thumbnail and the three preview videos. Whole `store/` folder: about 13.1 MB.
- `tests/store.test.ts` fails if a file is missing, has the wrong size, fps or duration, carries unexpected audio, grows past its byte cap, or is not listed in `PORTAL-READY.md` and this file.
