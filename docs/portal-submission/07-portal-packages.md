# Portal packages: build, metadata and art checklist

Status: built in the repo, not submitted. No portal account was created, no terms were accepted, no build was uploaded and nothing was sent to CrazyGames or Poki.

## Build commands

| Command | Output folder | SDK in the build | Service worker |
| --- | --- | --- | --- |
| `npm run build` | `dist/` | None. No external URLs. | `sw.js` registered |
| `npm run build:crazygames` | `dist-crazygames/` | CrazyGames SDK v3 only | Not included, not registered |
| `npm run build:poki` | `dist-poki/` | Poki HTML5 SDK only | Not included, not registered |
| `npm run build:portals` | Both portal folders | Runs the CrazyGames build, then the Poki build | Not included |

Each command runs the type check, the Vite build and `scripts/check-dist.mjs`. The guard fails on dev hooks, source maps, local dev addresses, missing files, the wrong portal SDK, both SDKs together, or any other external URL. Portal builds also fail if `sw.js` is present.

The three output folders are ignored by git. Build them before upload. Upload the contents of the folder, not the folder itself.

## What the portal adapter does

`src/game/platform.ts` is the one adapter. The default build uses no-op functions. Each portal build sets `VITE_PLATFORM` through the Vite mode and gets one SDK script in the head of `index.html`.

| Event | CrazyGames build | Poki build |
| --- | --- | --- |
| Page load | `CrazyGames.SDK.init()`. If init fails or `environment` is `disabled`, all SDK calls are skipped. | `PokiSDK.init()`. The game continues in both `.then` and `.catch`. |
| Loading finished | No call. CrazyGames has no loading-finished event. | `PokiSDK.gameLoadingFinished()` once, after init and page load plus 250 ms. |
| Raid or level starts, resumes | `SDK.game.gameplayStart()` once | `PokiSDK.gameplayStart()` once |
| Pause, win card, lose card, tab hidden, pause then controls | `SDK.game.gameplayStop()` once | `PokiSDK.gameplayStop()` once |
| Resume from pause | No ad. Docs say not to request on pause. | `PokiSDK.commercialBreak()`, then resume and `gameplayStart`. |
| Retry or next level from a result card | `SDK.ad.requestAd('midgame', ...)`, then start the next raid. | `PokiSDK.commercialBreak()`, then start the next raid. |
| First start from the title card | No ad. | No ad. |
| Rewarded ad | `SDK.ad.requestAd('rewarded', ...)` hook, resolves true only on `adFinished` | `PokiSDK.rewardedBreak()` hook, resolves true only on `true` |
| While an ad runs | Game audio muted with a separate ad flag, input blocked | Game audio muted with a separate ad flag, input blocked |
| After an ad ends or errors | Player's saved mute setting returns, input works, play continues | Player's saved mute setting returns, input works, play continues |

Notes:

- Gameplay events are deduplicated. The same event is never sent twice in a row, and no stop event is sent on page load.
- No local ad timer or cooldown exists. The portal decides ad frequency.
- Players with ad blockers keep playing. There is no ad block message and no popup.
- Rewarded ads are a hook in the adapter only. No reward button is shown in the game, because the reward is not chosen yet. See `PORTAL-READY.md`.
- Poki build only: the pause and mute HUD buttons move left by 78 px at the top right to stay clear of the Poki pill (`body.platform-poki .hud-actions` in `src/styles.css`). Check this on a real phone.
- Save and load: best score, level pack progress and mute stay in localStorage behind try/catch. When storage is blocked, the title card warns that scores and progress will not persist, and level unlocks remain available for the session.

## CrazyGames package (`dist-crazygames/`)

Build: `npm run build:crazygames`. Upload the contents of `dist-crazygames/`.

The package contains `index.html` with the SDK v3 script `https://sdk.crazygames.com/crazygames-sdk-v3.js`, hashed JS and CSS under `assets/`, `favicon.svg`, `manifest.webmanifest` and the nine MP3 sounds under `sounds/`. No service worker, no source maps, no dev hooks.

Metadata for the developer dashboard (also in `portal/crazygames/submission-metadata.json`):

| Field | Value |
| --- | --- |
| Game name | Rot Raid |
| Tagline | Grab Wobblet. Dodge three traps. Escape. |
| Short description | A 60-second heist: grab Wobblet from Gristle's Grub Vault, dodge three traps and escape. Then take on 10 tool-puzzle levels that unlock in order. |
| Genre | Arcade, action-arcade, time attack |
| Players | Single player |
| Controls | WASD or arrow keys, mouse, touch stick. P or Esc pause, M mute. |
| Language | English |
| Orientation | Landscape only. Portrait phones show a rotate prompt. |
| Age rating | Suggested PEGI 12 / teen. Confirm in the form. Cartoon slapstick, no blood. |
| Full description | Use the long description in [02-game-description.md](02-game-description.md). |
| Controls field | Use [03-controls.md](03-controls.md). |
| Tags and features | Use [04-features-tags-genre.md](04-features-tags-genre.md). |

Art checklist for the CrazyGames dashboard (all files are in `store/`):

