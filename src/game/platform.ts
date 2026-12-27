/**
 * Portal adapter. One build gets one portal SDK, never both.
 * The default build (GitHub Pages) uses the no-op adapter, so it makes no external requests.
 * Portal builds set VITE_PLATFORM at build time and get the matching SDK script in index.html.
 */

export type PlatformName = 'none' | 'crazygames' | 'poki';

/** Natural break before play returns: resuming from pause, or a retry from the result card. */
export type AdReason = 'resume' | 'retry';

/** Called with true when an ad opens and false when it closes or fails. */
export type AdStateListener = (inAd: boolean) => void;

export interface Platform {
  readonly name: PlatformName;
  init(): Promise<void>;
  loadingFinished(): void;
  gameplayStart(): void;
  gameplayStop(): void;
  commercialBreak(reason: AdReason, onAdState?: AdStateListener): Promise<void>;
  rewardedBreak(onAdState?: AdStateListener): Promise<boolean>;
}

interface CrazyGamesAdCallbacks {
  adStarted?: () => void;
  adFinished?: () => void;
  adError?: (error: unknown) => void;
}

interface CrazyGamesSdk {
  init?: () => Promise<void>;
  environment?: string;
  game?: {
    gameplayStart?: () => void;
    gameplayStop?: () => void;
  };
  ad?: {
    requestAd?: (type: 'midgame' | 'rewarded', callbacks: CrazyGamesAdCallbacks) => void;
  };
}

interface PokiSdk {
  init?: () => Promise<void>;
  gameLoadingFinished?: () => void;
  gameplayStart?: () => void;
  gameplayStop?: () => void;
  commercialBreak?: () => Promise<void>;
  rewardedBreak?: () => Promise<boolean>;
}

function resolvePlatformName(): PlatformName {
  const env = import.meta.env as Record<string, unknown> | undefined;
  const value = env?.VITE_PLATFORM;
  if (value === 'crazygames' || value === 'poki') {
    return value;
  }
  return 'none';
}

/** Shared gameplay event dedupe: never send the same event twice in a row, never send before load. */
abstract class BasePlatform implements Platform {
  abstract readonly name: PlatformName;
  protected ready = false;
  private gameplayActive = false;
  private lastSent: boolean | null = null;
  private loadingSent = false;
  private loadingDelivered = false;

  abstract init(): Promise<void>;
  protected abstract sendGameplay(active: boolean): void;

  protected markReady(): void {
    this.ready = true;
    this.syncLoading();
    this.syncGameplay();
  }

  loadingFinished(): void {
    if (this.loadingSent) {
      return;
    }
    this.loadingSent = true;
    this.syncLoading();
    this.syncGameplay();
  }

  protected abstract sendLoadingFinished(): void;

  private syncLoading(): void {
    if (this.ready && this.loadingSent && !this.loadingDelivered) {
      this.loadingDelivered = true;
      this.sendLoadingFinished();
    }
  }

  gameplayStart(): void {
    this.gameplayActive = true;
    this.syncGameplay();
  }

  gameplayStop(): void {
    this.gameplayActive = false;
    this.syncGameplay();
  }

  private syncGameplay(): void {
    // Report loading first, then send the latest gameplay state exactly once.
    if (!this.ready || !this.loadingSent) {
      return;
    }
    if (this.lastSent === null && !this.gameplayActive) {
      // Do not report a stop on page load before play has ever started.
      return;
    }
    if (this.lastSent === this.gameplayActive) {
      return;
    }
    this.lastSent = this.gameplayActive;
    this.sendGameplay(this.gameplayActive);
  }

  async commercialBreak(_reason: AdReason, _onAdState?: AdStateListener): Promise<void> {
    return;
  }

  async rewardedBreak(_onAdState?: AdStateListener): Promise<boolean> {
    return false;
  }
}

class NoopPlatform extends BasePlatform {
  readonly name: PlatformName = 'none';

  async init(): Promise<void> {
    return;
  }

  protected sendLoadingFinished(): void {}
  protected sendGameplay(_active: boolean): void {}
}

class CrazyGamesPlatform extends BasePlatform {
  readonly name: PlatformName = 'crazygames';

  private getSdk(): CrazyGamesSdk | null {
    if (typeof window === 'undefined') {
      return null;
    }
    const holder = window as unknown as { CrazyGames?: { SDK?: CrazyGamesSdk } };
    return holder.CrazyGames?.SDK ?? null;
  }

