import type { KeyResult, KrCheckIn, KrCommitment, Objective, Quarter } from '../model';
import {
  ASPIRATIONAL_PASS,
  BACKFILL_WEEKS,
  BEAD_COUNT,
  COMMITTED_PASS,
  COMMITTED_WISHES_BAR,
  FREEZE_WEEK,
  OPTIMISM_GAP,
  QUARTER_WEEKS,
  SANDBAG_BAR,
  STALE_DAYS,
  STALL_DELTA,
  STALL_WEEKS,
  UNFREEZE_REASON_MIN,
  UNREALISTIC_BAR,
  VELOCITY_WEEKS,
  WATCH_RATIO,
} from './config';

export type PaceState = 'on_pace' | 'watch' | 'off_pace' | 'stalled';
export type CalibrationVerdict = 'calibrated' | 'sandbagging' | 'unrealistic' | 'commitments_are_wishes';

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

/**
 * Rule 1: Score = clamp((value - start) / (target - start), 0, 1).
 * Works for decreasing key results (e.g. start 12, target 4, value 8 -> 0.5).
 */
export function computeKrScore(startValue: number, targetValue: number, value: number): number {
  const span = targetValue - startValue;
  if (span === 0) return 0;
  return clamp((value - startValue) / span, 0, 1);
}

/**
 * Rule 1: Beads lit = round(score * 10).
 */
export function computeBeadsLit(score: number): number {
  return Math.round(clamp(score, 0, 1) * BEAD_COUNT);
}

/**
 * Rule 1: Objective score = mean of key result scores weighted by weight.
 */
export function computeObjectiveScore(items: Array<{ score: number; weight: number }>): number {
  if (items.length === 0) return 0;
  let totalWeight = 0;
  let weightedSum = 0;
  for (const item of items) {
    const w = Math.max(1, item.weight);
    totalWeight += w;
    weightedSum += clamp(item.score, 0, 1) * w;
  }
  return totalWeight === 0 ? 0 : weightedSum / totalWeight;
}

/**
 * Rule 2: Grading bars.
 */
export function passBarFor(commitment: KrCommitment): number {
  return commitment === 'aspirational' ? ASPIRATIONAL_PASS : COMMITTED_PASS;
}

export function isKrHit(score: number, commitment: KrCommitment): boolean {
  const bar = passBarFor(commitment);
  return score >= bar - 1e-9;
}

export interface TeamCalibration {
  team: string;
  aspirationalCount: number;
  aspirationalMean: number | null;
  committedCount: number;
  committedHitRate: number | null;
  verdicts: CalibrationVerdict[];
}

/**
 * Rule 2: Team calibration at close.
 */
export function evaluateTeamCalibration(
  team: string,
  krs: Array<{ commitment: KrCommitment; score: number }>,
): TeamCalibration {
  const asp = krs.filter((k) => k.commitment === 'aspirational');
  const com = krs.filter((k) => k.commitment === 'committed');
  const aspirationalMean = asp.length > 0 ? asp.reduce((s, k) => s + k.score, 0) / asp.length : null;
  const committedHitRate =
    com.length > 0 ? com.filter((k) => isKrHit(k.score, 'committed')).length / com.length : null;

  const verdicts: CalibrationVerdict[] = [];
  if (aspirationalMean !== null && aspirationalMean > SANDBAG_BAR) {
    verdicts.push('sandbagging');
  }
  if (aspirationalMean !== null && aspirationalMean < UNREALISTIC_BAR) {
    verdicts.push('unrealistic');
  }
  if (committedHitRate !== null && committedHitRate < COMMITTED_WISHES_BAR) {
    verdicts.push('commitments_are_wishes');
  }
  if (verdicts.length === 0) {
    verdicts.push('calibrated');
  }

  return {
    team,
    aspirationalCount: asp.length,
    aspirationalMean,
    committedCount: com.length,
    committedHitRate,
    verdicts,
  };
}

