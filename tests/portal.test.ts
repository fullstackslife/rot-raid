import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { SOUND_FILES } from '../src/game/audio';
import {
  GAME_GOAL,
  GAME_NAME,
  GAME_PRIVACY_LINE,
  GAME_SHORT_DESCRIPTION,
  KEYBOARD_CONTROLS,
  TOUCH_CONTROLS,
} from '../src/game/content';

const ROOT = process.cwd();
const PUBLIC = join(ROOT, 'public');

describe('in-game name and description', () => {
  it('has a short name and a short description for portal cards', () => {
    expect(GAME_NAME).toBe('Rot Raid');
    expect(GAME_SHORT_DESCRIPTION.length).toBeGreaterThan(30);
    expect(GAME_SHORT_DESCRIPTION.length).toBeLessThanOrEqual(160);
    expect(GAME_SHORT_DESCRIPTION).toContain('Wobblet');
    expect(GAME_GOAL.length).toBeGreaterThan(30);
    expect(GAME_PRIVACY_LINE).toContain('No accounts');
  });

  it('lists keyboard and touch controls, each with move, pause and mute', () => {
    const joinRows = (rows: readonly { key: string; action: string }[]) =>
      rows.map((row) => `${row.key} ${row.action}`.toLowerCase()).join(' | ');
    for (const rows of [KEYBOARD_CONTROLS, TOUCH_CONTROLS]) {
      expect(rows.length).toBeGreaterThanOrEqual(3);
      const text = joinRows(rows);
      expect(text).toContain('move');
      expect(text).toContain('pause');
      expect(text).toContain('mute');
    }
    expect(joinRows(KEYBOARD_CONTROLS)).toContain('wasd');
    expect(joinRows(KEYBOARD_CONTROLS)).toContain('arrow');
    expect(joinRows(TOUCH_CONTROLS)).toContain('stick');
  });
});

describe('offline cache files', () => {
  const swPath = join(PUBLIC, 'sw.js');
  const sw = readFileSync(swPath, 'utf8');

  it('precaches every vendored sound', () => {
    for (const path of Object.values(SOUND_FILES)) {
      expect(sw, `${path} is not in sw.js`).toContain(`./${path}`);
    }
  });

  it('keeps the page, manifest and favicon in the precache list', () => {
    expect(sw).toContain("'./'");
    expect(sw).toContain("'./favicon.svg'");
    expect(sw).toContain("'./manifest.webmanifest'");
    expect(sw).toMatch(/const CACHE_NAME = 'rot-raid-v\d+';/);
  });

  it('ships a valid web manifest with a name and description', () => {
    const manifestPath = join(PUBLIC, 'manifest.webmanifest');
    expect(existsSync(manifestPath)).toBe(true);
    const manifest = JSON.parse(readFileSync(manifestPath, 'utf8')) as {
      name: string;
      short_name: string;
      description: string;
      display: string;
      orientation: string;
    };
    expect(manifest.name).toBe(GAME_NAME);
    expect(manifest.short_name).toBe(GAME_NAME);
    expect(manifest.description).toBe(GAME_SHORT_DESCRIPTION);
    expect(manifest.display).toBe('fullscreen');
    expect(manifest.orientation).toBe('landscape');
  });

  it('uses only relative paths in the manifest and index.html', () => {
    const manifest: { start_url: string; scope: string; icons: { src: string }[] } = JSON.parse(
      readFileSync(join(PUBLIC, 'manifest.webmanifest'), 'utf8'),
    );
    expect(manifest.start_url.startsWith('./')).toBe(true);
    expect(manifest.scope.startsWith('./')).toBe(true);
    for (const icon of manifest.icons) {
      expect(icon.src.startsWith('./')).toBe(true);
    }
  });
});
