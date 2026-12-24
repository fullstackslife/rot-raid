# Rot Raid portal readiness

Checked on 2026-12-24. Nothing has been submitted. No portal account was created and no terms were accepted.

## Done in the repo

- **Clean production build.** `npm run build` runs the type check, Vite build and `scripts/check-dist.mjs`. The guard fails the build if `dist/` has the dev debug API, source maps, Vite dev client code, external URLs, local addresses or missing files. `dist/` holds 15 plain files, 253.5 kB total.
- **Fast load.** HTML, JS, CSS and text assets are about 25 kB gzipped in total; the nine sounds are 175 kB. Local preview: about 40 ms DOMContentLoaded and 41 ms load. Real network load time is not measured yet.
- **Offline cache.** `public/sw.js` caches the page, hashed assets, manifest, favicon and all nine sounds after the first visit. The page is network first and falls back to the cache; assets are cache first. Checked in the browser: after one visit, the game reloads, starts a raid, plays cached sounds and pauses with the network off. If service workers are blocked, the game runs without the cache.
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
- Capture and upload the portal thumbnails (the shot list is ready), including the Poki square thumbnail and the animated thumbnail for global release.
- Confirm the age rating answers on each portal form (suggested: PEGI 12 / teen; cartoon slapstick, no blood).

## Not built yet (code work that needs the portal)

- CrazyGames SDK and ads: SDK script, init, gameplay start and stop events, midgame ad on retry, optional rewarded ad. Follow `docs/portal-submission/06-ad-integration.md`.
- Poki SDK and ads: SDK script, init, gameLoadingFinished, gameplay start and stop events, commercialBreak before retry or resume, optional rewardedBreak, and moving the Poki pill or HUD buttons so they do not overlap.
- Portal thumbnails and store art: shot list in `docs/portal-submission/05-screenshots.md`. No final screenshots have been captured yet.
- Real device checks: a real Android phone, an iPhone, a tablet, Safari, Firefox and a Chromebook. All checks so far used headless Chromium on this PC.
- Optional polish: a hosted privacy policy (only needed if analytics or external links are added), a "best score is not saved" note when storage is blocked, and safe-area padding for notched phones.
- Portrait play is not supported; portrait phones see a rotate prompt. Poki allows landscape-only games, but portrait support would help mobile reach.

## How to check the build

```sh
cd Desktop/rot-raid
npm test                 # 27 unit tests: game logic, sounds, portal content and cache list
npm run build            # type check, production build and clean-build guard
npm run preview          # serve dist/ on 127.0.0.1:4173
```

Live site: <https://fullstackslife.github.io/rot-raid/>

## Where to read more

- Portal checklist: [docs/portal-submission/01-requirements-checklist.md](docs/portal-submission/01-requirements-checklist.md)
- Descriptions: [docs/portal-submission/02-game-description.md](docs/portal-submission/02-game-description.md)
- Controls: [docs/portal-submission/03-controls.md](docs/portal-submission/03-controls.md)
- Features, tags, genre: [docs/portal-submission/04-features-tags-genre.md](docs/portal-submission/04-features-tags-genre.md)
- Screenshots and thumbnails: [docs/portal-submission/05-screenshots.md](docs/portal-submission/05-screenshots.md)
- Ad integration: [docs/portal-submission/06-ad-integration.md](docs/portal-submission/06-ad-integration.md)
