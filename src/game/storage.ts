import { STORAGE_KEYS } from './config';

function getLocalStorage(): Storage | null {
  try {
    if (typeof window === 'undefined') {
      return null;
    }
    return window.localStorage;
  } catch {
    // Incognito, blocked storage and embedded webviews can throw here.
    return null;
  }
}

/** True when the browser lets the game save progress on this device. */
export function canSave(): boolean {
  try {
    const store = getLocalStorage();
    if (!store) {
      return false;
    }
    const testKey = 'rot-raid:test:v1';
    store.setItem(testKey, '1');
    store.removeItem(testKey);
    return true;
  } catch {
    return false;
  }
}

export function parseBest(raw: string | null | undefined): number {
  if (!raw) {
    return 0;
  }
  const value = Number(raw);
  if (!Number.isFinite(value) || value <= 0) {
    return 0;
  }
  return Math.floor(value);
}

export function readBest(): number {
  try {
    return parseBest(getLocalStorage()?.getItem(STORAGE_KEYS.best));
  } catch {
    return 0;
  }
}

export function writeBest(score: number): void {
  try {
    const safe = Math.max(0, Math.floor(Number.isFinite(score) ? score : 0));
    getLocalStorage()?.setItem(STORAGE_KEYS.best, String(safe));
  } catch {
    // The run still works when saving is blocked.
  }
}

export function readMuted(): boolean {
  try {
    return getLocalStorage()?.getItem(STORAGE_KEYS.muted) === '1';
  } catch {
    return false;
  }
}

export function writeMuted(muted: boolean): void {
  try {
    getLocalStorage()?.setItem(STORAGE_KEYS.muted, muted ? '1' : '0');
  } catch {
    // Sound preference is optional.
  }
}

// ---------------------------------------------------------------------------
// Level pack progress. One record per level id with the best score. A level is
// cleared when its best score is above zero.
// ---------------------------------------------------------------------------

export interface LevelProgress {
  best: Record<string, number>;
}

let sessionProgress: LevelProgress = { best: {} };

export function emptyProgress(): LevelProgress {
  return { best: {} };
}

export function parseProgress(raw: string | null | undefined): LevelProgress {
  if (!raw) {
    return emptyProgress();
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return emptyProgress();
  }
  const best: Record<string, number> = {};
  if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
    const source = (parsed as { best?: unknown }).best;
    if (source && typeof source === 'object' && !Array.isArray(source)) {
      for (const [id, value] of Object.entries(source as Record<string, unknown>)) {
        if (typeof value === 'number' && Number.isFinite(value) && value > 0) {
          best[id] = Math.floor(value);
        }
      }
    }
  }
  return { best };
}

export function levelBest(progress: LevelProgress, levelId: string): number {
  return progress.best[levelId] ?? 0;
}

export function isLevelCleared(progress: LevelProgress, levelId: string): boolean {
  return levelBest(progress, levelId) > 0;
}

/** Level 0 is always open. Any later level opens when the level before it is cleared. */
export function isLevelUnlocked(
  levels: readonly { id: string }[],
  progress: LevelProgress,
  index: number,
): boolean {
  if (index < 0 || index >= levels.length) {
    return false;
  }
  if (index === 0) {
    return true;
  }
  return isLevelCleared(progress, levels[index - 1].id);
}

export function clearedCount(
  levels: readonly { id: string }[],
  progress: LevelProgress,
): number {
  return levels.filter((level) => isLevelCleared(progress, level.id)).length;
}

export function readProgress(storage?: Storage | null): LevelProgress {
  let saved = emptyProgress();
  try {
    const store = storage === undefined ? getLocalStorage() : storage;
    saved = parseProgress(store?.getItem(STORAGE_KEYS.levels));
  } catch {
    // Use this session's progress when browser storage is unavailable.
  }
  if (storage === undefined && typeof window !== 'undefined') {
    for (const [id, best] of Object.entries(sessionProgress.best)) {
      saved.best[id] = Math.max(saved.best[id] ?? 0, best);
    }
  }
  return saved;
}

export function writeProgress(progress: LevelProgress, storage?: Storage | null): void {
  if (storage === undefined && typeof window !== 'undefined') {
    sessionProgress = parseProgress(JSON.stringify(progress));
  }
  try {
    const store = storage === undefined ? getLocalStorage() : storage;
    store?.setItem(STORAGE_KEYS.levels, JSON.stringify(progress));
  } catch {
    // Progress remains available for this session when saving is blocked.
  }
}

export function readLevelBest(levelId: string, storage?: Storage | null): number {
  return levelBest(readProgress(storage), levelId);
}

/** Saves a finished level score when it beats the saved best. Returns the new best. */
export function writeLevelBest(
  levelId: string,
  score: number,
  storage?: Storage | null,
): number {
  const safe = Math.max(0, Math.floor(Number.isFinite(score) ? score : 0));
  const progress = readProgress(storage);
  const previous = levelBest(progress, levelId);
  if (safe > previous) {
    progress.best[levelId] = safe;
    writeProgress(progress, storage);
    return safe;
  }
  return previous;
}
