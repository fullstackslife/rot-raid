# Requirements checklist

Checked on 2026-12-24 against the public docs and updated on 2026-12-27 after the portal packages were built. "Met" means the build does it. "Account" means only Brian can do it on the portal. "Built" means the portal package includes it and it still needs a portal dashboard or device check.

## CrazyGames

CrazyGames has two launch steps:

- **Basic Launch:** limited audience for 7 to 21 days, Basic Implementation and Basic QA. Monetization is disabled even if the ad SDK is present.
- **Full Launch:** chosen by CrazyGames after Basic Launch metrics look good. Needs Full Implementation, including the SDK and ads, plus Full QA.

Sources: <https://docs.crazygames.com/> and <https://docs.crazygames.com/requirements/intro>.

| Requirement | Status | Notes |
| --- | --- | --- |
| HTML5 web build | Met | Static TypeScript + Canvas 2D + Vite build in `dist/`. |
| Total file size up to 250 MB, file count up to 1500 | Met | 15 files, 253.5 kB total. |
| Initial download up to 50 MB (20 MB for mobile home page); without SDK the total size is used | Met | Whole build is about 0.25 MB, including all nine sounds. |
| Relative paths only | Met | Vite `base: './'`; HTML, CSS, JS, manifest and service worker use `./` paths. |
| Time to gameplay 20 seconds or less | Met on local loopback | Local preview loads in about 40 ms. Real network time is not measured yet. |
| Runs inside an iframe at 16:9 sizes (800x450 up to 1920x1080) | Met, Chromium checked | Checked at 800x450, 907x510, 1080x607, 640x360, 1440x900, and in a real 800x450 iframe. Stage keeps 16:9. |
| Text at least 11 px at 800x450 | Met | Smallest overlay text measured 11.0 px (controls key pills) and 11.2 px (title labels) at both 800x450 and 640x360. |
| Chrome and Edge support | Met, Chromium checked | Headless Chromium only so far. Edge uses the same engine. |
| Safari support | Not checked | Needs a real Safari or iOS run. CrazyGames disables games that fail on Safari. |
| Chromebook 4 GB smooth play | Not checked | Canvas 2D is light, but it needs a real Chromebook check. |
| Keyboard and mouse on desktop | Met | WASD or arrow keys, mouse buttons, P or Esc pause, M mute, Enter or R start and retry. |
| Touch on mobile and tablets | Met, Chromium checked | Left stick and tap buttons. Shows stick on coarse pointers only, as CrazyGames asks (no `ontouchstart` or `maxTouchPoints` check). |
| Desktop plays in landscape | Met | 16:9 landscape stage on all desktop sizes checked. |
| Portrait handling | Met | Portrait phones get a full-screen "Turn your phone sideways" prompt. Set supported orientation to landscape in the submission. |
| `user-select: none` on body | Met | Set in `src/styles.css`. |
| Audio resumes after iOS interruption | Partly met | `AudioContext.resume()` runs on every tap, click and key press. Needs a real iOS check. |
| Pause with P / Esc, avoid keys that clash on the web | Met | P is the main pause key. Esc also works. Esc closes fullscreen in some browsers, so docs list P first. |
| Controls adapt to keyboard or touch | Met | Controls page shows only the keyboard list or only the touch list, based on the primary pointer. |
| No custom fullscreen button | Met | No in-game fullscreen button. |
| No external links or cross-promotion | Met | No links in the game. Controls page has text only. |
| English localization | Met | English only. |
| Onboarding is skippable and start is one click | Met | Title card shows 3 short steps and one RAID button; Enter or tap starts at once. |
| Original name, art and characters | Met | Original cast and content. Nine sounds come from the ElevenLabs library through the sound kit; see README. |
| PEGI 12, suitable for age 13+ | Likely met, confirm in form | Cartoon slapstick: a snack is stolen and traps bonk Nib. No blood, no gore, no scary themes. Age rating is picked in the portal form. |
| No cross-promotion or external ads | Met | The portal build uses only the CrazyGames SDK for ads. |
| CrazyGames SDK (optional in Basic Launch, required in Full Launch) | Built in `dist-crazygames/` | SDK v3 script, init, environment check, gameplay start and stop events. Needs the CrazyGames preview tool check. See [07-portal-packages.md](07-portal-packages.md). |
| Ads through the CrazyGames SDK only (Full Launch) | Built in `dist-crazygames/` | Midgame ad on retry from a result card. Rewarded hook exists but no reward button is shown. No other ad code. |
| User consent or privacy notice if extra personal data is collected | Check with portal | Game progress stays on the device; the portal SDK may collect data. Confirm portal consent and privacy requirements before submission. |
| Sitelock | Not done, optional | Optional. Not needed for first submission. |
| Public developer account, game page, upload, QA | Account | Only Brian can create the account, accept terms and submit. |

## Poki

Sources: <https://developers.poki.com/guide/requirements-quality>, <https://developers.poki.com/guide/adding-your-game>, <https://developers.poki.com/guide/sdk-html5>.

