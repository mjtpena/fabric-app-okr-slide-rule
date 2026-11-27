import { useCallback, useMemo } from 'react';

import { useAsync } from '@x10/shared/lib';
import { AppShell, useApp } from '@x10/shared/runtime';
import {
  Badge,
  DataState,
  PageHeader,
  Section,
  Stat,
  StatStrip,
  Table,
  TableWrap,
  Td,
  Th,
  Tr,
} from '@x10/shared/ui';

import { loadOkrSnapshot } from '../domain/okrs';
import { evaluateObjectives, evaluateTeamCalibration, quarterWeekAt } from '../domain/rules';
import type { Quarter, Schema } from '../model';

export function FrameCheckPage() {
  const { store } = useApp<Schema>();
  const load = useCallback(() => loadOkrSnapshot(store), [store]);
  const state = useAsync(load, [load]);
  const now = useMemo(() => new Date(), []);

  const comparison = useMemo(() => {
    if (!state.data) return null;
    const active = state.data.quarters.find((q) => q.status === 'active') ?? state.data.quarters[0];
    const closed = state.data.quarters.find((q) => q.status === 'closed');
    if (!active) return null;

    const summarize = (q: Quarter) => {
      const week = q.status === 'closed' ? 13 : quarterWeekAt(q, now);
      const objs = state.data!.objectives.filter((o) => o.quarterId === q.id);
      const krs = state.data!.keyResults.filter((k) => k.quarterId === q.id);
      const evaluated = evaluateObjectives(objs, krs, state.data!.checkIns, week, now);
      const flat = evaluated.flatMap((o) => o.krs.map((item) => ({ ...item, objective: o.objective })));
      const hitRate = flat.length > 0 ? flat.filter((f) => f.metrics.hit).length / flat.length : 0;
      const meanScore =
        flat.length > 0 ? flat.reduce((s, f) => s + f.metrics.score, 0) / flat.length : 0;

      const teams = Array.from(new Set(objs.map((o) => o.team)));
      const byTeam = new Map(
        teams.map((t) => [
          t,
          evaluateTeamCalibration(
            t,
            flat
              .filter((f) => f.objective.team === t)
              .map((f) => ({ commitment: f.kr.commitment, score: f.metrics.score })),
          ),
        ]),
      );
      return { quarter: q, flat, hitRate, meanScore, byTeam };
    };

    return {
      current: summarize(active),
      previous: closed ? summarize(closed) : null,
    };
  }, [state.data, now]);

  const teams = useMemo(() => {
    if (!comparison) return [];
    const set = new Set<string>([
      ...comparison.current.byTeam.keys(),
      ...(comparison.previous ? comparison.previous.byTeam.keys() : []),
    ]);
    return Array.from(set).sort();
  }, [comparison]);

  return (
    <AppShell>
      <div className="mx-auto max-w-6xl space-y-6 p-4 sm:p-6">
        <PageHeader
          title="Frame check"
          meta={
            comparison?.previous
              ? `${comparison.current.quarter.label} vs ${comparison.previous.quarter.label}`
              : comparison?.current.quarter.label
          }
        />

        <DataState state={state}>
          {() =>
            comparison && (
              <div className="space-y-6">
                <StatStrip>
                  <Stat
                    label={`${comparison.current.quarter.label} mean`}
                    value={comparison.current.meanScore.toFixed(2)}
                  />
                  <Stat
                    label={`${comparison.current.quarter.label} hit rate`}
                    value={`${Math.round(comparison.current.hitRate * 100)}%`}
                  />
                  {comparison.previous && (
                    <>
                      <Stat
                        label={`${comparison.previous.quarter.label} mean`}
                        value={comparison.previous.meanScore.toFixed(2)}
                      />
                      <Stat
                        label={`${comparison.previous.quarter.label} hit rate`}
                        value={`${Math.round(comparison.previous.hitRate * 100)}%`}
                      />
                    </>
                  )}
                </StatStrip>

                <Section title="Quarter-over-quarter team calibration">
                  <TableWrap>
                    <Table>
                      <thead>
                        <Tr>
                          <Th>Team</Th>
                          <Th numeric>Current asp. mean</Th>
                          <Th numeric>Prior asp. mean</Th>
                          <Th numeric>Prior com. hit rate</Th>
                          <Th>Prior verdict</Th>
                        </Tr>
                      </thead>
                      <tbody>
                        {teams.map((team) => {
                          const cur = comparison.current.byTeam.get(team);
                          const prev = comparison.previous?.byTeam.get(team);
                          return (
                            <Tr key={team}>
                              <Td className="font-medium text-fg">{team}</Td>
                              <Td numeric>
                                {cur?.aspirationalMean !== null && cur?.aspirationalMean !== undefined
                                  ? cur.aspirationalMean.toFixed(2)
                                  : '—'}
                              </Td>
                              <Td numeric>
                                {prev?.aspirationalMean !== null && prev?.aspirationalMean !== undefined
                                  ? prev.aspirationalMean.toFixed(2)
                                  : '—'}
                              </Td>
                              <Td numeric>
                                {prev?.committedHitRate !== null && prev?.committedHitRate !== undefined
                                  ? `${Math.round(prev.committedHitRate * 100)}%`
                                  : '—'}
                              </Td>
                              <Td>
                                <div className="flex flex-wrap gap-1">
                                  {(prev?.verdicts ?? ['calibrated']).map((v) => (
                                    <Badge
                                      key={v}
                                      tone={v === 'calibrated' ? 'ok' : v === 'sandbagging' ? 'warn' : 'bad'}
                                    >
                                      {v.replace(/_/g, ' ')}
                                    </Badge>
                                  ))}
                                </div>
                              </Td>
                            </Tr>
                          );
                        })}
                      </tbody>
                    </Table>
                  </TableWrap>
                </Section>
              </div>
            )
          }
        </DataState>
      </div>
    </AppShell>
  );
}
