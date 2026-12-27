import './styles.css';
import { Sound } from './game/audio';
import { PHYSICS } from './game/config';
import {
  GAME_GOAL,
  GAME_NAME,
  GAME_PRIVACY_LINE,
  GAME_SHORT_DESCRIPTION,
  KEYBOARD_CONTROLS,
  TOUCH_CONTROLS,
} from './game/content';
import { RotRaidGame, type GameSnapshot } from './game/engine';
import { InputController } from './game/input';
import { GRISTLES_GRUB_VAULT, PACK_LEVELS } from './game/levels';
import { platform, type AdReason } from './game/platform';
import { formatScore } from './game/scoring';
import {
  canSave,
  clearedCount,
  isLevelUnlocked,
  levelBest,
  readBest,
  readMuted,
  readProgress,
  writeMuted,
} from './game/storage';
import type { GamePhase, HitSource, RunResult } from './game/types';

function requireElement<T extends Element>(selector: string): T {
  const element = document.querySelector<T>(selector);
  if (!element) {
    throw new Error(`Missing required element: ${selector}`);
  }
  return element;
}

const app = requireElement<HTMLDivElement>('#app');
const stage = requireElement<HTMLElement>('#stage');
const canvas = requireElement<HTMLCanvasElement>('#game');
const overlay = requireElement<HTMLDivElement>('#overlay');
const stickZone = requireElement<HTMLDivElement>('#stick-zone');
const stickKnob = requireElement<HTMLDivElement>('#stick-knob');
const muteBtn = requireElement<HTMLButtonElement>('#mute-btn');
const pauseBtn = requireElement<HTMLButtonElement>('#pause-btn');
const liveStatus = requireElement<HTMLDivElement>('#live-status');

const sound = new Sound(readMuted());
sound.preload();
const input = new InputController(stickZone, stickKnob);
let game: RotRaidGame;

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function titleMarkup(best: number, saving: boolean): string {
  const cleared = clearedCount(PACK_LEVELS, readProgress());
  return `
    <section class="overlay-card title-card" aria-labelledby="game-title">
      <div class="mascot" aria-hidden="true">
        <span class="mascot-tuft"></span>
        <span class="mascot-body"><i class="mascot-eye"></i></span>
      </div>
      <div class="eyebrow"><span class="eyebrow-dot"></span> Original heist game <span class="eyebrow-sep">•</span> 60 seconds</div>
      <h1 class="logo" id="game-title" aria-label="Rot Raid"><span>ROT</span><span class="logo-accent">RAID</span></h1>
      <p class="tagline">Grab <strong>Wobblet</strong> from Gristle's Grub Vault. Dodge three traps. Escape.</p>
      <div class="steps" aria-label="How to play">
        <div class="step">
          <span class="step-num teal">1</span>
          <span><strong>Move</strong> with the stick or WASD / arrow keys.</span>
        </div>
        <div class="step">
          <span class="step-num pink">2</span>
          <span><strong>Dodge the traps</strong> and touch Wobblet to steal it.</span>
        </div>
        <div class="step">
          <span class="step-num lime">3</span>
          <span><strong>Run for the EXIT.</strong> Slip through the Chomp Gate while it is open.</span>
        </div>
      </div>
      <div class="cta-row">
        <button class="btn-primary" type="button" data-action="start">
          <span>RAID!</span><span class="btn-arrow" aria-hidden="true">▶</span>
        </button>
        <div class="meta-stack">
          <span class="best-pill">BEST <strong>${formatScore(best)}</strong></span>
          <span class="key-hint">or press Enter</span>
          ${saving ? '' : '<span class="key-hint">Saving is off in this browser. Scores and level progress will not be kept.</span>'}
        </div>
        <button class="btn-secondary btn-levels" type="button" data-action="levels">
          LEVELS <span class="btn-count">${cleared}/${PACK_LEVELS.length}</span>
        </button>
        <button class="btn-secondary" type="button" data-action="controls">CONTROLS</button>
      </div>
    </section>
  `;
}

