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

interface Mp4Info {
  width: number;
  height: number;
  duration: number;
  frames: number;
  fps: number;
  hasAudio: boolean;
  bytes: number;
}

/** Minimal MP4 reader: mvhd for time, tkhd for size, stts for frame count, 'mp4a' for audio. */
function mp4Info(relativePath: string): Mp4Info {
  const file = join(STORE, relativePath);
  expect(existsSync(file), `${relativePath} is missing`).toBe(true);
  const data = readFileSync(file);
  interface Box {
    type: string;
    start: number;
    end: number;
  }
  const boxes: Box[] = [];
  const scan = (start: number, end: number): void => {
    let offset = start;
    while (offset + 8 <= end) {
      let size = data.readUInt32BE(offset);
      const type = data.toString('ascii', offset + 4, offset + 8);
      let header = 8;
      if (size === 1) {
        size = Number(data.readBigUInt64BE(offset + 8));
        header = 16;
      } else if (size === 0) {
        size = end - offset;
      }
      if (size < header) break;
      boxes.push({ type, start: offset + header, end: offset + size });
      if (['moov', 'trak', 'mdia', 'minf', 'stbl'].includes(type)) {
        scan(offset + header, offset + size);
      }
      offset += size;
    }
  };
  scan(0, data.length);
  const find = (type: string) => boxes.find((box) => box.type === type);
  const mvhd = find('mvhd');
  const tkhd = find('tkhd');
  const stts = find('stts');
  expect(mvhd, `${relativePath}: no mvhd`).toBeDefined();
  expect(tkhd, `${relativePath}: no tkhd`).toBeDefined();
  expect(stts, `${relativePath}: no stts`).toBeDefined();
  if (!mvhd || !tkhd || !stts) throw new Error('unreachable');
  const version = data[mvhd.start];
  const timescale = data.readUInt32BE(mvhd.start + (version === 1 ? 20 : 12));
  const rawDuration =
    version === 1 ? Number(data.readBigUInt64BE(mvhd.start + 24)) : data.readUInt32BE(mvhd.start + 16);
  const duration = rawDuration / timescale;
  let frames = 0;
  const entries = data.readUInt32BE(stts.start + 4);
  for (let i = 0; i < entries; i += 1) {
    frames += data.readUInt32BE(stts.start + 8 + i * 8);
  }
  return {
    width: data.readUInt32BE(tkhd.end - 8) / 65536,
    height: data.readUInt32BE(tkhd.end - 4) / 65536,
    duration,
    frames,
    fps: frames / duration,
    hasAudio: data.indexOf(Buffer.from('mp4a')) !== -1,
    bytes: data.length,
  };
}

const THUMBNAILS = [
  'thumbnails/key-art-1920x1080.jpg',
  'thumbnails/poki-thumbnail-628x628.png',
  'thumbnails/poki-animated-thumbnail-1080x1080.mp4',
  'thumbnails/crazygames-cover-portrait-800x1200.jpg',
  'thumbnails/crazygames-cover-square-800x800.jpg',
] as const;

const ICONS = ['icons/app-icon-512.png'] as const;

const VIDEOS = [
  'videos/rot-raid-preview-basic-loop-1920x1080.mp4',
  'videos/rot-raid-preview-traps-and-sound-1920x1080.mp4',
] as const;

const PORTRAIT_VIDEOS = ['videos/rot-raid-preview-portrait-2x3-1080x1620.mp4'] as const;

