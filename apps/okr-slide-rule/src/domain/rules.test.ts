import { describe, expect, it } from 'vitest';

import {
  canBackfillWeek,
  computeBeadsLit,
  computeKrMetrics,
  computeKrScore,
  computeObjectiveScore,
  evaluateTeamCalibration,
  expectedScoreAtWeek,
  isCheckInLate,
  isKrHit,
  isTargetFrozen,
  quarterWeekAt,
  validateUnfreezeReason,
} from './rules';
import type { KeyResult, KrCheckIn } from '../model';

function makeKr(overrides: Partial<KeyResult> = {}): KeyResult {
  return {
    id: 'kr-1',
    objectiveId: 'obj-1',
    quarterId: 'q-1',
    ownerSub: 'demo-user',
    title: 'Sample KR',
    startValue: 0,
    targetValue: 100,
    unit: '%',
    commitment: 'committed',
    weight: 3,
    frozen: false,
    status: 'open',
    ...overrides,
  };
}

describe('Slide Rule domain rules', () => {
  it('AC1: computes score and beads lit for decreasing key results (12 -> 4, value 8 => 0.5, 5 beads)', () => {
    const score = computeKrScore(12, 4, 8);
    expect(score).toBeCloseTo(0.5, 6);
    expect(computeBeadsLit(score)).toBe(5);

    // Clamping at boundaries
    expect(computeKrScore(12, 4, 15)).toBe(0);
    expect(computeKrScore(12, 4, 2)).toBe(1);
    expect(computeBeadsLit(0.74)).toBe(7);
    expect(computeBeadsLit(0.76)).toBe(8);
  });

  it('computes weighted objective score', () => {
    const score = computeObjectiveScore([
      { score: 1.0, weight: 3 },
      { score: 0.5, weight: 1 },
    ]);
    expect(score).toBeCloseTo(0.875, 6);
    expect(computeObjectiveScore([])).toBe(0);
  });

  it('AC2: grades 0.7 as a hit for aspirational and a miss for committed', () => {
    expect(isKrHit(0.7, 'aspirational')).toBe(true);
    expect(isKrHit(0.69, 'aspirational')).toBe(false);
    expect(isKrHit(0.7, 'committed')).toBe(false);
    expect(isKrHit(1.0, 'committed')).toBe(true);
  });

  it('evaluates team calibration verdicts (sandbagging, unrealistic, commitments are wishes)', () => {
    const sandbag = evaluateTeamCalibration('Growth', [
      { commitment: 'aspirational', score: 0.92 },
      { commitment: 'aspirational', score: 0.9 },
      { commitment: 'committed', score: 1.0 },
    ]);
    expect(sandbag.verdicts).toContain('sandbagging');

    const unrealistic = evaluateTeamCalibration('Moonshot', [
      { commitment: 'aspirational', score: 0.3 },
      { commitment: 'aspirational', score: 0.35 },
    ]);
    expect(unrealistic.verdicts).toContain('unrealistic');

    const wishes = evaluateTeamCalibration('Ops', [
      { commitment: 'committed', score: 0.7 },
      { commitment: 'committed', score: 0.8 },
      { commitment: 'committed', score: 1.0 },
    ]);
    expect(wishes.verdicts).toContain('commitments_are_wishes');
  });

  it('computes pace, velocity, projection, stalled state, and optimism gap', () => {
    const now = new Date('2027-02-18T12:00:00Z');
    const kr = makeKr({ startValue: 20, targetValue: 60, commitment: 'committed' });
    const checkIns: KrCheckIn[] = [
      { id: '1', keyResultId: kr.id, ownerSub: 'u', week: '2027-01-04', value: 22, confidence: 7, note: null },
      { id: '2', keyResultId: kr.id, ownerSub: 'u', week: '2027-01-11', value: 24, confidence: 8, note: null },
      { id: '3', keyResultId: kr.id, ownerSub: 'u', week: '2027-01-18', value: 26, confidence: 8, note: null },
      { id: '4', keyResultId: kr.id, ownerSub: 'u', week: '2027-01-25', value: 27, confidence: 8, note: null },
      { id: '5', keyResultId: kr.id, ownerSub: 'u', week: '2027-02-01', value: 28, confidence: 9, note: null },
      { id: '6', keyResultId: kr.id, ownerSub: 'u', week: '2027-02-08', value: 29, confidence: 9, note: null },
      { id: '7', keyResultId: kr.id, ownerSub: 'u', week: '2027-02-15', value: 30, confidence: 9, note: null },
    ];
    const metrics = computeKrMetrics(kr, checkIns, 7, now);
    expect(metrics.score).toBeCloseTo(0.25, 4);
    expect(metrics.projectedEnd).toBeCloseTo(0.4, 2);
    expect(metrics.optimismFlagged).toBe(true);
    expect(metrics.optimismGap).toBeGreaterThan(0.3);
    expect(metrics.paceState).toBe('off_pace');

    // Stalled KR (< 0.02 movement over 3 weeks)
    const stalledCis: KrCheckIn[] = [
      { id: 's1', keyResultId: kr.id, ownerSub: 'u', week: '2027-01-25', value: 30, confidence: 5, note: null },
      { id: 's2', keyResultId: kr.id, ownerSub: 'u', week: '2027-02-01', value: 30, confidence: 5, note: null },
      { id: 's3', keyResultId: kr.id, ownerSub: 'u', week: '2027-02-08', value: 30, confidence: 4, note: null },
      { id: 's4', keyResultId: kr.id, ownerSub: 'u', week: '2027-02-15', value: 30, confidence: 4, note: null },
    ];
    const stalledMetrics = computeKrMetrics(kr, stalledCis, 7, now);
    expect(stalledMetrics.stalled).toBe(true);
    expect(stalledMetrics.paceState).toBe('stalled');
  });

  it('AC3 & Rule 5: enforces week 3 freeze, unfreeze 20+ char reason, late check-ins, and 1-week backfill', () => {
    expect(isTargetFrozen({ frozen: false }, 2)).toBe(false);
    expect(isTargetFrozen({ frozen: false }, 3)).toBe(true);
    expect(validateUnfreezeReason('Too short')).not.toBeNull();
    expect(validateUnfreezeReason('Executive scope change approved in steering committee')).toBeNull();

    // Friday is late if no check-in
    expect(isCheckInLate(new Date('2027-02-19T12:00:00Z'), false)).toBe(true);
    expect(isCheckInLate(new Date('2027-02-18T12:00:00Z'), false)).toBe(false);
    expect(isCheckInLate(new Date('2027-02-19T12:00:00Z'), true)).toBe(false);

    // Backfill 1 week ok, 2 weeks refused
    const wed = new Date('2027-02-17T12:00:00Z'); // Monday is 2027-02-15
    expect(canBackfillWeek('2027-02-15', wed)).toBe(true);
    expect(canBackfillWeek('2027-02-08', wed)).toBe(true);
    expect(canBackfillWeek('2027-02-01', wed)).toBe(false);

    expect(quarterWeekAt({ startsOn: '2027-01-04' }, new Date('2027-02-17T12:00:00Z'))).toBe(7);
    expect(expectedScoreAtWeek(7)).toBeCloseTo(7 / 13, 6);
  });
});
