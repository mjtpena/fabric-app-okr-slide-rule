import { AppMarker } from './AppMarker.js';
import { KeyResult } from './KeyResult.js';
import { KrCheckIn } from './KrCheckIn.js';
import { Objective } from './Objective.js';
import { Person } from './Person.js';
import { Quarter } from './Quarter.js';

export type AppSchema = {
  Person: Person;
  AppMarker: AppMarker;
  Quarter: Quarter;
  Objective: Objective;
  KeyResult: KeyResult;
  KrCheckIn: KrCheckIn;
};

export const schema = [Person, AppMarker, Quarter, Objective, KeyResult, KrCheckIn];
