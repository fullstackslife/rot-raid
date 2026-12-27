import { afterEach, describe, expect, it, vi } from 'vitest';
import { createPlatform } from '../src/game/platform';
import { isLevelUnlocked, readProgress, writeLevelBest } from '../src/game/storage';

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('portal adapters', () => {
  it('sends Poki loading and deduplicated gameplay events after initialization', async () => {
    let finishInit!: () => void;
    const calls: string[] = [];
    vi.stubGlobal('window', {
      PokiSDK: {
        init: () => new Promise<void>((resolve) => { finishInit = resolve; }),
        gameLoadingFinished: () => calls.push('loaded'),
        gameplayStart: () => calls.push('start'),
        gameplayStop: () => calls.push('stop'),
      },
    });
    const platform = createPlatform('poki');
    const initializing = platform.init();
    platform.loadingFinished();
    platform.gameplayStart();
    expect(calls).toEqual([]);
    finishInit();
    await initializing;
    platform.loadingFinished();
    platform.gameplayStart();
    platform.gameplayStop();
    platform.gameplayStop();
    expect(calls).toEqual(['loaded', 'start', 'stop']);
  });

  it('restores ad state when a Poki break rejects', async () => {
    vi.stubGlobal('window', {
      PokiSDK: {
        init: async () => {},
        commercialBreak: async () => { throw new Error('blocked'); },
      },
    });
    const platform = createPlatform('poki');
    await platform.init();
    const states: boolean[] = [];
    await platform.commercialBreak('resume', (active) => states.push(active));
    expect(states).toEqual([true, false]);
  });

  it('requests CrazyGames ads only on retry and restores state on error', async () => {
    const states: boolean[] = [];
    const requestAd = vi.fn((_type, callbacks) => {
      callbacks.adStarted();
      callbacks.adError('adCooldown');
      callbacks.adStarted();
    });
    vi.stubGlobal('window', {
      CrazyGames: { SDK: { init: async () => {}, environment: 'local', game: {}, ad: { requestAd } } },
    });
    const platform = createPlatform('crazygames');
    await platform.init();
    await platform.commercialBreak('resume', (active) => states.push(active));
    expect(requestAd).not.toHaveBeenCalled();
    await platform.commercialBreak('retry', (active) => states.push(active));
    expect(requestAd).toHaveBeenCalledOnce();
    expect(states).toEqual([true, false]);
    expect(await platform.rewardedBreak()).toBe(false);
  });

  it('keeps play available when an SDK is missing or fails to initialize', async () => {
    vi.stubGlobal('window', { PokiSDK: { init: async () => { throw new Error('blocked'); } } });
    const platform = createPlatform('poki');
    await expect(platform.init()).resolves.toBeUndefined();
    await expect(platform.commercialBreak('retry')).resolves.toBeUndefined();
    await expect(createPlatform('crazygames').init()).resolves.toBeUndefined();
  });

  it('keeps level unlocks for the session when browser storage is blocked', () => {
    vi.stubGlobal('window', {
      get localStorage(): Storage { throw new Error('blocked'); },
    });
    const levels = [{ id: 'portal-test-1' }, { id: 'portal-test-2' }];
    expect(isLevelUnlocked(levels, readProgress(), 1)).toBe(false);
    writeLevelBest(levels[0].id, 100);
    expect(isLevelUnlocked(levels, readProgress(), 1)).toBe(true);
  });
});
