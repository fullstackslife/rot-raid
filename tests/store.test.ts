import { existsSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const ROOT = process.cwd();
const STORE = join(ROOT, 'store');

interface ImageInfo {
  width: number;
  height: number;
  bytes: number;
}

function pngSize(file: string): { width: number; height: number } {
  const data = readFileSync(file);
  expect(data.subarray(0, 8).toString('hex')).toBe('89504e470d0a1a0a');
  return { width: data.readUInt32BE(16), height: data.readUInt32BE(20) };
}

function jpegSize(file: string): { width: number; height: number } {
  const data = readFileSync(file);
  expect(data[0]).toBe(0xff);
  expect(data[1]).toBe(0xd8);
  let offset = 2;
  while (offset + 9 < data.length) {
    if (data[offset] !== 0xff) {
      offset += 1;
      continue;
    }
    const marker = data[offset + 1];
    const length = data.readUInt16BE(offset + 2);
    const isSof =
      marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc;
    if (isSof) {
      return { height: data.readUInt16BE(offset + 5), width: data.readUInt16BE(offset + 7) };
    }
    offset += 2 + length;
  }
  throw new Error(`No SOF marker in ${file}`);
}

function imageInfo(relativePath: string): ImageInfo {
  const file = join(STORE, relativePath);
  expect(existsSync(file), `${relativePath} is missing`).toBe(true);
  const bytes = statSync(file).size;
  const size = relativePath.endsWith('.png') ? pngSize(file) : jpegSize(file);
  return { ...size, bytes };
}

const SCREENSHOTS = [
  'screenshots/01-title.png',
  'screenshots/02-base-wobblet-nook.png',
  'screenshots/03-geyser-warning.png',
  'screenshots/04-steal-wobblet.png',
  'screenshots/05-exit-run.png',
  'screenshots/06-win-result.png',
  'screenshots/07-loss-result.png',
  'screenshots/08-controls.png',
  'screenshots/09-touch-gameplay.png',
  'screenshots/10-touch-controls.png',
] as const;

const THUMBNAILS = [
  'thumbnails/key-art-1920x1080.jpg',
  'thumbnails/poki-thumbnail-628x628.png',
] as const;

const ICONS = ['icons/app-icon-512.png'] as const;

const ALL_FILES = [...SCREENSHOTS, ...THUMBNAILS, ...ICONS];

describe('portal store art', () => {
  it('ships at least six gameplay screenshots at 1280x720 (16:9)', () => {
    expect(SCREENSHOTS.length).toBeGreaterThanOrEqual(6);
    for (const path of SCREENSHOTS) {
      const info = imageInfo(path);
      expect(info.width, path).toBe(1280);
      expect(info.height, path).toBe(720);
      expect(info.width / info.height, path).toBeCloseTo(16 / 9, 3);
    }
  });

  it('ships the 16:9 key art at 1920x1080 and the Poki thumbnail at 628x628', () => {
    const key = imageInfo('thumbnails/key-art-1920x1080.jpg');
    expect(key.width).toBe(1920);
    expect(key.height).toBe(1080);
    const poki = imageInfo('thumbnails/poki-thumbnail-628x628.png');
    expect(poki.width).toBe(628);
    expect(poki.height).toBe(628);
  });

  it('ships the app icon at 512x512 PNG', () => {
    const icon = imageInfo('icons/app-icon-512.png');
    expect(icon.width).toBe(512);
    expect(icon.height).toBe(512);
  });

  it('keeps each file and the whole store folder within a sensible size', () => {
    const limits: Record<string, number> = {
      'thumbnails/key-art-1920x1080.jpg': 500 * 1024,
      'thumbnails/poki-thumbnail-628x628.png': 700 * 1024,
      'icons/app-icon-512.png': 500 * 1024,
    };
    let total = 0;
    for (const path of ALL_FILES) {
      const info = imageInfo(path);
      total += info.bytes;
      expect(info.bytes, path).toBeGreaterThan(10 * 1024);
      expect(info.bytes, path).toBeLessThanOrEqual(limits[path] ?? 600 * 1024);
    }
    expect(total).toBeLessThanOrEqual(8 * 1024 * 1024);
  });

  it('lists every store file in PORTAL-READY.md and the submission pack', () => {
    const docs = [
      readFileSync(join(ROOT, 'PORTAL-READY.md'), 'utf8'),
      readFileSync(join(ROOT, 'docs', 'portal-submission', '05-screenshots.md'), 'utf8'),
    ];
    for (const doc of docs) {
      for (const path of ALL_FILES) {
        const name = path.split('/').pop() as string;
        expect(doc, `${name} is not listed`).toContain(path);
      }
    }
  });
});
