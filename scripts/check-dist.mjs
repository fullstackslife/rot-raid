/**
 * Guard the production build for portal submission.
 * Fails if the build has dev hooks, source maps, external URLs or missing files.
 * Run after `vite build`: node scripts/check-dist.mjs [none|crazygames|poki]
 *   none       checks dist/ (GitHub Pages build). No external URLs allowed.
 *   crazygames checks dist-crazygames/. Only the CrazyGames SDK URL is allowed.
 *   poki       checks dist-poki/. Only the Poki SDK URL is allowed.
 */
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { extname, join, relative } from 'node:path';

const PLATFORMS = {
  none: { dir: 'dist', sdk: null },
  crazygames: { dir: 'dist-crazygames', sdk: 'https://sdk.crazygames.com/crazygames-sdk-v3.js' },
  poki: { dir: 'dist-poki', sdk: 'https://game-cdn.poki.com/scripts/v2/poki-sdk.js' },
};

const platformName = process.argv[2] ?? 'none';
const platform = PLATFORMS[platformName];
if (!platform) {
  console.error(`check-dist: unknown platform ${platformName}. Use none, crazygames or poki.`);
  process.exit(1);
}
const isPortal = platformName !== 'none';
const DIST = platform.dir;
const MB = 1024 * 1024;
const LIMITS = {
  totalBytes: 2 * MB,
  files: 60,
  loadFiles: 30,
};

const REQUIRED_FILES = [
  'index.html',
  'favicon.svg',
  'manifest.webmanifest',
  'sounds/raid/grab.mp3',
  'sounds/raid/steal.mp3',
  'sounds/raid/trap.mp3',
  'sounds/raid/hurt.mp3',
  'sounds/raid/escape.mp3',
  'sounds/raid/win.mp3',
  'sounds/raid/lose.mp3',
  'sounds/ui/click.mp3',
  'sounds/ui/confirm.mp3',
];
if (!isPortal) {
  REQUIRED_FILES.push('sw.js');
}

const TEXT_EXTENSIONS = new Set(['.html', '.js', '.mjs', '.css', '.svg', '.json', '.webmanifest', '.txt']);
const FORBIDDEN_IN_TEXT = [
  { pattern: /__rotRaid/, label: 'dev debug hook __rotRaid' },
  { pattern: /__vite|@vite\/client|vite\/client/, label: 'Vite dev client reference' },
  { pattern: /sourceMappingURL/, label: 'source map reference' },
  { pattern: /localhost|127\.0\.0\.1/, label: 'local dev address' },
];

const failures = [];

function fail(message) {
  failures.push(message);
}

function walk(dir) {
  const files = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) {
      files.push(...walk(full));
    } else if (entry.isFile()) {
      files.push(full);
    }
  }
  return files;
}

if (!existsSync(DIST)) {
  console.error(`check-dist: ${DIST}/ does not exist. Run the build first.`);
  process.exit(1);
}

const files = walk(DIST).map((file) => file.replace(/\\/g, '/'));
const relativeFiles = files.map((file) => relative(DIST, file).replace(/\\/g, '/'));

for (const required of REQUIRED_FILES) {
  if (!existsSync(join(DIST, required))) {
    fail(`missing required file: ${required}`);
  }
}

if (isPortal && existsSync(join(DIST, 'sw.js'))) {
  fail('portal build must not include sw.js');
}

const indexHtml = existsSync(join(DIST, 'index.html')) ? readFileSync(join(DIST, 'index.html'), 'utf8') : '';
for (const [name, info] of Object.entries(PLATFORMS)) {
  if (!info.sdk) {
    continue;
  }
  const present = indexHtml.includes(info.sdk);
  if (name === platformName && !present) {
    fail(`index.html: missing required SDK script ${info.sdk}`);
  }
  if (name !== platformName && present) {
    fail(`index.html: must not load the ${name} SDK`);
  }
}

let totalBytes = 0;
let gzipBytes = 0;
let loadBytes = 0;
let loadGzipBytes = 0;

for (const rel of relativeFiles) {
  const full = join(DIST, rel);
  const stat = statSync(full);
  totalBytes += stat.size;
  const ext = extname(rel).toLowerCase();
  const isSound = ext === '.mp3';

  if (ext === '.map') {
    fail(`source map found in ${DIST}: ${rel}`);
  }

  if (TEXT_EXTENSIONS.has(ext)) {
    const text = readFileSync(full, 'utf8');
    for (const rule of FORBIDDEN_IN_TEXT) {
      if (rule.pattern.test(text)) {
        fail(`${rel}: contains ${rule.label}`);
      }
    }
    // External URLs are banned except the one portal SDK script allowed for this build.
    const urls = text.match(/https?:\/\/[^\s"'<>)]+/g) ?? [];
    for (const url of urls) {
      // SVG files carry the W3C namespace string, which is not a network request.
      if (url.startsWith('http://www.w3.org/') || url.startsWith('https://www.w3.org/')) {
        continue;
      }
      if (platform.sdk && url.startsWith(platform.sdk)) {
        continue;
      }
      fail(`${rel}: contains external URL ${url}`);
    }
    gzipBytes += gzipSync(text, { level: 9 }).length;
    if (!isSound) {
      loadBytes += stat.size;
      loadGzipBytes += gzipSync(text, { level: 9 }).length;
    }
  } else if (!isSound) {
    // Small binary files like the favicon are counted in the full total.
    gzipBytes += stat.size;
  }
}

if (files.length > LIMITS.files) {
  fail(`too many files in ${DIST}: ${files.length} (limit ${LIMITS.files})`);
}
if (totalBytes > LIMITS.totalBytes) {
  fail(`${DIST} is too large: ${(totalBytes / MB).toFixed(2)} MB (limit 2 MB)`);
}

const soundFiles = relativeFiles.filter((rel) => rel.endsWith('.mp3'));
if (soundFiles.length !== 9) {
  fail(`expected 9 sound files, found ${soundFiles.length}`);
}

const buildAssetFiles = relativeFiles.filter((rel) => rel.startsWith('assets/'));
console.log(`check-dist summary (${platformName}, ${DIST}/)`);
console.log(`  files: ${files.length} (limit ${LIMITS.files})`);
console.log(`  total size: ${(totalBytes / 1024).toFixed(1)} kB (${(gzipBytes / 1024).toFixed(1)} kB gzipped)`);
console.log(`  first-load text assets: ${(loadBytes / 1024).toFixed(1)} kB (${(loadGzipBytes / 1024).toFixed(1)} kB gzipped)`);
console.log(`  build assets: ${buildAssetFiles.join(', ') || '(none)'}`);
console.log(`  sounds: ${soundFiles.length} MP3 files, ${(soundFiles.reduce((sum, rel) => sum + statSync(join(DIST, rel)).size, 0) / 1024).toFixed(1)} kB`);

if (failures.length > 0) {
  console.error(`\ncheck-dist FAILED with ${failures.length} problem(s):`);
  for (const failure of failures) {
    console.error(`  - ${failure}`);
  }
  process.exit(1);
}

console.log(
  platform.sdk
    ? `check-dist passed: clean ${platformName} build, one allowed SDK URL, no dev hooks, no source maps.`
    : 'check-dist passed: clean build, no dev hooks, no source maps, no external URLs.',
);
