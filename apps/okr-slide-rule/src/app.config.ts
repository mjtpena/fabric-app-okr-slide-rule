/**
 * App configuration. No React imports here: tools/seed-fabric.mjs loads this file in Node to export seed rows.
 */
import type { Persona } from '@x10/shared/identity';
import type { AppConfig } from '@x10/shared/runtime';

import { defs, type Schema } from './model';
import { seed } from './seed';

export const personas: Persona[] = [
  { sub: 'demo-admin', name: 'Alex Rivera', email: 'alex@example.com', isAdmin: true, role: 'Quarter lead' },
  { sub: 'demo-owner-1', name: 'Sam Taylor', email: 'sam@example.com', isAdmin: false, role: 'KR owner (Platform)' },
  { sub: 'demo-owner-2', name: 'Jordan Lee', email: 'jordan@example.com', isAdmin: false, role: 'KR owner (Growth)' },
  { sub: 'demo-owner-3', name: 'Casey Patel', email: 'casey@example.com', isAdmin: false, role: 'KR owner (Data)' },
];

export const config: AppConfig<Schema> = {
  appId: 'okr-slide-rule',
  title: 'Slide Rule',
  tagline: 'OKR cadence & honest grading',
  accent: 'bronze',
  logoPaths: [
    'M2 7h20v10H2z',
    'M2 10.5h20',
    'M2 13.5h20',
    'M6 7v2',
    'M10 7v1.5',
    'M14 7v2',
    'M18 7v1.5',
    'M13 5v14',
  ],
  defs,
  personas,
  seed,
  nav: [
    { to: '/', label: 'Slide rule', end: true },
    { to: '/beads', label: 'Bead work' },
    { to: '/checkin', label: 'Weekly slide' },
    { to: '/grading', label: 'Counting house' },
    { to: '/compare', label: 'Frame check' },
    { to: '/about', label: 'About' },
  ],
};
