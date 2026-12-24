# Rot Raid portal readiness

Checked on 2026-12-24. Nothing has been submitted. No portal account was created and no terms were accepted.

## Portal art in `store/` (ready to upload)

All files come from the production build or the game's own Canvas draw functions. No tracking, no external requests, original cast only. Whole folder: about 4.9 MB.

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

**Icon** (`store/icons/`):

| File | Size | Bytes | Use |
| --- | --- | --- | --- |
| `store/icons/app-icon-512.png` | 512x512 | 363 kB | App icon: Wobblet face with lime ring and sparkles |

Not made yet: the animated Poki thumbnail for global release (a short loop from the same Canvas draw functions).

## Done in the repo

- **Clean production build.** `npm run build` runs the type check, Vite build and `scripts/check-dist.mjs`. The guard fails the build if `dist/` has the dev debug API, source maps, Vite dev client code, external URLs, local addresses or missing files. `dist/` holds 15 plain files, 253.5 kB total.
- **Fast load.** HTML, JS, CSS and text assets are about 25 kB gzipped in total; the nine sounds are 175 kB. Local preview: about 40 ms DOMContentLoaded and 41 ms load. Real network load time is not measured yet.
- **Offline cache.** `public/sw.js` caches the page, hashed assets, manifest, favicon and all nine sounds after the first visit. The page is network first and falls back to the cache; assets are cache first. Checked in the browser: after one visit, the game reloads, starts a raid, plays cached sounds and pauses with the network off. If service workers are blocked, the game runs without the cache.
- **Movement fix from the capture run.** Sliding along a wall and turning no longer snaps Nib to the far corner of the wall (`moveCircleWithWalls` used exact contact as a hit). Covered by a regression test in `tests/game.test.ts`.
- **No external requests, no ads, no accounts, no tracking.** All files are local. Best score and mute are saved in localStorage with try/catch, so incognito or blocked storage still plays.
- **In-game name, description and controls page.** The CONTROLS card opens from the title card and the pause card. It shows the Rot Raid name, a one-line description, the control list for the device (keyboard or touch), the goal and the privacy line. BACK, Esc or P closes it; closing from pause keeps the run paused.
- **16:9 layout at portal sizes.** Checked at 1440x900, 1080x607, 907x510, 800x450, 640x360 and in a real 800x450 iframe. Overlay text is at least 11 px at 800x450 and 640x360. Cards fit without scrolling at 800x450 and on the phone size; the 640x360 controls card fits too.
- **Phone and tablet support.** Landscape 844x390 touch checked: tap buttons, drag stick, pause, mute, controls card and the full-screen portrait rotate prompt. Touch controls show only when the primary pointer is coarse.
- **Portal iframe behaviour.** Wheel, arrow keys and Space do not scroll the parent page; checked in a scrollable 800x450 iframe.
- **Sounds.** Nine sound-kit MP3s, preloaded on page load, first playback only after a user tap or key. Mute button and M key work; a missing or blocked sound file stays silent without breaking the game.
- **Submission pack.** `docs/portal-submission/` has the requirements checklist, short and long descriptions, controls list, features, tags, genre, screenshot list and ad integration next steps for each portal.

## Needs a real portal account (Brian only)

- Pick Basic Launch or Full Launch on CrazyGames.
- Create the CrazyGames developer account, accept its terms, make the game page, choose the age rating, upload the build and submit for QA.
- Create the Poki for Developers account, accept the developer terms and privacy addendum, upload the build, pass content moderation and request the first playtest.
- Decide whether rewarded ads fit the game and which reward to offer.
- Upload the portal art from `store/` (screenshots, 16:9 key art, Poki 628x628 thumbnail, 512x512 icon — all ready). Still to make before Poki global release: the animated thumbnail.
- Confirm the age rating answers on each portal form (suggested: PEGI 12 / teen; cartoon slapstick, no blood).

## Not built yet (code work that needs the portal)

- CrazyGames SDK and ads: SDK script, init, gameplay start and stop events, midgame ad on retry, optional rewarded ad. Follow `docs/portal-submission/06-ad-integration.md`.
- Poki SDK and ads: SDK script, init, gameLoadingFinished, gameplay start and stop events, commercialBreak before retry or resume, optional rewardedBreak, and moving the Poki pill or HUD buttons so they do not overlap.
- Animated Poki thumbnail for global release (static square, key art, icon and screenshots are done in `store/`).
- Real device checks: a real Android phone, an iPhone, a tablet, Safari, Firefox and a Chromebook. All checks so far used headless Chromium on this PC.
- Optional polish: a hosted privacy policy (only needed if analytics or external links are added), a "best score is not saved" note when storage is blocked, and safe-area padding for notched phones.
- Portrait play is not supported; portrait phones see a rotate prompt. Poki allows landscape-only games, but portrait support would help mobile reach.

## How to check the build

```sh
cd Desktop/rot-raid
npm test                 # 33 unit tests: game logic, sounds, portal content, cache list and store art
npm run build            # type check, production build and clean-build guard
npm run preview          # serve dist/ on 127.0.0.1:4173
```

Live site: <https://fullstackslife.github.io/rot-raid/>

## Where to read more

- Portal checklist: [docs/portal-submission/01-requirements-checklist.md](docs/portal-submission/01-requirements-checklist.md)
- Descriptions: [docs/portal-submission/02-game-description.md](docs/portal-submission/02-game-description.md)
- Controls: [docs/portal-submission/03-controls.md](docs/portal-submission/03-controls.md)
- Features, tags, genre: [docs/portal-submission/04-features-tags-genre.md](docs/portal-submission/04-features-tags-genre.md)
- Screenshots and thumbnails: [docs/portal-submission/05-screenshots.md](docs/portal-submission/05-screenshots.md) and the files in `store/`
- Ad integration: [docs/portal-submission/06-ad-integration.md](docs/portal-submission/06-ad-integration.md)