  async init(): Promise<void> {
    const sdk = this.getSdk();
    if (!sdk) {
      return;
    }
    try {
      if (typeof sdk.init === 'function') {
        await sdk.init();
      }
    } catch {
      // A blocked or failing SDK must never stop the game.
      return;
    }
    // Skip SDK calls on domains where CrazyGames reports the SDK as disabled.
    if (sdk.environment === 'disabled' || !sdk.game) {
      return;
    }
    this.markReady();
  }

  protected sendLoadingFinished(): void {
    // CrazyGames uses init and gameplay events only. It has no loading-finished call.
  }

  protected sendGameplay(active: boolean): void {
    const game = this.getSdk()?.game;
    try {
      if (active) {
        game?.gameplayStart?.();
      } else {
        game?.gameplayStop?.();
      }
    } catch {
      // Analytics events are optional. The game keeps running.
    }
  }

  private requestAd(
    type: 'midgame' | 'rewarded',
    onAdState?: AdStateListener,
  ): Promise<'finished' | 'error'> {
    return new Promise((resolve) => {
      const ad = this.getSdk()?.ad;
      if (!this.ready || !ad || typeof ad.requestAd !== 'function') {
        resolve('error');
        return;
      }
      let settled = false;
      const finish = (outcome: 'finished' | 'error'): void => {
        if (settled) {
          return;
        }
        settled = true;
        onAdState?.(false);
        resolve(outcome);
      };
      try {
        ad.requestAd(type, {
          adStarted: () => {
            if (!settled) {
              onAdState?.(true);
            }
          },
          adFinished: () => {
            finish('finished');
          },
          adError: () => {
            finish('error');
          },
        });
      } catch {
        finish('error');
      }
    });
  }

  override async commercialBreak(reason: AdReason, onAdState?: AdStateListener): Promise<void> {
    // CrazyGames asks for a midgame ad only on a retry from the result card, not on pause resume.
    if (reason !== 'retry') {
      return;
    }
    await this.requestAd('midgame', onAdState);
  }

  override async rewardedBreak(onAdState?: AdStateListener): Promise<boolean> {
    // Reward only on a completed ad, never on an error.
    const outcome = await this.requestAd('rewarded', onAdState);
    return outcome === 'finished';
  }
}

class PokiPlatform extends BasePlatform {
  readonly name: PlatformName = 'poki';

  private getSdk(): PokiSdk | null {
    if (typeof window === 'undefined') {
      return null;
    }
    const holder = window as unknown as { PokiSDK?: PokiSdk };
    return holder.PokiSDK ?? null;
  }

  async init(): Promise<void> {
    const sdk = this.getSdk();
    if (!sdk) {
      return;
    }
    try {
      if (typeof sdk.init === 'function') {
        await sdk.init();
      }
    } catch {
      // Continue the game even when the SDK is blocked.
      return;
    }
    this.markReady();
  }

  protected sendLoadingFinished(): void {
    const sdk = this.getSdk();
    if (!this.ready || !sdk) {
      return;
    }
    try {
      sdk.gameLoadingFinished?.();
    } catch {
      // Loading event is optional. The game keeps running.
    }
  }

  protected sendGameplay(active: boolean): void {
    const sdk = this.getSdk();
    if (!sdk) {
      return;
    }
    try {
      if (active) {
        sdk.gameplayStart?.();
      } else {
        sdk.gameplayStop?.();
      }
    } catch {
      // Analytics events are optional. The game keeps running.
    }
  }

  override async commercialBreak(_reason: AdReason, onAdState?: AdStateListener): Promise<void> {
    const sdk = this.getSdk();
    if (!this.ready || !sdk || typeof sdk.commercialBreak !== 'function') {
      return;
    }
    onAdState?.(true);
    try {
      await sdk.commercialBreak();
    } catch {
      // Continue into play whether or not an ad was shown.
    } finally {
      onAdState?.(false);
    }
  }

  override async rewardedBreak(onAdState?: AdStateListener): Promise<boolean> {
    const sdk = this.getSdk();
    if (!this.ready || !sdk || typeof sdk.rewardedBreak !== 'function') {
      return false;
    }
    onAdState?.(true);
    try {
      return (await sdk.rewardedBreak()) === true;
    } catch {
      return false;
    } finally {
      onAdState?.(false);
    }
  }
}

export function createPlatform(name: PlatformName): Platform {
  if (name === 'crazygames') {
    return new CrazyGamesPlatform();
  }
  if (name === 'poki') {
    return new PokiPlatform();
  }
  return new NoopPlatform();
}

export const platform: Platform = createPlatform(resolvePlatformName());
