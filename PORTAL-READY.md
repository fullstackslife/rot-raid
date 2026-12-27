# Rot Raid portal readiness

Checked on 2026-12-24, portal packages built on 2026-12-27. Nothing has been submitted. No portal account was created and no terms were accepted.

## Portal art in `store/` (ready to upload)

All files come from the production build or the game's own Canvas draw functions. No tracking, no external requests, original cast only, no music. Whole folder: about 13.1 MB.

**Screenshots** (`store/screenshots/`, 1280x720 PNG, 16:9, true game resolution, production build in play):

| File | Bytes | Shows |
| --- | --- | --- |
| `store/screenshots/01-title.png` | 447 kB | Title card: ROT RAID logo, Wobblet, 3 steps, RAID! button, BEST pill, CONTROLS button |
| `store/screenshots/02-base-wobblet-nook.png` | 321 kB | Start of a raid: Nib on START, Wobblet in the nook, 1:00, all three traps |
| `store/screenshots/03-geyser-warning.png` | 327 kB | Trap about to fire: Nib at the Gloop Geyser warning ring |
| `store/screenshots/04-steal-wobblet.png` | 321 kB | Steal moment: "GOT WOBBLET!" banner, Nib carrying Wobblet, EXIT pad lit |
| `store/screenshots/05-exit-run.png` | 326 kB | Exit run: Nib carrying Wobblet through the open Chomp Gate toward EXIT |
| `store/screenshots/06-win-result.png` | 474 kB | ESCAPED! card: score 6,260, NEW BEST, breakdown, RAID AGAIN |
| `store/screenshots/07-loss-result.png` | 504 kB | BUSTED! card: Gloop Geyser cause line and tip |
| `store/screenshots/08-controls.png` | 490 kB | CONTROLS card, keyboard list |
| `store/screenshots/09-touch-gameplay.png` | 348 kB | Touch gameplay: stick held, Nib moving, pause and mute buttons |
| `store/screenshots/10-touch-controls.png` | 491 kB | CONTROLS card, touch list |

**Thumbnails** (`store/thumbnails/`):

| File | Size | Bytes | Use |
| --- | --- | --- | --- |
| `store/thumbnails/key-art-1920x1080.jpg` | 1920x1080 | 189 kB | 16:9 key image: ROT RAID logo, Nib carrying Wobblet, Whirlvine, Chomp Gate, Geyser |
| `store/thumbnails/poki-thumbnail-628x628.png` | 628x628 | 489 kB | Poki square thumbnail: full-bleed, no text, Nib carrying Wobblet |
| `store/thumbnails/poki-animated-thumbnail-1080x1080.mp4` | 1080x1080, 50 fps, 4.8 s | 574 kB | Poki animated thumbnail: H.264 MP4, muted, no words. A 2.4 s seamless loop (Wobblet grab + geyser blast + escape through the gate) played twice; loop under 3 s, file inside Poki's 4-6 s window |
| `store/thumbnails/crazygames-cover-portrait-800x1200.jpg` | 800x1200 (2:3) | 119 kB | CrazyGames 2:3 cover, same key-art style, title only: ROT RAID logo, Nib carrying Wobblet, Whirlvine, Chomp Gate, Geyser |
| `store/thumbnails/crazygames-cover-square-800x800.jpg` | 800x800 (1:1) | 101 kB | CrazyGames 1:1 cover, same key-art style, title only |

**Preview videos** (`store/videos/`, MP4, 30 fps, recorded from the production build with scripted keyboard play):

| File | Size | Length | Bytes | Audio | Shows |
| --- | --- | --- | --- | --- | --- |
| `store/videos/rot-raid-preview-basic-loop-1920x1080.mp4` | 1920x1080 | 16.3 s | 2.46 MB | Silent | Basic loop: title, geyser warning and blast, nook grab ("GOT WOBBLET!"), run through the open Chomp Gate to EXIT, ESCAPED! card |
| `store/videos/rot-raid-preview-traps-and-sound-1920x1080.mp4` | 1920x1080 | 16.6 s | 2.77 MB | AAC mono, real game SFX (no music) | Whirlvine spin, geyser hit (hearts 3 to 2), PAUSED card (P), mute and unmute (M), grab, gate, escape |
| `store/videos/rot-raid-preview-portrait-2x3-1080x1620.mp4` | 1080x1620 (2:3) | 16.2 s | 1.96 MB | Silent | CrazyGames portrait preview in the key-art frame (no black bars): title card, LEVELS screen, Level 2 "Plop and Plug" played for real (push the crate onto the Gloop Geyser, plug it, grab Wobblet, exit), ESCAPED! card with NEXT LEVEL |