function levelsMarkup(): string {
  const progress = readProgress();
  const cleared = clearedCount(PACK_LEVELS, progress);
  const rows = PACK_LEVELS.map((level, index) => {
    const unlocked = isLevelUnlocked(PACK_LEVELS, progress, index);
    const best = levelBest(progress, level.id);
    const state = best > 0 ? 'cleared' : unlocked ? 'open' : 'locked';
    const badge = state === 'cleared' ? `✓ ${formatScore(best)}` : state === 'open' ? 'PLAY ▶' : 'LOCKED';
    return `
      <button class="level-btn is-${state}" type="button" data-action="level" data-level="${index}" ${unlocked ? '' : 'disabled'}>
        <span class="level-num">${index + 1}</span>
        <span class="level-line"><strong class="level-name">${escapeHtml(level.name)}</strong> <span class="level-sep">-</span> <span class="level-idea">${escapeHtml(level.idea)}</span></span>
        <span class="level-state">${badge}</span>
      </button>`;
  }).join('');
  return `
    <section class="overlay-card levels-card" aria-labelledby="levels-title">
      <div class="eyebrow"><span class="eyebrow-dot"></span> Level pack <span class="eyebrow-sep">•</span> ${cleared}/${PACK_LEVELS.length} cleared</div>
      <h2 class="controls-heading" id="levels-title">LEVELS</h2>
      <p class="levels-desc">Each level teaches one trick. Clear a level to open the next one. Cleared levels can be replayed for a better best.</p>
      <div class="level-grid">${rows}</div>
      <div class="cta-row centered">
        <button class="btn-secondary" type="button" data-action="back">BACK</button>
        <span class="key-hint">or press Esc</span>
      </div>
    </section>
  `;
}

function pauseMarkup(): string {
  return `
    <section class="overlay-card pause-card" aria-labelledby="pause-title">
      <div class="eyebrow"><span class="eyebrow-dot"></span> Take a breath</div>
      <h2 class="result-title small" id="pause-title">PAUSED</h2>
      <p class="result-sub">${mode === 'pack' && packIndex >= 0 ? `Level ${packIndex + 1}/${PACK_LEVELS.length} · ${escapeHtml(PACK_LEVELS[packIndex].name)}` : 'The traps will wait. Probably.'}</p>
      <div class="cta-row centered">
        <button class="btn-primary" type="button" data-action="resume">
          <span>RESUME</span><span class="btn-arrow" aria-hidden="true">▶</span>
        </button>
        <div class="meta-stack">
          <span class="key-hint">or press P / Esc</span>
        </div>
        <button class="btn-secondary" type="button" data-action="controls">CONTROLS</button>
      </div>
    </section>
  `;
}

function controlRows(rows: readonly { key: string; action: string }[]): string {
  return rows
    .map(
      (row) =>
        `<li><span class="key-pill">${escapeHtml(row.key)}</span><span>${escapeHtml(row.action)}</span></li>`,
    )
    .join('');
}

function controlsMarkup(): string {
  return `
    <section class="overlay-card controls-card" aria-labelledby="controls-title">
      <div class="eyebrow"><span class="eyebrow-dot"></span> ${escapeHtml(GAME_NAME)} <span class="eyebrow-sep">•</span> How to play</div>
      <h2 class="controls-heading" id="controls-title">CONTROLS</h2>
      <p class="controls-desc">${escapeHtml(GAME_SHORT_DESCRIPTION)}</p>
      <div class="controls-grid">
        <div class="controls-col controls-keyboard">
          <h3>Keyboard</h3>
          <ul>${controlRows(KEYBOARD_CONTROLS)}</ul>
        </div>
        <div class="controls-col controls-touch">
          <h3>Touch</h3>
          <ul>${controlRows(TOUCH_CONTROLS)}</ul>
        </div>
      </div>
      <p class="controls-goal"><strong>Goal:</strong> ${escapeHtml(GAME_GOAL)}</p>
      <p class="controls-privacy">${escapeHtml(platform.name === 'none' ? GAME_PRIVACY_LINE : 'Your best score stays on this device. The portal may collect data.')} Turn your phone sideways to play.</p>
      <div class="cta-row centered">
        <button class="btn-secondary" type="button" data-action="back">BACK</button>
        <span class="key-hint">or press Esc</span>
      </div>
    </section>
  `;
}