/**
 * Calendar helpers (UTC date strings YYYY-MM-DD).
 */
export function toIsoDate(d: Date): string {
  return d.toISOString().slice(0, 10);
}

export function startOfWeekMonday(d: Date): Date {
  const utc = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
  const day = utc.getUTCDay(); // 0=Sun, 1=Mon...
  const diff = day === 0 ? -6 : 1 - day;
  utc.setUTCDate(utc.getUTCDate() + diff);
  return utc;
}

export function addDays(isoDate: string, days: number): string {
  const d = new Date(`${isoDate}T00:00:00.000Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return toIsoDate(d);
}

export function daysBetween(fromIso: string, toIso: string): number {
  const a = Date.parse(`${fromIso}T00:00:00.000Z`);
  const b = Date.parse(`${toIso}T00:00:00.000Z`);
  return Math.floor((b - a) / 86_400_000);
}

/**
 * Current week (1..13) of a quarter at `now`.
 */
export function quarterWeekAt(quarter: Pick<Quarter, 'startsOn'>, now: Date): number {
  const days = daysBetween(quarter.startsOn.slice(0, 10), toIsoDate(now));
  if (days < 0) return 0;
  return clamp(Math.floor(days / 7) + 1, 1, QUARTER_WEEKS);
}

/**
 * Rule 3: Expected score at week w of 13 is w / 13.
 */
export function expectedScoreAtWeek(week: number): number {
  return clamp(week / QUARTER_WEEKS, 0, 1);
}

export interface PaceMetrics {
  score: number;
  beadsLit: number;
  expectedScore: number;
  paceGap: number; // score - expectedScore
  velocity: number;
  projectedEnd: number;
  paceState: PaceState;
  stalled: boolean;
  latestConfidence: number;
  optimismGap: number;
  optimismFlagged: boolean;
  daysSinceCheckIn: number;
  stale: boolean;
  hit: boolean;
  passBar: number;
  unfreezeCount: number;
}

/**
 * Rules 1, 2, 3, 4: Compute full pace, velocity, projection, stall, and optimism gap for a KR.
 */
export function computeKrMetrics(
  kr: KeyResult,
  checkIns: KrCheckIn[],
  currentWeek: number,
  now: Date,
): PaceMetrics {
  const sorted = [...checkIns].sort((a, b) => a.week.localeCompare(b.week));
  const latest = sorted[sorted.length - 1] ?? null;
  const currentValue = latest ? latest.value : kr.startValue;
  const score = computeKrScore(kr.startValue, kr.targetValue, currentValue);
  const beadsLit = computeBeadsLit(score);
  const expectedScore = expectedScoreAtWeek(currentWeek);
  const paceGap = score - expectedScore;
  const passBar = passBarFor(kr.commitment);

  // Score series by check-in
  const scores = sorted.map((c) => computeKrScore(kr.startValue, kr.targetValue, c.value));

  // Velocity: mean weekly score change over the last VELOCITY_WEEKS (3) check-ins
  let velocity = 0;
  if (scores.length >= 2) {
    const window = scores.slice(-(VELOCITY_WEEKS + 1));
    const deltas: number[] = [];
    for (let i = 1; i < window.length; i++) {
      deltas.push(window[i] - window[i - 1]);
    }
    velocity = deltas.reduce((s, d) => s + d, 0) / deltas.length;
  }

  const weeksLeft = Math.max(0, QUARTER_WEEKS - currentWeek);
  const projectedEnd = clamp(score + velocity * weeksLeft, 0, 1);

  // Stalled: score moved less than 0.02 in three weeks
  let stalled = false;
  if (scores.length >= STALL_WEEKS + 1) {
    const recent = scores.slice(-(STALL_WEEKS + 1));
    const span = Math.abs(recent[recent.length - 1] - recent[0]);
    if (span < STALL_DELTA && score < passBar) {
      stalled = true;
    }
  }

  let paceState: PaceState;
  if (stalled) {
    paceState = 'stalled';
  } else if (projectedEnd >= passBar - 1e-9) {
    paceState = 'on_pace';
  } else if (projectedEnd >= WATCH_RATIO * passBar - 1e-9) {
    paceState = 'watch';
  } else {
    paceState = 'off_pace';
  }

  const latestConfidence = latest ? latest.confidence : 5;
  // Rule 4: Optimism gap = confidence / 10 - min(1, projected / passBar)
  const optimismGap = latestConfidence / 10 - Math.min(1, projectedEnd / passBar);
  const optimismFlagged = optimismGap > OPTIMISM_GAP;

  const todayIso = toIsoDate(now);
  const daysSinceCheckIn = latest ? Math.max(0, daysBetween(latest.week.slice(0, 10), todayIso)) : 999;
  const stale = daysSinceCheckIn > STALE_DAYS;

  const unfreezeCount = sorted.filter((c) => c.note?.startsWith('[UNFREEZE]')).length;

  return {
    score,
    beadsLit,
    expectedScore,
    paceGap,
    velocity,
    projectedEnd,
    paceState,
    stalled,
    latestConfidence,
    optimismGap,
    optimismFlagged,
    daysSinceCheckIn,
    stale,
    hit: isKrHit(score, kr.commitment),
    passBar,
    unfreezeCount,
  };
}

/**
 * Rule 5: Cadence, late check-in (after Thursday), backfill limit (1 week only), and freeze from week 3.
 */
export function isCheckInLate(now: Date, hasCurrentWeekCheckIn: boolean): boolean {
  if (hasCurrentWeekCheckIn) return false;
  const day = now.getUTCDay(); // 0=Sun, 5=Fri, 6=Sat
  return day === 5 || day === 6 || day === 0;
}

export function canBackfillWeek(targetWeekIso: string, now: Date): boolean {
  const currentMonday = toIsoDate(startOfWeekMonday(now));
  const diffDays = daysBetween(targetWeekIso.slice(0, 10), currentMonday);
  return diffDays >= 0 && diffDays <= BACKFILL_WEEKS * 7;
}

export function isTargetFrozen(kr: Pick<KeyResult, 'frozen'>, currentWeek: number): boolean {
  return kr.frozen || currentWeek >= FREEZE_WEEK;
}

export function validateUnfreezeReason(reason: string): string | null {
  const trimmed = reason.trim();
  if (trimmed.length < UNFREEZE_REASON_MIN) {
    return `Unfreeze reason must be at least ${UNFREEZE_REASON_MIN} characters (currently ${trimmed.length}).`;
  }
  return null;
}

export interface EvaluatedObjective {
  objective: Objective;
  score: number;
  krs: Array<{
    kr: KeyResult;
    checkIns: KrCheckIn[];
    metrics: PaceMetrics;
  }>;
}

export function evaluateObjectives(
  objectives: Objective[],
  keyResults: KeyResult[],
  checkIns: KrCheckIn[],
  currentWeek: number,
  now: Date,
): EvaluatedObjective[] {
  const ciByKr = new Map<string, KrCheckIn[]>();
  for (const ci of checkIns) {
    const list = ciByKr.get(ci.keyResultId) ?? [];
    list.push(ci);
    ciByKr.set(ci.keyResultId, list);
  }

  return objectives.map((objective) => {
    const objKrs = keyResults.filter((kr) => kr.objectiveId === objective.id);
    const evaluated = objKrs.map((kr) => {
      const list = (ciByKr.get(kr.id) ?? []).sort((a, b) => a.week.localeCompare(b.week));
      return {
        kr,
        checkIns: list,
        metrics: computeKrMetrics(kr, list, currentWeek, now),
      };
    });
    const score = computeObjectiveScore(evaluated.map((e) => ({ score: e.metrics.score, weight: e.kr.weight })));
    return { objective, score, krs: evaluated };
  });
}
