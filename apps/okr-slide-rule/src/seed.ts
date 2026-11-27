import type { DataStore } from '@x10/shared/data';
import type { SeedContext } from '@x10/shared/runtime';

import type { KrCommitment, Schema } from './model';
import { addDays, startOfWeekMonday, toIsoDate } from './domain/rules';

interface SeedKrDef {
  title: string;
  startValue: number;
  targetValue: number;
  unit: string;
  commitment: KrCommitment;
  weight: number;
  weeklyValues: number[]; // weeks 1..7 (or fewer if stale)
  weeklyConf: number[];
  note?: string;
  unfreezeNote?: string;
}

interface SeedObjDef {
  team: string;
  ownerSub: string;
  ownerName: string;
  title: string;
  rationale: string;
  krs: SeedKrDef[];
}

export async function seed(store: DataStore<Schema>, ctx: SeedContext): Promise<void> {
  const admin = ctx.personas[0];
  const owner1 = ctx.personas[1] ?? admin;
  const owner2 = ctx.personas[2] ?? owner1;
  const owner3 = ctx.personas[3] ?? owner1;

  // Active quarter in week 7 on ctx.now: start = Monday 6 weeks earlier
  const currentMonday = startOfWeekMonday(ctx.now);
  const activeStart = addDays(toIsoDate(currentMonday), -42); // 6 weeks earlier -> week 7
  const activeEnd = addDays(activeStart, 90); // 13 weeks

  const prevStart = addDays(activeStart, -91);
  const prevEnd = addDays(activeStart, -1);

  const activeQuarter = await store.repo('Quarter').create({
    label: '2027-Q1',
    startsOn: activeStart,
    endsOn: activeEnd,
    status: 'active',
    leadSub: admin.sub,
  });

  const prevQuarter = await store.repo('Quarter').create({
    label: '2026-Q4',
    startsOn: prevStart,
    endsOn: prevEnd,
    status: 'closed',
    leadSub: admin.sub,
  });

    // 4 teams, 8 objectives, 24 key results (9 aspirational)
    const activeObjectives: SeedObjDef[] = [
      {
        team: 'Platform',
        ownerSub: owner1.sub,
        ownerName: owner1.name,
        title: 'Cut p95 checkout latency and incident toil',
        rationale: 'Keep core checkout fast and predictable through peak volume.',
        krs: [
          {
            // AC1: Decreasing KR: start 12 down to 4, value 8 -> score 0.5, 5 lit beads
            title: 'Reduce p95 checkout latency from 12s to 4s',
            startValue: 12,
            targetValue: 4,
            unit: 's',
            commitment: 'committed',
            weight: 4,
            weeklyValues: [11.6, 11.0, 10.4, 9.8, 9.1, 8.5, 8.0],
            weeklyConf: [6, 6, 7, 7, 7, 7, 7],
            note: 'Connection pool tuning trimmed 0.5s this week.',
          },
          {
            title: 'Lower weekly on-call pages from 18 to 6',
            startValue: 18,
            targetValue: 6,
            unit: 'pages',
            commitment: 'committed',
            weight: 3,
            weeklyValues: [17, 16, 15, 14, 13, 12, 11],
            weeklyConf: [7, 7, 7, 7, 8, 8, 8],
          },
          {
            title: 'Zero-downtime schema migrations coverage',
            startValue: 40,
            targetValue: 100,
            unit: '%',
            commitment: 'aspirational',
            weight: 3,
            weeklyValues: [45, 52, 58, 64, 70, 74, 78],
            weeklyConf: [6, 6, 7, 7, 7, 8, 8],
          },
        ],
      },
      {
        team: 'Platform',
        ownerSub: admin.sub,
        ownerName: admin.name,
        title: 'Harden multi-region failover readiness',
        rationale: 'Prove active-passive failover under real load.',
        krs: [
          {
            // Stalled KR: moved < 0.02 in last 3 weeks
            title: 'Complete automated failover drills across 10 services',
            startValue: 0,
            targetValue: 10,
            unit: 'drills',
            commitment: 'committed',
            weight: 4,
            weeklyValues: [1, 2, 3, 3, 3, 3, 3],
            weeklyConf: [6, 6, 5, 5, 4, 4, 4],
            note: 'Blocked on staging DNS delegation since week 4.',
          },
          {
            title: 'Trim cold-start recovery time from 240s to 60s',
            startValue: 240,
            targetValue: 60,
            unit: 's',
            commitment: 'aspirational',
            weight: 3,
            weeklyValues: [225, 210, 190, 175, 160, 148, 135],
            weeklyConf: [6, 6, 7, 7, 7, 7, 7],
          },
          {
            title: 'Replica lag under 250ms for 99.9% of minutes',
            startValue: 96,
            targetValue: 99.9,
            unit: '%',
            commitment: 'committed',
            weight: 2,
            weeklyValues: [96.4, 96.9, 97.4, 97.9, 98.3, 98.7, 99.0],
            weeklyConf: [7, 7, 7, 8, 8, 8, 8],
          },
        ],
      },
      {
        team: 'Growth',
        ownerSub: owner2.sub,
        ownerName: owner2.name,
        title: 'Lift self-serve activation through guided onboarding',
        rationale: 'Shorten time-to-first-value for new workspaces.',
        krs: [
          {
            // AC4: Optimism gap (confidence 9, projected ~0.4)
            title: 'Increase day-7 workspace activation rate',
            startValue: 20,
            targetValue: 60,
            unit: '%',
            commitment: 'committed',
            weight: 5,
            weeklyValues: [22, 24, 26, 27, 28, 29, 30],
            weeklyConf: [7, 8, 8, 8, 9, 9, 9],
            note: 'New checklist launches next Tuesday; very confident we hit 60%.',
          },
          {
            title: 'Ship 12 vertical starter templates',
            startValue: 0,
            targetValue: 12,
            unit: 'templates',
            commitment: 'aspirational',
            weight: 3,
            weeklyValues: [1, 2, 3, 5, 6, 7, 8],
            weeklyConf: [7, 7, 7, 8, 8, 8, 8],
          },
          {
            // Stale check-in (> 10 days old: last check-in at week 5)
            title: 'Raise organic trial-to-paid conversion',
            startValue: 4.0,
            targetValue: 8.0,
            unit: '%',
            commitment: 'aspirational',
            weight: 3,
            weeklyValues: [4.3, 4.7, 5.0, 5.3, 5.5],
            weeklyConf: [6, 6, 6, 6, 6],
            note: 'Waiting on billing cohort refresh.',
          },
        ],
      },
      {
        team: 'Growth',
        ownerSub: owner1.sub,
        ownerName: owner1.name,
        title: 'Expand partner referral pipeline',
        rationale: 'Build repeatable co-sell motion with regional integrators.',
        krs: [
          {
            title: 'Sign 15 certified implementation partners',
            startValue: 0,
            targetValue: 15,
            unit: 'partners',
            commitment: 'committed',
            weight: 3,
            weeklyValues: [2, 3, 5, 6, 8, 9, 10],
            weeklyConf: [7, 7, 7, 8, 8, 8, 8],
          },
          {
            title: 'Generate 40 qualified partner-sourced demos',
            startValue: 0,
            targetValue: 40,
            unit: 'demos',
            commitment: 'aspirational',
            weight: 3,
            weeklyValues: [4, 7, 11, 15, 18, 22, 26],
            weeklyConf: [6, 7, 7, 7, 8, 8, 8],
          },
          {
            title: 'Publish 8 co-authored architecture guides',
            startValue: 0,
            targetValue: 8,
            unit: 'guides',
            commitment: 'committed',
            weight: 2,
            weeklyValues: [1, 2, 2, 3, 4, 5, 5],
            weeklyConf: [7, 7, 7, 7, 7, 8, 8],
          },
        ],
      },
      {
        team: 'Data',
        ownerSub: owner3.sub,
        ownerName: owner3.name,
        title: 'Make semantic layer metrics trustworthy by default',
        rationale: 'Eliminate conflicting revenue definitions across dashboards.',
        krs: [
          {
            title: 'Certify 25 core finance and product metrics',
            startValue: 0,
            targetValue: 25,
            unit: 'metrics',
            commitment: 'committed',
            weight: 4,
            weeklyValues: [3, 6, 9, 12, 14, 17, 19],
            weeklyConf: [7, 7, 8, 8, 8, 8, 9],
            unfreezeNote: '[UNFREEZE] 0→20 to 0→25: Finance added 5 GAAP reconciliation metrics after audit review.',
          },
          {
            title: 'Cut nightly warehouse SLA misses from 14 to 2',
            startValue: 14,
            targetValue: 2,
            unit: 'misses',
            commitment: 'committed',
            weight: 4,
            weeklyValues: [13, 12, 11, 10, 9, 8, 7],
            weeklyConf: [6, 6, 7, 7, 7, 7, 7],
          },
          {
            title: 'Reach 80% weekly active analysts on governed models',
            startValue: 35,
            targetValue: 80,
            unit: '%',
            commitment: 'aspirational',
            weight: 3,
            weeklyValues: [38, 42, 46, 50, 54, 58, 62],
            weeklyConf: [6, 6, 7, 7, 7, 7, 8],
          },
        ],
      },
      {
        team: 'Data',
        ownerSub: owner2.sub,
        ownerName: owner2.name,
        title: 'Automate lineage and freshness alerts',
        rationale: 'Catch upstream schema breaks before executive reports run.',
        krs: [
          {
            title: 'Instrument freshness monitors on 50 gold tables',
            startValue: 10,
            targetValue: 50,
            unit: 'tables',
            commitment: 'committed',
            weight: 3,
            weeklyValues: [15, 20, 24, 29, 33, 37, 41],
            weeklyConf: [8, 8, 8, 8, 8, 9, 9],
          },
          {
            title: 'Reduce mean time to detect schema drift from 16h to 1h',
            startValue: 16,
            targetValue: 1,
            unit: 'h',
            commitment: 'aspirational',
            weight: 3,
            weeklyValues: [15, 13.5, 12, 10.5, 9, 8, 7],
            weeklyConf: [6, 6, 6, 7, 7, 7, 7],
          },
          {
            title: 'Adopt contract tests in 12 ingestion pipelines',
            startValue: 0,
            targetValue: 12,
            unit: 'pipelines',
            commitment: 'committed',
            weight: 2,
            weeklyValues: [1, 2, 3, 4, 5, 6, 7],
            weeklyConf: [7, 7, 7, 7, 7, 7, 8],
          },
        ],
      },
      {
        team: 'Support',
        ownerSub: owner3.sub,
        ownerName: owner3.name,
        title: 'Resolve tier-1 tickets faster without sacrificing quality',
        rationale: 'Keep CSAT above 94% while shrinking median resolution time.',
        krs: [
          {
            title: 'Lower median first-response time from 90m to 20m',
            startValue: 90,
            targetValue: 20,
            unit: 'min',
            commitment: 'committed',
            weight: 4,
            weeklyValues: [82, 74, 68, 60, 54, 48, 42],
            weeklyConf: [7, 7, 7, 7, 8, 8, 8],
          },
          {
            title: 'Deflect 35% of repetitive billing tickets via help center',
            startValue: 10,
            targetValue: 35,
            unit: '%',
            commitment: 'aspirational',
            weight: 3,
            weeklyValues: [12, 14, 16, 18, 21, 23, 25],
            weeklyConf: [6, 6, 7, 7, 7, 7, 7],
          },
          {
            // Exact 0.7 score for AC2 testing (aspirational vs committed)
            title: 'Maintain post-resolution CSAT at 95%',
            startValue: 85,
            targetValue: 95,
            unit: '%',
            commitment: 'aspirational',
            weight: 3,
            weeklyValues: [86, 87, 88, 89, 90, 91, 92],
            weeklyConf: [7, 7, 7, 7, 8, 8, 8],
          },
        ],
      },
      {
        team: 'Support',
        ownerSub: admin.sub,
        ownerName: admin.name,
        title: 'Close the feedback loop between support and engineering',
        rationale: 'Turn top customer friction into shipped fixes every sprint.',
        krs: [
          {
            title: 'Ship 20 paper-cut fixes nominated by support',
            startValue: 0,
            targetValue: 20,
            unit: 'fixes',
            commitment: 'committed',
            weight: 3,
            weeklyValues: [2, 4, 6, 8, 10, 12, 14],
            weeklyConf: [7, 7, 8, 8, 8, 8, 8],
          },
          {
            title: 'Cut repeat-bug reopen rate from 15% to 5%',
            startValue: 15,
            targetValue: 5,
            unit: '%',
            commitment: 'committed',
            weight: 3,
            weeklyValues: [14, 13.5, 13, 12, 11, 10, 9.5],
            weeklyConf: [6, 6, 6, 7, 7, 7, 7],
          },
          {
            // Stale check-in (> 10 days old)
            title: 'Publish weekly voice-of-customer digest for 12 weeks',
            startValue: 0,
            targetValue: 12,
            unit: 'issues',
            commitment: 'committed',
            weight: 2,
            weeklyValues: [1, 2, 3, 4],
            weeklyConf: [7, 7, 7, 6],
            note: 'Paused during release week.',
          },
        ],
      },
    ];

    for (const objDef of activeObjectives) {
      const obj = await store.repo('Objective').create({
        quarterId: activeQuarter.id,
        title: objDef.title,
        rationale: objDef.rationale,
        team: objDef.team,
        ownerSub: objDef.ownerSub,
        ownerName: objDef.ownerName,
      });

      for (const krDef of objDef.krs) {
        const kr = await store.repo('KeyResult').create({
          objectiveId: obj.id,
          quarterId: activeQuarter.id,
          ownerSub: objDef.ownerSub,
          title: krDef.title,
          startValue: krDef.startValue,
          targetValue: krDef.targetValue,
          unit: krDef.unit,
          commitment: krDef.commitment,
          weight: krDef.weight,
          frozen: true, // Week 7 >= FREEZE_WEEK (3)
          status: 'open',
        });

        for (let w = 0; w < krDef.weeklyValues.length; w++) {
          const weekDate = addDays(activeStart, w * 7);
          const isLast = w === krDef.weeklyValues.length - 1;
          const note =
            w === 3 && krDef.unfreezeNote
              ? krDef.unfreezeNote
              : isLast && krDef.note
                ? krDef.note
                : null;

          await store.repo('KrCheckIn').create({
            keyResultId: kr.id,
            ownerSub: objDef.ownerSub,
            week: weekDate,
            value: krDef.weeklyValues[w],
            confidence: krDef.weeklyConf[w] ?? 7,
            note,
          });
        }
      }
    }

    // Closed previous quarter: 18 graded KRs across 4 teams, with Growth sandbagging (mean aspirational > 0.85)
    const prevSpecs: Array<{
      team: string;
      ownerSub: string;
      ownerName: string;
      title: string;
      krs: Array<{ title: string; commitment: KrCommitment; finalScore: number; unit: string }>;
    }> = [
      {
        team: 'Platform',
        ownerSub: owner1.sub,
        ownerName: owner1.name,
        title: 'Q4 API reliability and build speed',
        krs: [
          { title: 'Maintain 99.95% API availability', commitment: 'committed', finalScore: 1.0, unit: '%' },
          { title: 'Cut CI median build time to 6m', commitment: 'committed', finalScore: 1.0, unit: 'min' },
          { title: 'Migrate 10 services to structured logs', commitment: 'aspirational', finalScore: 0.72, unit: 'svcs' },
          { title: 'Adopt canary rollouts across 8 clusters', commitment: 'committed', finalScore: 0.7, unit: 'clusters' },
          { title: 'Zero severity-1 regressions in peak week', commitment: 'committed', finalScore: 1.0, unit: 'sev1' },
        ],
      },
      {
        team: 'Growth',
        ownerSub: owner2.sub,
        ownerName: owner2.name,
        title: 'Q4 self-serve funnel expansion',
        krs: [
          // Sandbagging team: aspirational KRs all > 0.90
          { title: 'Grow weekly signups by 15%', commitment: 'aspirational', finalScore: 0.96, unit: '%' },
          { title: 'Launch 6 interactive product tours', commitment: 'aspirational', finalScore: 0.92, unit: 'tours' },
          { title: 'Reach 40% email drip open rate', commitment: 'aspirational', finalScore: 0.91, unit: '%' },
          { title: 'Publish 4 customer case studies', commitment: 'committed', finalScore: 1.0, unit: 'studies' },
        ],
      },
      {
        team: 'Data',
        ownerSub: owner3.sub,
        ownerName: owner3.name,
        title: 'Q4 warehouse cost and governance',
        krs: [
          { title: 'Trim warehouse compute spend by 20%', commitment: 'committed', finalScore: 1.0, unit: '%' },
          { title: 'Document 30 core tables in catalog', commitment: 'committed', finalScore: 1.0, unit: 'tables' },
          { title: 'Cut dashboard query p95 to 2s', commitment: 'aspirational', finalScore: 0.75, unit: 's' },
          { title: 'Retire 15 legacy nightly jobs', commitment: 'aspirational', finalScore: 0.68, unit: 'jobs' },
          { title: 'Pass quarterly access audit cleanly', commitment: 'committed', finalScore: 1.0, unit: 'checks' },
        ],
      },
      {
        team: 'Support',
        ownerSub: admin.sub,
        ownerName: admin.name,
        title: 'Q4 holiday queue readiness',
        krs: [
          { title: 'Staff 24/5 follow-the-sun coverage', commitment: 'committed', finalScore: 1.0, unit: 'shifts' },
          { title: 'Keep backlog under 40 open tickets', commitment: 'committed', finalScore: 0.65, unit: 'tickets' },
          { title: 'Launch 12 troubleshooting runbooks', commitment: 'aspirational', finalScore: 0.78, unit: 'docs' },
          { title: 'Hit 94% quarterly CSAT', commitment: 'committed', finalScore: 0.7, unit: '%' },
        ],
      },
    ];

    const finalPrevWeek = addDays(prevStart, 12 * 7);
    for (const ps of prevSpecs) {
      const obj = await store.repo('Objective').create({
        quarterId: prevQuarter.id,
        title: ps.title,
        rationale: 'Closed previous quarter baseline for calibration.',
        team: ps.team,
        ownerSub: ps.ownerSub,
        ownerName: ps.ownerName,
      });

      for (const k of ps.krs) {
        const kr = await store.repo('KeyResult').create({
          objectiveId: obj.id,
          quarterId: prevQuarter.id,
          ownerSub: ps.ownerSub,
          title: k.title,
          startValue: 0,
          targetValue: 100,
          unit: k.unit,
          commitment: k.commitment,
          weight: 3,
          frozen: true,
          status: 'closed',
        });

        await store.repo('KrCheckIn').create({
          keyResultId: kr.id,
          ownerSub: ps.ownerSub,
          week: finalPrevWeek,
          value: Math.round(k.finalScore * 100),
          confidence: Math.round(k.finalScore * 10),
          note: 'Final quarter closeout reading.',
        });
      }
    }
}