function lossTip(result: RunResult): string {
  switch (result.source) {
    case 'time':
      return 'Tip: a clean run takes about 12 seconds. Grab Wobblet first, then go straight for the Chomp Gate.';
    case 'gate':
      return 'Tip: the Chomp Gate flashes a yellow "!" just before the jaws snap shut.';
    case 'whirlvine':
      return 'Tip: cross the Whirlvine ring while the arm is resting at the left.';
    case 'geyser':
      return 'Tip: purple bubbles mean the Gloop Geyser is about to blow.';
    default:
      return 'Tip: every trap shows a warning color before it strikes.';
  }
}

function winMarkup(result: RunResult): string {
  const breakdown = result.breakdown ?? { loot: 0, escape: 0, time: 0, hearts: 0, total: result.score };
  const secondsLeft = Math.max(0, Math.ceil(result.timeLeft));
  const isPack = mode === 'pack' && packIndex >= 0;
  const hasNext = isPack && packIndex + 1 < PACK_LEVELS.length;
  const eyebrow = isPack ? `Level ${packIndex + 1}/${PACK_LEVELS.length} cleared` : 'Heist complete';
  const packActions = hasNext
    ? `<button class="btn-primary lime" type="button" data-action="next">
          <span>NEXT LEVEL</span><span class="btn-arrow" aria-hidden="true">▶</span>
        </button>
        <button class="btn-secondary" type="button" data-action="levels">LEVELS</button>`
    : `<button class="btn-primary lime" type="button" data-action="level" data-level="${packIndex}">
          <span>REPLAY</span><span class="btn-arrow" aria-hidden="true">↻</span>
        </button>
        <button class="btn-secondary" type="button" data-action="levels">LEVELS</button>`;
  return `
    <section class="overlay-card result-card win" aria-labelledby="result-title">
      <div class="eyebrow"><span class="eyebrow-dot"></span> ${eyebrow}</div>
      <h2 class="result-title" id="result-title">ESCAPED!</h2>
      <p class="result-sub">Wobblet is safe. Gristle's vault is lighter.</p>
      ${result.newBest ? '<div class="new-best">NEW BEST!</div>' : ''}
      <div class="score-total">
        <span>SCORE</span>
        <strong>${formatScore(result.score)}</strong>
      </div>
      <div class="breakdown" aria-label="Score breakdown">
        <div><span>Wobblet stolen</span><span>+${formatScore(breakdown.loot)}</span></div>
        <div><span>Clean escape</span><span>+${formatScore(breakdown.escape)}</span></div>
        <div><span>Time bonus <small>${secondsLeft}s left</small></span><span>+${formatScore(breakdown.time)}</span></div>
        <div><span>Hearts left <small>${result.hearts}/${PHYSICS.maxHearts}</small></span><span>+${formatScore(breakdown.hearts)}</span></div>
      </div>
      <div class="cta-row centered">
        ${
          isPack
            ? packActions
            : `<button class="btn-primary lime" type="button" data-action="start">
          <span>RAID AGAIN</span><span class="btn-arrow" aria-hidden="true">↻</span>
        </button>`
        }
        <div class="meta-stack">
          <span class="best-pill">BEST <strong>${formatScore(result.best)}</strong></span>
          <span class="key-hint">or press R</span>
        </div>
      </div>
    </section>
  `;
}

function lossMarkup(result: RunResult): string {
  return `
    <section class="overlay-card result-card lose" aria-labelledby="result-title">
      <div class="eyebrow"><span class="eyebrow-dot"></span> Heist failed</div>
      <h2 class="result-title" id="result-title">BUSTED!</h2>
      <p class="result-sub">${escapeHtml(result.causeText)}</p>
      <div class="try-tip">${escapeHtml(lossTip(result))}</div>
      <div class="cta-row centered">
        <button class="btn-primary" type="button" data-action="start">
          <span>TRY AGAIN</span><span class="btn-arrow" aria-hidden="true">↻</span>
        </button>
        <div class="meta-stack">
          <span class="best-pill">BEST <strong>${formatScore(result.best)}</strong></span>
          <span class="key-hint">or press R</span>
        </div>
        ${mode === 'pack' ? '<button class="btn-secondary" type="button" data-action="levels">LEVELS</button>' : ''}
      </div>
    </section>
  `;
}

type SubScreen = { kind: 'controls'; back: 'title' | 'paused' } | { kind: 'levels' } | null;
let subScreen: SubScreen = null;
let mode: 'classic' | 'pack' = 'classic';
let packIndex = -1;

