import { SCORE_RULE } from './config';
import type { ScoreBreakdown } from './types';

export function formatClock(seconds: number): string {
  const total = Math.max(0, Math.ceil(seconds));
  const minutes = Math.floor(total / 60);
  const secs = total % 60;
  return `${minutes}:${secs.toString().padStart(2, '0')}`;
}

export function formatScore(score: number): string {
  return Math.max(0, Math.floor(score)).toLocaleString('en-US');
}

/**
 * Score is awarded only on a clean escape.
 * Time is rounded up so a 0.2s remainder still pays one full second.
 */
export function scoreEscape(secondsLeft: number, hearts: number): ScoreBreakdown {
  const wholeSeconds = Math.max(0, Math.ceil(secondsLeft));
  const wholeHearts = Math.max(0, Math.floor(hearts));
  const time = wholeSeconds * SCORE_RULE.perSecond;
  const heartScore = wholeHearts * SCORE_RULE.perHeart;
  return {
    loot: SCORE_RULE.loot,
    escape: SCORE_RULE.escape,
    time,
    hearts: heartScore,
    total: SCORE_RULE.loot + SCORE_RULE.escape + time + heartScore,
  };
}

export function isNewBest(score: number, previousBest: number): boolean {
  return score > previousBest;
}
