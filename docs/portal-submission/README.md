# Rot Raid portal submission pack

Status: **prepared, not submitted.** No account was created, no terms were accepted and no build was uploaded.

The upload art is ready in [`store/`](../../store/): 10 production screenshots (`store/screenshots/`), the 16:9 key image and Poki 628x628 thumbnail (`store/thumbnails/`), and the 512x512 app icon (`store/icons/`). Each file is listed with size and use in [05-screenshots.md](05-screenshots.md). Still missing: the animated Poki thumbnail for global release.

Checked on 2026-12-24 against the public developer docs. Portal rules change, so re-read the source pages before you submit.

## Files in this pack

| File | What it is for |
| --- | --- |
| [01-requirements-checklist.md](01-requirements-checklist.md) | CrazyGames and Poki requirements, with what Rot Raid meets and what it still lacks |
| [02-game-description.md](02-game-description.md) | Short and long game description, tagline and genre line |
| [03-controls.md](03-controls.md) | Full controls list for desktop and touch |
| [04-features-tags-genre.md](04-features-tags-genre.md) | Feature bullets, tags, genre and content notes |
| [05-screenshots.md](05-screenshots.md) | Final store art list: each file in `store/`, size in px, bytes, what it shows, plus the animated thumbnail note |
| [06-ad-integration.md](06-ad-integration.md) | Ad SDK next steps for each portal |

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

## Build facts (production build)

From `npm run build` on 2026-12-24:

- 15 files in `dist/`, 253.5 kB total (about 24.7 kB gzipped for HTML, JS, CSS and text files).
- Nine MP3 sounds, 175.2 kB total.
- JS 57.0 kB (17.7 kB gzip), CSS 15.3 kB (4.3 kB gzip), HTML 3.6 kB (1.3 kB gzip).
- No source maps, no dev hooks, no Vite dev client, no external URLs, no localhost addresses. `scripts/check-dist.mjs` fails the build if any of those come back.
- Local preview load: 5 ms time to first byte, 40 ms DOMContentLoaded, 41 ms load, 11 resources. This is a local loopback number, not a real network score.