function paintOverlay(phase: string, markup: string): void {
  overlay.classList.add('is-visible');
  overlay.setAttribute('aria-hidden', 'false');
  overlay.dataset.phase = phase;
  overlay.innerHTML = markup;

  const first = overlay.querySelector<HTMLButtonElement>('.overlay-card button');
  if (first) {
    requestAnimationFrame(() => {
      if (overlay.contains(first)) {
        first.focus({ preventScroll: true });
      }
    });
  }
}

function renderOverlay(phase: GamePhase, result: RunResult | null): void {
  if (phase === 'playing') {
    overlay.classList.remove('is-visible');
    overlay.setAttribute('aria-hidden', 'true');
    overlay.innerHTML = '';
    return;
  }

  if (subScreen?.kind === 'controls') {
    paintOverlay('controls', controlsMarkup());
    return;
  }
  if (subScreen?.kind === 'levels') {
    paintOverlay('levels', levelsMarkup());
    return;
  }

  let markup = '';
  if (phase === 'title') {
    markup = titleMarkup(readBest(), canSave());
  } else if (phase === 'paused') {
    markup = pauseMarkup();
  } else if (phase === 'won' && result) {
    markup = winMarkup(result);
  } else if (phase === 'lost' && result) {
    markup = lossMarkup(result);
  }

  paintOverlay(phase, markup);
}

function openControls(): void {
  if (game.phase !== 'title' && game.phase !== 'paused') {
    return;
  }
  subScreen = { kind: 'controls', back: game.phase };
  paintOverlay('controls', controlsMarkup());
  liveStatus.textContent = 'Controls page.';
}

function openLevels(): void {
  if (game.phase !== 'title' && game.phase !== 'won' && game.phase !== 'lost') {
    return;
  }
  subScreen = { kind: 'levels' };
  paintOverlay('levels', levelsMarkup());
  liveStatus.textContent = 'Level select.';
}

function closeSubScreen(): void {
  if (subScreen === null) {
    return;
  }
  const closing = subScreen;
  subScreen = null;
  if (closing.kind === 'controls') {
    renderOverlay(closing.back, null);
  } else {
    renderOverlay(game.phase === 'playing' ? 'title' : game.phase, game.result);
  }
}

function startClassic(): void {
  mode = 'classic';
  packIndex = -1;
  subScreen = null;
  game.setLevel(GRISTLES_GRUB_VAULT, '');
  game.startRun();
}

function startPack(index: number): void {
  if (!isLevelUnlocked(PACK_LEVELS, readProgress(), index)) {
    return;
  }
  mode = 'pack';
  packIndex = index;
  subScreen = null;
  game.setLevel(PACK_LEVELS[index], `LEVEL ${index + 1}/${PACK_LEVELS.length}`);
  game.startRun();
}

/** Retry or replay: classic raid or the current pack level. */
function startCurrent(): void {
  if (mode === 'pack' && packIndex >= 0) {
    startPack(packIndex);
  } else {
    startClassic();
  }
}

function nextLevel(): void {
  if (mode === 'pack' && packIndex + 1 < PACK_LEVELS.length) {
    startPack(packIndex + 1);
  }
}

function handlePhaseChange(phase: GamePhase, result: RunResult | null): void {
  if (phase === 'playing') {
    subScreen = null;
    platform.gameplayStart();
  } else if (phase === 'paused' || phase === 'won' || phase === 'lost') {
    platform.gameplayStop();
  }
  app.dataset.phase = phase;
  renderOverlay(phase, result);
}

game = new RotRaidGame(canvas, input, sound, {
  onPhaseChange: handlePhaseChange,
  onAnnounce: (message) => {
    liveStatus.textContent = message;
  },
});

// ---------------------------------------------------------------------------
// Portal ads: mute, block input, and continue into play when the break ends
// ---------------------------------------------------------------------------

let adActive = false;

async function runCommercialBreak(reason: AdReason): Promise<void> {
  if (adActive) {
    return;
  }
  adActive = true;
  try {
    await platform.commercialBreak(reason, (inAd) => {
      sound.setAdMuted(inAd);
    });
  } finally {
    sound.setAdMuted(false);
    adActive = false;
  }
}