**Icon** (`store/icons/`):

| File | Size | Bytes | Use |
| --- | --- | --- | --- |
| `store/icons/app-icon-512.png` | 512x512 | 363 kB | App icon: Wobblet face with lime ring and sparkles |

Notes: Rot Raid has no Daily Challenge mode, so the second preview shows the traps and the sound instead. CrazyGames docs (checked 2026-12-24) ask for silent previews and both 16:9 and 2:3 portrait 1080p videos, plus 16:9 (1920x1080), 2:3 (800x1200) and 1:1 (800x800) covers. All of those files are now in `store/`. The game itself stays 16:9 landscape, so the 2:3 preview shows the real 16:9 gameplay window inside a full-art portrait frame drawn with the game's own Canvas art. The traps-and-sound preview carries audio because it was asked for; CrazyGames asks for silent previews, so upload the basic-loop or portrait file if sound is not allowed.

## Done in the repo

- **Clean production build.** `npm run build` runs the type check, Vite build and `scripts/check-dist.mjs`. The guard fails the build if `dist/` has the dev debug API, source maps, Vite dev client code, external URLs, local addresses or missing files. `dist/` holds 15 plain files, 269 kB total.
- **Portal builds.** `npm run build:crazygames` makes `dist-crazygames/` with only the CrazyGames SDK v3 script. `npm run build:poki` makes `dist-poki/` with only the Poki SDK script. Each build runs its own `check-dist` guard: one allowed SDK URL, the other portal SDK banned, no dev hooks, no source maps, no local addresses, no service worker. `npm run build:portals` runs both.
- **Fast load.** HTML, JS, CSS and text assets are about 29 kB gzipped in total; the nine sounds are 175 kB. Local preview: about 40 ms DOMContentLoaded and 41 ms load. Real network load time is not measured yet.
- **Offline cache.** `public/sw.js` caches the page, hashed assets, manifest, favicon and all nine sounds after the first visit. The page is network first and falls back to the cache; assets are cache first. Checked in the browser: after one visit, the game reloads, starts a raid, plays cached sounds and pauses with the network off. If service workers are blocked, the game runs without the cache. Portal builds do not include or register the service worker.
- **Movement fix from the capture run.** Sliding along a wall and turning no longer snaps Nib to the far corner of the wall (`moveCircleWithWalls` used exact contact as a hit). Covered by a regression test in `tests/game.test.ts`.
- **Level pack: 10 tool-puzzle levels.** The title card has a LEVELS button. Levels unlock in order, the best score per level is saved locally, and cleared levels can be replayed. Each level teaches one idea, then later levels combine ideas: push crates out of doorways, plug a Gloop Geyser vent with a crate, jam a Chomp Gate open with a crate, cross the Whirlvine ring while it rests, then combine all of them. Level select shows each level name and its one-line puzzle idea. The classic raid is unchanged and still starts from RAID! or Enter.
- **Local game progress.** The web build makes no external requests and has no ads. Portal builds load one portal SDK script for ads and portal events; the portal may collect data. Best score, level pack progress and mute are saved in localStorage with try/catch. When storage is blocked, level unlocks remain available for the session and the title card warns that scores and progress will not persist.
- **Portal SDK adapter and ad hooks.** `src/game/platform.ts` has one adapter with no-op calls for the web build and portal calls for the CrazyGames and Poki builds. It sends loading finished (Poki), deduplicated gameplay start and stop events, a midgame midroll before retry from a result card, a Poki midroll before pause resume, and a rewarded hook. Game audio mutes during an ad with a flag separate from the saved mute setting, and keys and buttons are blocked until the ad ends. See `docs/portal-submission/07-portal-packages.md`.
- **In-game name, description and controls page.** The CONTROLS card opens from the title card and the pause card. It shows the Rot Raid name, a one-line description, the control list for the device (keyboard or touch), the goal and the privacy line. BACK, Esc or P closes it; closing from pause keeps the run paused.
- **16:9 layout at portal sizes.** Checked at 1440x900, 1080x607, 907x510, 800x450, 640x360 and in a real 800x450 iframe. Overlay text is at least 11 px at 800x450 and 640x360. Cards fit without scrolling at 800x450 and on the phone size; the 640x360 controls and level select cards fit too.
- **Phone and tablet support.** Landscape 844x390 touch checked: tap buttons, drag stick, pause, mute, controls card and the full-screen portrait rotate prompt. Touch controls show only when the primary pointer is coarse.
- **Portal iframe behaviour.** Wheel, arrow keys and Space do not scroll the parent page; checked in a scrollable 800x450 iframe.
- **Sounds.** Nine sound-kit MP3s, preloaded on page load, first playback only after a user tap or key. Mute button and M key work; a missing or blocked sound file stays silent without breaking the game.
- **Submission pack.** `docs/portal-submission/` has the requirements checklist, short and long descriptions, controls list, features, tags, genre, screenshot list and ad integration next steps for each portal.

