import { PermissionError, RuleError, type DataStore } from '@x10/shared/data';
import type { Person } from '@x10/shared/identity';

import type { KeyResult, KrCheckIn, KrCommitment, Objective, Quarter, QuarterStatus, Schema } from '../model';
import { limits } from '../model';
import {
  canBackfillWeek,
  isTargetFrozen,
  quarterWeekAt,
  startOfWeekMonday,
  toIsoDate,
  validateUnfreezeReason,
} from './rules';

export interface OkrSnapshot {
  quarters: Quarter[];
  objectives: Objective[];
  keyResults: KeyResult[];
  checkIns: KrCheckIn[];
}

export async function loadOkrSnapshot(store: DataStore<Schema>): Promise<OkrSnapshot> {
  const [quarters, objectives, keyResults, checkIns] = await Promise.all([
    store.repo('Quarter').list({ orderBy: { field: 'startsOn', dir: 'desc' } }),
    store.repo('Objective').list({ orderBy: { field: 'team', dir: 'asc' } }),
    store.repo('KeyResult').list({ orderBy: { field: 'title', dir: 'asc' } }),
    store.repo('KrCheckIn').list({ orderBy: { field: 'week', dir: 'asc' } }),
  ]);
  return { quarters, objectives, keyResults, checkIns };
}

export async function createObjective(
  store: DataStore<Schema>,
  actor: Person,
  input: {
    quarterId: string;
    title: string;
    rationale: string;
    team: string;
  },
): Promise<Objective> {
  const title = input.title.trim();
  const team = input.team.trim();
  if (title.length < limits.objectiveTitle.min || title.length > limits.objectiveTitle.max) {
    throw new RuleError(`Objective title must be ${limits.objectiveTitle.min}–${limits.objectiveTitle.max} characters.`);
  }
  if (team.length < limits.team.min || team.length > limits.team.max) {
    throw new RuleError(`Team must be ${limits.team.min}–${limits.team.max} characters.`);
  }
  const rationale = input.rationale.trim() || null;
  if (rationale && rationale.length > limits.objectiveRationale.max) {
    throw new RuleError(`Rationale must be at most ${limits.objectiveRationale.max} characters.`);
  }

  return store.repo('Objective').create({
    quarterId: input.quarterId,
    title,
    rationale,
    team,
    ownerSub: actor.sub,
    ownerName: actor.displayName,
  });
}

export async function createKeyResult(
  store: DataStore<Schema>,
  actor: Person,
  quarter: Quarter,
  objective: Objective,
  input: {
    title: string;
    startValue: number;
    targetValue: number;
    unit: string;
    commitment: KrCommitment;
    weight: number;
  },
  now = new Date(),
): Promise<KeyResult> {
  if (objective.ownerSub !== actor.sub && !actor.isAdmin) {
    throw new PermissionError('Only the objective owner can add key results.');
  }
  const title = input.title.trim();
  const unit = input.unit.trim();
  if (title.length < limits.krTitle.min || title.length > limits.krTitle.max) {
    throw new RuleError(`Key result title must be ${limits.krTitle.min}–${limits.krTitle.max} characters.`);
  }
  if (unit.length < limits.krUnit.min || unit.length > limits.krUnit.max) {
    throw new RuleError(`Unit must be ${limits.krUnit.min}–${limits.krUnit.max} characters.`);
  }
  if (input.startValue === input.targetValue) {
    throw new RuleError('Target value must differ from start value.');
  }
  if (input.weight < limits.krWeight.min || input.weight > limits.krWeight.max) {
    throw new RuleError(`Weight must be between ${limits.krWeight.min} and ${limits.krWeight.max}.`);
  }

  const week = quarterWeekAt(quarter, now);
  return store.repo('KeyResult').create({
    objectiveId: objective.id,
    quarterId: quarter.id,
    ownerSub: objective.ownerSub,
    title,
    startValue: input.startValue,
    targetValue: input.targetValue,
    unit,
    commitment: input.commitment,
    weight: Math.round(input.weight),
    frozen: week >= 3,
    status: 'open',
  });
}

