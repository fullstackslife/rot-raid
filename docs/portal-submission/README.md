# Rot Raid portal submission pack

Status: **prepared, not submitted.** No account was created, no terms were accepted and no build was uploaded.

The upload art is ready in [`store/`](../../store/): 10 production screenshots (`store/screenshots/`), the 16:9 key image, the CrazyGames 2:3 (800x1200) and 1:1 (800x800) covers, the Poki 628x628 static thumbnail and the 1080x1080 animated Poki thumbnail (`store/thumbnails/`), the 512x512 app icon (`store/icons/`), and three preview videos (`store/videos/`: two 16:9 previews at 16.3 s and 16.6 s, plus the 1080x1620 2:3 CrazyGames portrait preview at 16.2 s, each under 3 MB). Each file is listed with size, duration and use in [05-screenshots.md](05-screenshots.md). Note: Rot Raid has no Daily Challenge mode; the second 16:9 preview shows the traps and the sound. The title card now also opens a 10-level tool-puzzle pack with ordered unlocks and per-level best scores saved on the device.

Checked on 2026-12-24 against the public developer docs. Portal rules change, so re-read the source pages before you submit.

## Files in this pack

| File | What it is for |
| --- | --- |
| [01-requirements-checklist.md](01-requirements-checklist.md) | CrazyGames and Poki requirements, with what Rot Raid meets and what it still lacks |
| [02-game-description.md](02-game-description.md) | Short and long game description, tagline and genre line |
| [03-controls.md](03-controls.md) | Full controls list for desktop and touch |
| [04-features-tags-genre.md](04-features-tags-genre.md) | Feature bullets, tags, genre and content notes |
| [05-screenshots.md](05-screenshots.md) | Final store art list: each screenshot, thumbnail, icon and preview video in `store/`, with size, bytes, duration, audio and what it shows |
| [06-ad-integration.md](06-ad-integration.md) | Ad SDK rules and what the adapter does for each portal |
| [07-portal-packages.md](07-portal-packages.md) | Portal build commands, package contents, metadata and art checklist per portal |

## Source pages

CrazyGames:

- Requirements overview: <https://docs.crazygames.com/requirements/intro>
- Technical: <https://docs.crazygames.com/requirements/technical>
- Gameplay: <https://docs.crazygames.com/requirements/gameplay>
- Ads: <https://docs.crazygames.com/requirements/ads>
- Quality: <https://docs.crazygames.com/requirements/quality>
- Launch phases: <https://docs.crazygames.com/>
- SDK intro: <https://docs.crazygames.com/sdk/intro>
- Video ads: <https://docs.crazygames.com/sdk/video-ads>
- Developer portal (account needed): <https://developer.crazygames.com/>

Poki:

- Requirements and quality: <https://developers.poki.com/guide/requirements-quality>
- Adding a game: <https://developers.poki.com/guide/adding-your-game>
- HTML5 SDK: <https://developers.poki.com/guide/sdk-html5>
- SDK overview: <https://developers.poki.com/guide/sdk-overview>
- Monetization: <https://developers.poki.com/guide/how-monetization-works>
- External resources policy: <https://developers.poki.com/guide/external-resources-policy>
- Game thumbnail: <https://developers.poki.com/guide/game-thumbnail>
- Content and player safety: <https://developers.poki.com/guide/content-player-safety>
- Poki Inspector: <https://developers.poki.com/guide/inspector> (local test tool: <https://inspector.poki.dev/>)

## Portal package files

- `portal/crazygames/submission-metadata.json` and `portal/poki/submission-metadata.json`: the dashboard fields and art file list for each portal.
- Build the upload folders with `npm run build:crazygames` (`dist-crazygames/`) and `npm run build:poki` (`dist-poki/`). Neither folder is committed. See [07-portal-packages.md](07-portal-packages.md).

## Build facts (production build)

From `npm run build` on 2026-12-24:

- 15 files in `dist/`, 269 kB total (about 28.9 kB gzipped for HTML, JS, CSS and text files).
- Nine MP3 sounds, 175.2 kB total.
- JS 70.5 kB (21.9 kB gzip), CSS 17.4 kB (4.8 kB gzip), HTML 3.6 kB (1.3 kB gzip).
- No source maps, no dev hooks, no Vite dev client, no external URLs, no localhost addresses. `scripts/check-dist.mjs` fails the build if any of those come back.
- Local preview load: 5 ms time to first byte, 40 ms DOMContentLoaded, 41 ms load, 11 resources. This is a local loopback number, not a real network score.