| Requirement | Status | Notes |
| --- | --- | --- |
| Desktop, mobile and tablet support | Met, Chromium checked | Desktop 1440x900, phone touch 844x390, iframe 800x450 and portal sizes checked. Tablet is covered by the coarse-pointer stick but needs a real tablet check. |
| 16:9 aspect ratio, scales to the canvas | Met | 1280x720 canvas scaled to the stage, which stays 16:9 at 640x360, 836x470, 1031x580 and other sizes. |
| Mobile full screen in portrait or landscape, or both | Landscape only | Landscape plays full screen. Portrait phones see a rotate prompt, not a playable layout. Poki allows landscape-only games, but strongly advises portrait support for reach and Gamebar ads. |
| With a keyboard, Esc or Space pauses and resumes | Met | Esc and P pause and resume. Space starts or resumes when no button is focused. |
| Incognito support, localStorage wrapped in try/catch | Met | All localStorage reads and writes are wrapped in `src/game/storage.ts`. The game plays when storage is blocked. |
| No external requests except portal SDK | Met | Game assets are local; the Poki build loads the Poki SDK. |
| No branding or external ads | Met | No external logos, links or ad networks. Ads use the Poki SDK. |
| No ad block prevention | Met | No ad block messages; play continues if the SDK fails. |
| Small build, load under 10 seconds | Met on local loopback | About 0.25 MB total, so it loads fast on most connections. Real network time is not measured. |
| Clean build, no dev tools or debug code | Met | Debug API exists only in Vite dev mode. `scripts/check-dist.mjs` fails the build if `__rotRaid`, source maps, Vite client code or external URLs appear. |
| Save system or tell players when progress is not saved | Met | Best score, level progress and mute are saved in localStorage. If storage is blocked, the title card warns that scores and progress will not persist; level unlocks remain available for the session. |
| Prevent the game from scrolling the portal page | Met, Chromium checked | Wheel, arrow keys and Space are blocked in game; `body` is fixed. Tested inside a scrollable 800x450 iframe: parent page did not scroll. |
| Mobile controls forced on tablets | Met | Controls depend on a coarse primary pointer, so tablets get the touch stick and touch controls list. |
| In-game privacy policy | Check with portal | The game has no external links, but the portal SDK may collect data. Confirm the current privacy requirements before submission. |
| Streamlined entry | Met | Title card with short steps, one tap or click to start, retry from the result card. |
| Visual, light onboarding | Met | Three visual numbered steps with short text. |
| Game thumbnails: static and animated | Met | Static 628x628 square (`store/thumbnails/poki-thumbnail-628x628.png`, no text, full-bleed), 16:9 key art (`store/thumbnails/key-art-1920x1080.jpg`) and the animated thumbnail (`store/thumbnails/poki-animated-thumbnail-1080x1080.mp4`: 1080x1080, 50 fps, 4.8 s, muted MP4, 574 kB, two 2.4 s seamless loops) are ready, plus 10 screenshots, a 512x512 icon, two 16:9 preview videos, the CrazyGames 2:3 portrait preview and the CrazyGames 2:3 and 1:1 covers. See [05-screenshots.md](05-screenshots.md). |
| Poki SDK: init, load finished, gameplay start and stop | Built in `dist-poki/` | SDK script, init, gameLoadingFinished once, gameplay start and stop events. Needs the Poki Inspector check. |
| Ads only through Poki SDK: commercialBreak and/or rewardedBreak, mute audio during ads | Built in `dist-poki/` | commercialBreak before retry and before pause resume. rewardedBreak hook exists but no reward button is shown. Audio mutes and input blocks while the break runs. Poki pill clear of the HUD buttons in the Poki build. |
| No internal ad timers, no messages about ad blockers | Met | The portal SDK controls ad availability. |
| Family-friendly content for all ages | Likely met, confirm in form | Cartoon heist with no blood, no real-world crime detail, no chat, no scary themes. Animated snack characters get bonked by traps. |
| Originality, not a clone, no reused IP | Met | Original name, cast and art. Sounds are licensed ElevenLabs library effects, declared in the README. |
| Localization | English only | Recommended, not required. Text is short and visual. |
| Poki for Developers account, content moderation, playtest, Inspector | Account | Only Brian can sign up, accept the developer terms, upload and request review. |

## Gaps that apply to both portals

1. Portal SDKs and midgame ads are built per portal. Rewarded ad UI is not shown because the reward is not chosen yet. Cloud best score is not added.
2. Portal art is ready in `store/` (screenshots, key art, CrazyGames 2:3 and 1:1 covers, Poki static and animated thumbnails, icon, two 16:9 preview videos and the CrazyGames 2:3 portrait preview). CrazyGames says preview videos should be silent; the traps-and-sound preview carries real game sound and can be uploaded muted if the form rejects audio (the basic-loop and portrait previews are silent). The build has no Daily Challenge mode, so the second preview covers the traps and the sound instead.
3. Not tested on a real phone, tablet, Safari or Firefox. All browser checks used headless Chromium. The portal SDK preview tools and real device checks are left for Brian.
4. Landscape only. Portrait shows a rotate prompt.
5. Best score is local only. The title card warns when saving is blocked. Cloud best score through the CrazyGames `data` module is not added.
6. Real network load time is not measured; only local loopback.