export async function updateKeyResultTarget(
  store: DataStore<Schema>,
  actor: Person,
  quarter: Quarter,
  kr: KeyResult,
  input: { startValue: number; targetValue: number },
  now = new Date(),
): Promise<KeyResult> {
  if (kr.ownerSub !== actor.sub && !actor.isAdmin) {
    throw new PermissionError('Only the key result owner can edit targets.');
  }
  if (input.startValue === input.targetValue) {
    throw new RuleError('Target value must differ from start value.');
  }
  const currentWeek = quarterWeekAt(quarter, now);
  if (isTargetFrozen(kr, currentWeek)) {
    throw new RuleError(
      `Targets are frozen from week 3 (currently week ${currentWeek}). Ask the quarter lead to unfreeze with a reason.`,
    );
  }
  return store.repo('KeyResult').update(kr.id, {
    startValue: input.startValue,
    targetValue: input.targetValue,
  });
}

export async function unfreezeKeyResultTarget(
  store: DataStore<Schema>,
  actor: Person,
  kr: KeyResult,
  input: {
    startValue: number;
    targetValue: number;
    reason: string;
    currentValue: number;
    confidence: number;
  },
  now = new Date(),
): Promise<KeyResult> {
  if (!actor.isAdmin) {
    throw new PermissionError('Only the quarter lead can unfreeze a target.');
  }
  const reasonError = validateUnfreezeReason(input.reason);
  if (reasonError) {
    throw new RuleError(reasonError);
  }
  if (input.startValue === input.targetValue) {
    throw new RuleError('Target value must differ from start value.');
  }

  const updated = await store.repo('KeyResult').update(kr.id, {
    startValue: input.startValue,
    targetValue: input.targetValue,
    frozen: false,
  });

  const weekIso = toIsoDate(startOfWeekMonday(now));
  const auditNote = `[UNFREEZE] ${kr.startValue}→${kr.targetValue} to ${input.startValue}→${input.targetValue}: ${input.reason.trim()}`.slice(
    0,
    limits.checkInNote.max,
  );

  await store.repo('KrCheckIn').create({
    keyResultId: kr.id,
    ownerSub: actor.sub,
    week: weekIso,
    value: input.currentValue,
    confidence: Math.round(input.confidence),
    note: auditNote,
  });

  return updated;
}

export async function recordCheckIn(
  store: DataStore<Schema>,
  actor: Person,
  kr: KeyResult,
  input: {
    week: string;
    value: number;
    confidence: number;
    note?: string;
  },
  now = new Date(),
): Promise<KrCheckIn> {
  if (kr.ownerSub !== actor.sub && !actor.isAdmin) {
    throw new PermissionError('Only the key result owner can submit check-ins.');
  }
  if (!canBackfillWeek(input.week, now)) {
    throw new RuleError('Check-ins can only be submitted for the current week or backfilled by one week.');
  }
  if (input.confidence < limits.confidence.min || input.confidence > limits.confidence.max) {
    throw new RuleError(`Confidence must be between ${limits.confidence.min} and ${limits.confidence.max}.`);
  }
  const note = input.note?.trim() || null;
  if (note && note.length > limits.checkInNote.max) {
    throw new RuleError(`Note must be at most ${limits.checkInNote.max} characters.`);
  }

  return store.repo('KrCheckIn').create({
    keyResultId: kr.id,
    ownerSub: actor.sub,
    week: input.week.slice(0, 10),
    value: input.value,
    confidence: Math.round(input.confidence),
    note,
  });
}

export async function setQuarterStatus(
  store: DataStore<Schema>,
  actor: Person,
  quarter: Quarter,
  status: QuarterStatus,
): Promise<Quarter> {
  if (!actor.isAdmin) {
    throw new PermissionError('Only the quarter lead can change quarter status.');
  }
  return store.repo('Quarter').update(quarter.id, { status });
}
