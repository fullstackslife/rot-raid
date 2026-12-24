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
