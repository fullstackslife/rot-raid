# Ad integration

Status on 2026-12-27: the adapter and portal builds are done. `src/game/platform.ts` holds one adapter, and each portal build loads only its own SDK. The default web build stays clean with no external requests. This file keeps the portal rules and the exact behaviour of the built adapter. Build commands and checklists are in [07-portal-packages.md](07-portal-packages.md).

Sources checked on 2026-12-24:

- CrazyGames ads: <https://docs.crazygames.com/requirements/ads>
- CrazyGames SDK: <https://docs.crazygames.com/sdk/intro>
- CrazyGames video ads: <https://docs.crazygames.com/sdk/video-ads>
- CrazyGames FAQ: <https://docs.crazygames.com/faq>
- Poki SDK: <https://developers.poki.com/guide/sdk-html5>
- Poki requirements: <https://developers.poki.com/guide/requirements-quality>
- Poki monetization: <https://developers.poki.com/guide/how-monetization-works>

## Shared groundwork (do this first)

1. **Platform adapter.** Add `src/game/platform.ts` with no-op functions: `init()`, `loadingFinished()`, `gameplayStart()`, `gameplayStop()`, `commercialBreak()`, `rewardedBreak()`. In the default build (GitHub Pages) every call does nothing. Portal builds opt in with a Vite env flag such as `VITE_PLATFORM=crazygames` or `VITE_PLATFORM=poki`, and only that build gets the SDK script tag.
2. **Call sites.** Hook the existing phase changes in `src/main.ts` and `src/game/engine.ts`:
   - first start of a raid and every resume: `gameplayStart()`
   - pause, win card, lose card, visibility pause, opening controls from pause: `gameplayStop()`
   - never fire two starts or two stops in a row; track a boolean.
   - before every `gameplayStart()` that follows a natural break (retry from a result card, resume from pause, not the very first load), ask for a commercial break. The portal decides if an ad is shown.
3. **Mute and input during ads.** Add a "temporarily muted for an ad" flag to `Sound` that is separate from the saved mute setting. Mute when the ad actually starts, restore the player's mute setting when it ends, and disable pause/mute/buttons/keys while an ad is open.
4. **Rewarded ads are optional.** v1 can ship with midroll ads only. If a reward is added later, offer it as an optional extra on the win or lose card with a standard button that is equal or larger, next to or above the rewarded one, and a clear video icon. Never gate core play on an ad.
5. **Keep the clean-build guard.** `scripts/check-dist.mjs` rejects external URLs. Let the guard allow the chosen portal SDK URL only in the portal build, or keep portal builds in `dist-portal/` and run the guard only on the GitHub Pages / generic build.

## CrazyGames next steps

Decide the launch path first:

- **Basic Launch:** no CrazyGames integration is needed and ads are disabled. If you add the SDK anyway, you must still trigger `gameplayStart`, and your game must run cleanly with ads turned off. No reward buttons without effect.
- **Full Launch:** the SDK and ads are required. CrazyGames invites you after Basic Launch if metrics look good.

Integration steps for the portal build:

1. Add the SDK v3 script to the head of `index.html` before the game script: `https://sdk.crazygames.com/crazygames-sdk-v3.js`. Call `await window.CrazyGames.SDK.init()` before any other call. On non-CrazyGames domains `init()` can wait up to 7 seconds and then report `disabled`; check `SDK.environment` (`local` or `crazygames`) and skip SDK calls when it is `disabled`.
2. **Game module.** Call `SDK.game.gameplayStart()` when a raid starts or resumes, and `SDK.game.gameplayStop()` on pause, win card, lose card and visibility pause. These events feed CrazyGames metrics and the download-size measurement. Do not fire the same event twice in a row.
3. **Midgame ad.** Request `SDK.ad.requestAd('midgame', { adStarted, adFinished, adError })` at a natural break only: when the player taps RAID AGAIN or TRY AGAIN on the result card, before the next raid starts. Do not request on the pause, controls or mute buttons, and never during a run. On `adStarted`, mute game audio and block input; on `adFinished` or `adError` (including the `adCooldown` code), restore audio and continue into the next raid. CrazyGames controls ad frequency itself, so no local cooldown timer is needed.
4. **Rewarded ad (optional, later).** Only on the win or lose card. Rules: not on every loss, do not chain ads, state the reward clearly, keep a same-size alternative, reward only on `adFinished`, never on `adError`. A safe first reward: double the score shown on the win card, one time per run.
5. **Banners (optional).** Only on screens that stay open for at least 5 seconds (for example the result card), never during play, and never covering buttons on mobile.
6. **Cloud best score (Full Launch, optional).** Use the SDK `data` module to store the best score for signed-in players, with localStorage as the fallback. Account and username integration is optional.
7. **Ad blockers.** Players with ad blockers must still play normally. Do not block the game and do not add popups.
8. **Test.** Use the Preview tool in <https://developer.crazygames.com/> and the local `local` environment (`localhost` or `?useLocalSdk=true`) to see SDK logs and dummy ad overlays. Then submit through the developer portal.

## Poki next steps

1. Add the SDK script to the head of `index.html` for the Poki build: `<script src="https://game-cdn.poki.com/scripts/v2/poki-sdk.js"></script>`. Call `PokiSDK.init()` and continue the game in both `.then` and `.catch`, so a blocked SDK never stops the game.
2. **Loading event.** Call `PokiSDK.gameLoadingFinished()` once the title is usable and sounds have started preloading (window load plus a short settle, or after the preload promise). Never fire it twice.
3. **Gameplay events.** `PokiSDK.gameplayStart()` when a raid starts or resumes. `PokiSDK.gameplayStop()` on pause, win card, lose card, visibility pause and opening controls from pause. Fire each only on a real state change, never twice in a row, and never while an ad is open. Do not call `gameplayStart()` on page load.
4. **Midroll ads.** Call `PokiSDK.commercialBreak()` before `gameplayStart()` whenever the player heads back into play: resuming from pause, or tapping RAID AGAIN / TRY AGAIN on a result card. Do not call it on the first load, or when navigating to controls, mute or title. The promise resolves after the break whether or not an ad was shown; mute audio and disable input while it runs, then restore and call `gameplayStart()`.
5. **Rewarded ads (optional, later).** Use `PokiSDK.rewardedBreak()`. The same UI rules apply: standard continue button equal or larger and next to or above the reward button, video icon on the reward button, reward button not green, reward only when the promise resolves `true`, no reward on ad blockers, and no custom "ad blocked" message.
6. **No internal ad timers.** Do not build cooldowns; Poki decides ad frequency.
7. **Poki pill overlap.** The Poki pill sits at the top right by default (46x62 px on narrow screens). Rot Raid's pause and mute buttons are also top right. Either call `PokiSDK.movePill(...)` to lower the pill or shift the HUD buttons left in the Poki build, then check on a phone size.
8. **Test and submit.** Run the build through the Poki Inspector (<https://inspector.poki.dev/>) to check SDK events, mobile behaviour and load size. Then from a Poki for Developers account, upload the build, pass content moderation, and request the first playtest. Animate the thumbnail before global release.

## What only Brian can do here

- Pick Basic or Full Launch on CrazyGames.
- Create the CrazyGames developer account, accept its terms, upload, and submit for QA.
- Create the Poki for Developers account, accept the developer terms and privacy addendum, upload, and request playtests.
- Decide whether rewarded ads fit the game and which reward to offer.
- Approve any external URL (portal SDK scripts) and any hosted privacy policy if analytics are added later.
