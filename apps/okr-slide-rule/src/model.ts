import type { EntityDefs } from '@x10/shared/data';
import { AppMarkerDef, PersonDef, type AppMarker, type Person } from '@x10/shared/identity';

export type QuarterStatus = 'planning' | 'active' | 'grading' | 'closed';
export type KrCommitment = 'committed' | 'aspirational';
export type KrStatus = 'open' | 'closed';

export const limits = {
  quarterLabel: { min: 4, max: 10 },
  objectiveTitle: { min: 3, max: 100 },
  objectiveRationale: { max: 400 },
  team: { min: 1, max: 40 },
  krTitle: { min: 3, max: 120 },
  krUnit: { min: 1, max: 20 },
  krWeight: { min: 1, max: 5 },
  confidence: { min: 0, max: 10 },
  checkInNote: { max: 300 },
} as const;

export interface Quarter {
  id: string;
  label: string;
  startsOn: string;
  endsOn: string;
  status: QuarterStatus;
  leadSub: string;
}

export interface Objective {
  id: string;
  quarterId: string;
  title: string;
  rationale: string | null;
  team: string;
  ownerSub: string;
  ownerName: string;
}

export interface KeyResult {
  id: string;
  objectiveId: string;
  quarterId: string;
  ownerSub: string;
  title: string;
  startValue: number;
  targetValue: number;
  unit: string;
  commitment: KrCommitment;
  weight: number;
  frozen: boolean;
  status: KrStatus;
}

export interface KrCheckIn {
  id: string;
  keyResultId: string;
  ownerSub: string;
  week: string;
  value: number;
  confidence: number;
  note: string | null;
}

export type Schema = {
  Person: Person;
  AppMarker: AppMarker;
  Quarter: Quarter;
  Objective: Objective;
  KeyResult: KeyResult;
  KrCheckIn: KrCheckIn;
};

export const defs: EntityDefs<Schema> = {
  Person: PersonDef,
  AppMarker: AppMarkerDef,
  Quarter: {
    name: 'Quarter',
    fields: {
      id: 'uuid',
      label: 'text',
      startsOn: 'date',
      endsOn: 'date',
      status: 'set',
      leadSub: 'text',
    },
  },
  Objective: {
    name: 'Objective',
    fields: {
      id: 'uuid',
      quarterId: 'uuid',
      title: 'text',
      rationale: 'text',
      team: 'text',
      ownerSub: 'text',
      ownerName: 'text',
    },
  },
  KeyResult: {
    name: 'KeyResult',
    fields: {
      id: 'uuid',
      objectiveId: 'uuid',
      quarterId: 'uuid',
      ownerSub: 'text',
      title: 'text',
      startValue: 'decimal',
      targetValue: 'decimal',
      unit: 'text',
      commitment: 'set',
      weight: 'int',
      frozen: 'bool',
      status: 'set',
    },
  },
  KrCheckIn: {
    name: 'KrCheckIn',
    fields: {
      id: 'uuid',
      keyResultId: 'uuid',
      ownerSub: 'text',
      week: 'date',
      value: 'decimal',
      confidence: 'int',
      note: 'text',
    },
  },
};