## Needs a real portal account (Brian only)

- Pick Basic Launch or Full Launch on CrazyGames.
- Create the CrazyGames developer account, accept its terms, make the game page, choose the age rating, upload the build and submit for QA.
- Create the Poki for Developers account, accept the developer terms and privacy addendum, upload the build, pass content moderation and request the first playtest.
- Decide whether rewarded ads fit the game and which reward to offer.
- Upload the portal art from `store/` (screenshots, 16:9 key art, CrazyGames 2:3 and 1:1 covers, Poki 628x628 static and animated thumbnails, 512x512 icon, two 16:9 previews and the 2:3 portrait preview: all ready).
- Confirm the age rating answers on each portal form (suggested: PEGI 12 / teen; cartoon slapstick, no blood).

## Built for the portals on 2026-12-27

- **Portal builds:** `dist-crazygames/` and `dist-poki/`, each with one SDK script, checked by `scripts/check-dist.mjs`.
- **CrazyGames:** SDK init, environment check, gameplay start and stop, midgame ad on retry from a result card, rewarded hook, mute and input block during ads.
- **Poki:** SDK init, gameLoadingFinished, gameplay start and stop, commercialBreak before retry and before pause resume, rewardedBreak hook, mute and input block, and HUD buttons moved left in the Poki build to clear the Poki pill.
- **Save and load:** localStorage stays wrapped in try/catch. The title card now tells the player when saving is blocked.
- **Metadata and art checklist:** `docs/portal-submission/07-portal-packages.md` and `portal/*/submission-metadata.json`.

## Still open (code or checks that need a real device or decision)

- Rewarded ad UI: the adapter hook exists, but the reward is not chosen and no reward button is shown. Gameplay is never gated on an ad.
- Cloud best score through the CrazyGames `data` module is not added. Save and load stay on localStorage.
- Real device checks: a real Android phone, an iPhone, a tablet, Safari, Firefox and a Chromebook. All checks so far used headless Chromium on this PC.
- Confirm each portal's current privacy and consent requirements for its SDK. Optional polish: sitelock on CrazyGames and safe-area padding for notched phones.
- Portrait play is not supported; portrait phones see a rotate prompt. Poki allows landscape-only games, but portrait support would help mobile reach.

## How to check the build

```sh
cd Desktop/rot-raid
npm test                  # 89 unit tests: game logic, level pack solver and unlock logic, sounds, portal content, cache list and store art
npm run build             # type check, web build and clean-build guard
npm run build:crazygames  # type check, CrazyGames build into dist-crazygames/ and guard
npm run build:poki        # type check, Poki build into dist-poki/ and guard
npm run preview           # serve dist/ on 127.0.0.1:4173
```

Live site: <https://fullstackslife.github.io/rot-raid/>

## Where to read more

- Portal checklist: [docs/portal-submission/01-requirements-checklist.md](docs/portal-submission/01-requirements-checklist.md)
- Descriptions: [docs/portal-submission/02-game-description.md](docs/portal-submission/02-game-description.md)
- Controls: [docs/portal-submission/03-controls.md](docs/portal-submission/03-controls.md)
- Features, tags, genre: [docs/portal-submission/04-features-tags-genre.md](docs/portal-submission/04-features-tags-genre.md)
- Screenshots, thumbnails and preview videos: [docs/portal-submission/05-screenshots.md](docs/portal-submission/05-screenshots.md) and the files in `store/`
- Ad integration: [docs/portal-submission/06-ad-integration.md](docs/portal-submission/06-ad-integration.md)
- Portal packages: [docs/portal-submission/07-portal-packages.md](docs/portal-submission/07-portal-packages.md)