| Field | File | Size | Status |
| --- | --- | --- | --- |
| 16:9 cover | `store/thumbnails/key-art-1920x1080.jpg` | 1920x1080 | Ready |
| 2:3 cover | `store/thumbnails/crazygames-cover-portrait-800x1200.jpg` | 800x1200 | Ready |
| 1:1 cover | `store/thumbnails/crazygames-cover-square-800x800.jpg` | 800x800 | Ready |
| Icon | `store/icons/app-icon-512.png` | 512x512 | Ready |
| 16:9 preview video, silent | `store/videos/rot-raid-preview-basic-loop-1920x1080.mp4` | 16.3 s | Ready |
| 16:9 preview video, game sound | `store/videos/rot-raid-preview-traps-and-sound-1920x1080.mp4` | 16.6 s | Ready. CrazyGames asks for silent previews. Upload the basic-loop file if the form rejects sound. |
| 2:3 portrait preview video, silent | `store/videos/rot-raid-preview-portrait-2x3-1080x1620.mp4` | 16.2 s | Ready |
| Screenshots | `store/screenshots/01-title.png` to `10-touch-controls.png` | 1280x720 each | Ready. Upload at least six. |

There is no Daily Challenge mode. Do not call any preview a Daily Challenge.

## Poki package (`dist-poki/`)

Build: `npm run build:poki`. Upload the contents of `dist-poki/`.

The package contains `index.html` with the Poki SDK script `https://game-cdn.poki.com/scripts/v2/poki-sdk.js`, hashed JS and CSS under `assets/`, `favicon.svg`, `manifest.webmanifest` and the nine MP3 sounds under `sounds/`. No service worker, no source maps, no dev hooks.

Metadata for the Poki developer dashboard (also in `portal/poki/submission-metadata.json`):

| Field | Value |
| --- | --- |
| Game name | Rot Raid |
| Tagline | Grab Wobblet. Dodge three traps. Escape. |
| Short description | A 60-second heist: grab Wobblet from Gristle's Grub Vault, dodge three traps and escape. Then take on 10 tool-puzzle levels that unlock in order. |
| Genre | Arcade, action-arcade, time attack |
| Players | Single player |
| Controls | WASD or arrow keys, mouse, touch stick. P or Esc pause, M mute. |
| Language | English |
| Orientation | Landscape only. Portrait phones show a rotate prompt. Poki allows landscape-only games. |
| Rating | Suggested all ages. Confirm in the form. Cartoon slapstick, no blood. |
| Full description | Use the medium or long description in [02-game-description.md](02-game-description.md). |
| Controls field | Use [03-controls.md](03-controls.md). |
| Tags and features | Use [04-features-tags-genre.md](04-features-tags-genre.md). |

Art checklist for the Poki developer dashboard (all files are in `store/`):

| Field | File | Size | Status |
| --- | --- | --- | --- |
| Static square thumbnail | `store/thumbnails/poki-thumbnail-628x628.png` | 628x628 | Ready |
| Animated thumbnail | `store/thumbnails/poki-animated-thumbnail-1080x1080.mp4` | 1080x1080, 50 fps, 4.8 s, muted | Ready |
| 16:9 key image | `store/thumbnails/key-art-1920x1080.jpg` | 1920x1080 | Ready |
| Icon | `store/icons/app-icon-512.png` | 512x512 | Ready |
| Screenshots | `store/screenshots/01-title.png` to `10-touch-controls.png` | 1280x720 each | Ready |

## Test before upload

1. Build the portal folder and run `npm run preview` or serve the folder with any local static server. For CrazyGames, use the local SDK environment (`?useLocalSdk=true`) to see SDK logs and dummy ad overlays. The preview for `dist-crazygames` needs `vite preview --outDir dist-crazygames`.
2. For Poki, run the build through the Poki Inspector at <https://inspector.poki.dev/>. Check SDK events, the pill position on a phone size, load size and mobile controls.
3. Check the following by hand: start a raid, pause and resume, retry from a win card, retry from a lose card, next level, controls from pause, mute before and after an ad, and turning the tab away during play.
4. Check on a real phone, tablet, Safari, Firefox and a Chromebook. All browser checks in this repo so far used headless Chromium.

## Brian only (cannot be done from the repo)

CrazyGames:

1. Pick Basic Launch or Full Launch. Full Launch needs the SDK and ads, which this package includes. Basic Launch has ads turned off.
2. Create the CrazyGames developer account, accept the terms and create the game page.
3. Choose the age rating and fill the form from the metadata table above.
4. Upload the contents of `dist-crazygames/` and the art from `store/`.
5. Submit for QA and answer QA feedback.
6. Confirm the portal's privacy and consent requirements. Complete any account, signature, tax or payout details privately.
7. Decide if rewarded ads fit the game later. Pick the reward before any reward button is added.

Poki:

1. Create the Poki for Developers account, accept the developer terms and privacy addendum.
2. Create the game page, choose the rating and fill the form from the metadata table above.
3. Upload the contents of `dist-poki/` and the art from `store/`.
4. Run the Poki Inspector check and pass content moderation.
5. Request the first playtest.
6. Confirm the portal's privacy and consent requirements. Complete any account, signature, tax or payout details privately.
7. Decide if rewarded ads fit the game later. Pick the reward before any reward button is added.

## Known gaps left open

- Rewarded ad UI is not shown. The adapter hook exists, but the reward is not chosen and gameplay must not be gated on an ad.
- Cloud best score through the CrazyGames `data` module is not added. Save and load stay on localStorage.
- Sitelock is not set. It is optional on CrazyGames.
- Portrait play is not supported. Portrait phones show a rotate prompt.
- Real phone, tablet, Safari, Firefox and Chromebook checks are not done.
- The traps-and-sound preview video has sound. CrazyGames asks for silent previews, so use the silent files if the form rejects it.
- Real network load time is not measured. Only local loopback numbers exist.