const ALL_FILES = [...SCREENSHOTS, ...THUMBNAILS, ...ICONS, ...VIDEOS, ...PORTRAIT_VIDEOS];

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

  it('ships the animated Poki thumbnail as a 1080x1080, 50 fps, silent MP4 (two 2.4 s loops)', () => {
    const info = mp4Info('thumbnails/poki-animated-thumbnail-1080x1080.mp4');
    expect(info.width).toBe(1080);
    expect(info.height).toBe(1080);
    expect(info.fps).toBeCloseTo(50, 0);
    // A 2.4 s seamless loop played twice: loop under 3 s, video inside Poki's 4-6 s window.
    expect(info.duration).toBeCloseTo(4.8, 1);
    expect(info.frames).toBe(240);
    expect(info.hasAudio).toBe(false);
    expect(info.bytes).toBeLessThanOrEqual(2 * 1024 * 1024);
  });

  it('ships two 15-20 s preview videos at 1920x1080, under 5 MB each', () => {
    for (const path of VIDEOS) {
      const info = mp4Info(path);
      expect(info.width, path).toBe(1920);
      expect(info.height, path).toBe(1080);
      expect(info.duration, path).toBeGreaterThanOrEqual(15);
      expect(info.duration, path).toBeLessThanOrEqual(20);
      expect(info.fps, path).toBeCloseTo(30, 0);
      expect(info.bytes, path).toBeLessThanOrEqual(5 * 1024 * 1024);
    }
    // Basic loop preview is silent; the traps-and-sound preview carries the game's own sound effects.
    expect(mp4Info('videos/rot-raid-preview-basic-loop-1920x1080.mp4').hasAudio).toBe(false);
    expect(mp4Info('videos/rot-raid-preview-traps-and-sound-1920x1080.mp4').hasAudio).toBe(true);
  });

  it('ships the CrazyGames 2:3 and 1:1 covers in the key-art style (title only)', () => {
    const portrait = imageInfo('thumbnails/crazygames-cover-portrait-800x1200.jpg');
    expect(portrait.width).toBe(800);
    expect(portrait.height).toBe(1200);
    expect(portrait.width / portrait.height).toBeCloseTo(2 / 3, 3);
    expect(portrait.bytes).toBeLessThanOrEqual(500 * 1024);
    const square = imageInfo('thumbnails/crazygames-cover-square-800x800.jpg');
    expect(square.width).toBe(800);
    expect(square.height).toBe(800);
    expect(square.bytes).toBeLessThanOrEqual(500 * 1024);
  });

  it('ships the CrazyGames 2:3 portrait preview as a silent 1080x1620, 15-20 s, 30 fps MP4', () => {
    const info = mp4Info('videos/rot-raid-preview-portrait-2x3-1080x1620.mp4');
    expect(info.width).toBe(1080);
    expect(info.height).toBe(1620);
    expect(info.width / info.height).toBeCloseTo(2 / 3, 3);
    expect(info.duration).toBeGreaterThanOrEqual(15);
    expect(info.duration).toBeLessThanOrEqual(20);
    expect(info.fps).toBeCloseTo(30, 0);
    expect(info.hasAudio).toBe(false);
    expect(info.bytes).toBeLessThanOrEqual(5 * 1024 * 1024);
  });

  it('keeps each file and the whole store folder within a sensible size', () => {
    const limits: Record<string, number> = {
      'thumbnails/key-art-1920x1080.jpg': 500 * 1024,
      'thumbnails/poki-thumbnail-628x628.png': 700 * 1024,
      'thumbnails/poki-animated-thumbnail-1080x1080.mp4': 2 * 1024 * 1024,
      'icons/app-icon-512.png': 500 * 1024,
      'videos/rot-raid-preview-basic-loop-1920x1080.mp4': 5 * 1024 * 1024,
      'videos/rot-raid-preview-traps-and-sound-1920x1080.mp4': 5 * 1024 * 1024,
      'videos/rot-raid-preview-portrait-2x3-1080x1620.mp4': 5 * 1024 * 1024,
    };
    let total = 0;
    for (const path of ALL_FILES) {
      const bytes = path.endsWith('.mp4') ? mp4Info(path).bytes : imageInfo(path).bytes;
      if (!path.endsWith('.mp4')) {
        const info = imageInfo(path);
        expect(info.width, path).toBeGreaterThan(0);
      }
      total += bytes;
      expect(bytes, path).toBeGreaterThan(10 * 1024);
      expect(bytes, path).toBeLessThanOrEqual(limits[path] ?? 600 * 1024);
    }
    expect(total).toBeLessThanOrEqual(15 * 1024 * 1024);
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