/** Start a raid or level. A start from the result card is a natural break for a midroll ad. */
function startAfterBreak(start: () => void): void {
  const fromResult = game.phase === 'won' || game.phase === 'lost';
  if (!fromResult) {
    start();
    return;
  }
  void (async () => {
    await runCommercialBreak('retry');
    input.clear();
    start();
    if (document.hidden) {
      game.pause();
    }
  })();
}

function beginClassic(): void {
  startAfterBreak(startClassic);
}

function beginPack(index: number): void {
  if (!isLevelUnlocked(PACK_LEVELS, readProgress(), index)) {
    return;
  }
  startAfterBreak(() => startPack(index));
}

function beginCurrent(): void {
  startAfterBreak(startCurrent);
}

function beginNext(): void {
  startAfterBreak(nextLevel);
}

function requestResume(): void {
  if (game.phase !== 'paused') {
    return;
  }
  sound.unlock();
  void (async () => {
    await runCommercialBreak('resume');
    input.clear();
    if (game.phase === 'paused' && !document.hidden) {
      sound.ui();
      game.resume();
    }
  })();
}

// ---------------------------------------------------------------------------
// Sound and pause controls
// ---------------------------------------------------------------------------

function syncMuteButton(): void {
  const muted = sound.muted;
  muteBtn.dataset.muted = String(muted);
  muteBtn.setAttribute('aria-label', muted ? 'Unmute sound' : 'Mute sound');
  muteBtn.title = muted ? 'Unmute (M)' : 'Mute (M)';
}

function toggleMute(): void {
  if (adActive) {
    return;
  }
  sound.unlock();
  const next = !sound.muted;
  sound.setMuted(next);
  writeMuted(next);
  if (!next) {
    sound.ui();
  }
  syncMuteButton();
}

muteBtn.addEventListener('click', () => {
  if (adActive) {
    return;
  }
  toggleMute();
});
pauseBtn.addEventListener('click', () => {
  if (adActive) {
    return;
  }
  sound.unlock();
  if (game.phase === 'playing') {
    game.pause();
  } else if (game.phase === 'paused') {
    requestResume();
  }
});

overlay.addEventListener('click', (event) => {
  const button = (event.target as HTMLElement | null)?.closest<HTMLButtonElement>('button[data-action]');
  if (!button || adActive) {
    return;
  }
  sound.unlock();
  const action = button.dataset.action;
  if (action === 'controls') {
    sound.ui();
    openControls();
  } else if (action === 'levels') {
    sound.ui();
    openLevels();
  } else if (action === 'back') {
    sound.ui();
    closeSubScreen();
  } else if (action === 'level') {
    const index = Number(button.dataset.level);
    if (Number.isInteger(index)) {
      beginPack(index);
    }
  } else if (action === 'next') {
    beginNext();
  } else if (action === 'start') {
    // startRun plays the confirm sound itself.
    if (game.phase === 'title') {
      beginClassic();
    } else {
      beginCurrent();
    }
  } else if (action === 'resume') {
    requestResume();
  }
});

window.addEventListener('keydown', (event) => {
  if (event.repeat || event.ctrlKey || event.metaKey || event.altKey) {
    return;
  }
  const code = event.code;
  const target = event.target;
  const onButton = target instanceof Element && Boolean(target.closest('button'));

  // Stop arrow keys and Space from scrolling a portal page around the game.
  if (code === 'ArrowUp' || code === 'ArrowDown' || code === 'ArrowLeft' || code === 'ArrowRight') {
    event.preventDefault();
  } else if (code === 'Space' && !onButton) {
    event.preventDefault();
  }

  // Keys do nothing while a portal ad is open.
  if (adActive) {
    return;
  }

  if (code === 'KeyM') {
    event.preventDefault();
    toggleMute();
    return;
  }

  // Let a focused button handle Enter/Space itself, so one key press is one action.
  if (onButton && (code === 'Enter' || code === 'Space')) {
    return;
  }

  if (subScreen !== null) {
    if (subScreen.kind === 'controls' && (code === 'Escape' || code === 'KeyP' || code === 'Enter' || code === 'Space')) {
      event.preventDefault();
      sound.unlock();
      sound.ui();
      closeSubScreen();
    } else if (subScreen.kind === 'levels' && code === 'Escape') {
      event.preventDefault();
      sound.unlock();
      sound.ui();
      closeSubScreen();
    }
    return;
  }

  if (code === 'KeyP' || code === 'Escape') {
    if (game.phase === 'playing') {
      event.preventDefault();
      game.pause();
    } else if (game.phase === 'paused') {
      event.preventDefault();
      requestResume();
    }
    return;
  }

  if (code === 'Enter' || code === 'Space') {
    if (game.phase === 'title' || game.phase === 'won' || game.phase === 'lost') {
      event.preventDefault();
      sound.unlock();
      if (game.phase === 'title') {
        beginClassic();
      } else {
        beginCurrent();
      }
    } else if (game.phase === 'paused') {
      event.preventDefault();
      requestResume();
    }
    return;
  }

  if (code === 'KeyR' && (game.phase === 'won' || game.phase === 'lost')) {
    sound.unlock();
    beginCurrent();
  }
});

document.addEventListener('visibilitychange', () => {
  if (document.hidden && game.phase === 'playing') {
    game.pause();
  }
});

// ---------------------------------------------------------------------------
// Responsive 16:9 stage
// ---------------------------------------------------------------------------

function updateLayout(): void {
  const viewportWidth = window.innerWidth;
  const viewportHeight = window.innerHeight;
  // Portal guidance says not to rely on touch detection: a touch laptop still has a
  // fine primary pointer, so it keeps keyboard controls and hides the stick.
  const coarsePointer = window.matchMedia('(pointer: coarse)').matches;
  const hasTouch = coarsePointer;
  const portraitPhone = hasTouch && viewportHeight > viewportWidth * 1.05;

  document.body.classList.toggle('has-touch', hasTouch);
  app.classList.toggle('rotated', portraitPhone);

  const width = Math.max(320, Math.floor(Math.min(viewportWidth, (viewportHeight * 16) / 9)));
  const height = Math.floor((width * 9) / 16);

  stage.style.width = `${width}px`;
  stage.style.height = `${height}px`;
  stage.style.setProperty('--u', `${width / 1280}px`);

  const framed = width < viewportWidth - 10 || height < viewportHeight - 10;
  stage.style.setProperty('--radius', framed ? '18px' : '0px');
}

window.addEventListener('resize', updateLayout);
window.addEventListener('orientationchange', () => {
  updateLayout();
  window.setTimeout(updateLayout, 120);
});
window.visualViewport?.addEventListener('resize', updateLayout);

// Keep wheel input from scrolling a portal page around the game.
window.addEventListener(
  'wheel',
  (event) => {
    if (!event.ctrlKey) {
      event.preventDefault();
    }
  },
  { passive: false },
);

// Offline cache: plain service worker, registered only in the production web build.
// Portal builds run on the portal page, so they never register a service worker.
if (import.meta.env.PROD && platform.name === 'none' && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register(new URL('sw.js', document.baseURI).href).catch(() => {
      // Offline cache is optional. The game runs without it.
    });
  });
}

if (platform.name !== 'none') {
  document.body.classList.add(`platform-${platform.name}`);
}

syncMuteButton();
updateLayout();
app.dataset.phase = 'title';
renderOverlay('title', null);

// Portal SDK init. Loading is reported once after init and page load, then queued events flush.
let loadingReported = false;
function reportLoadingFinished(): void {
  if (loadingReported) {
    return;
  }
  loadingReported = true;
  platform.loadingFinished();
}
void platform.init().finally(() => {
  const schedule = (): void => {
    window.setTimeout(reportLoadingFinished, 250);
  };
  if (document.readyState === 'complete') {
    schedule();
  } else {
    window.addEventListener('load', schedule, { once: true });
  }
});

// Development-only hooks for automated browser tests. Removed from production.
if (import.meta.env.DEV) {
  const debugApi = {
    start: (): void => game.startRun(),
    openLevels: (): void => openLevels(),
    startLevel: (index: number): void => startPack(index),
    snapshot: (): GameSnapshot => game.getSnapshot(),
    teleport: (x: number, y: number): void => game.debugTeleport(x, y),
    setTimeLeft: (seconds: number): void => game.debugSetTimeLeft(seconds),
    hurt: (source?: HitSource): void => game.debugHurtPlayer(source),
    pause: (): void => game.pause(),
    resume: (): void => game.resume(),
  };
  (window as unknown as { __rotRaid?: typeof debugApi }).__rotRaid = debugApi;
}
