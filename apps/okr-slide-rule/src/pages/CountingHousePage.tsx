import { useCallback, useMemo, useState } from 'react';

import { useAsync } from '@x10/shared/lib';
import { AppShell, useApp } from '@x10/shared/runtime';
import {
  Badge,
  Button,
  DataState,
  InlineError,
  PageHeader,
  Section,
  Select,
  Stat,
  StatStrip,
  Table,
  TableWrap,
  Td,
  Th,
  Tr,
} from '@x10/shared/ui';

import { loadOkrSnapshot, setQuarterStatus } from '../domain/okrs';
import { evaluateObjectives, evaluateTeamCalibration, quarterWeekAt } from '../domain/rules';
import type { Schema } from '../model';

export function CountingHousePage() {
  const { store, me } = useApp<Schema>();
  const load = useCallback(() => loadOkrSnapshot(store), [store]);
  const state = useAsync(load, [load]);

  const [selectedQuarterId, setSelectedQuarterId] = useState<string>('');
  const [error, setError] = useState<string | null>(null);
  const [updating, setUpdating] = useState(false);

  const now = useMemo(() => new Date(), []);

  const quarter = useMemo(() => {
    if (!state.data) return null;
    if (selectedQuarterId) {
      return state.data.quarters.find((q) => q.id === selectedQuarterId) ?? state.data.quarters[0] ?? null;
    }
    return state.data.quarters.find((q) => q.status === 'active') ?? state.data.quarters[0] ?? null;
  }, [state.data, selectedQuarterId]);

  const grading = useMemo(() => {
    if (!state.data || !quarter) return null;
    const week = quarter.status === 'closed' ? 13 : quarterWeekAt(quarter, now);
    const qObjs = state.data.objectives.filter((o) => o.quarterId === quarter.id);
    const qKrs = state.data.keyResults.filter((k) => k.quarterId === quarter.id);
    const evaluated = evaluateObjectives(qObjs, qKrs, state.data.checkIns, week, now);
    const flat = evaluated.flatMap((o) => o.krs.map((item) => ({ ...item, objective: o.objective })));

    const teams = Array.from(new Set(qObjs.map((o) => o.team)));
    const calibrations = teams.map((team) => {
      const teamKrs = flat
        .filter((f) => f.objective.team === team)
        .map((f) => ({ commitment: f.kr.commitment, score: f.metrics.score }));
      return evaluateTeamCalibration(team, teamKrs);
    });

    const hitCount = flat.filter((f) => f.metrics.hit).length;
    const aspCount = flat.filter((f) => f.kr.commitment === 'aspirational').length;
    const comCount = flat.filter((f) => f.kr.commitment === 'committed').length;

    return { flat, calibrations, hitCount, aspCount, comCount };
  }, [state.data, quarter, now]);

  async function handleStatusChange(next: 'grading' | 'closed' | 'active') {
    if (!quarter) return;
    setError(null);
    setUpdating(true);
    try {
      await setQuarterStatus(store, me, quarter, next);
      await state.reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Status update failed.');
    } finally {
      setUpdating(false);
    }
  }

  return (
    <AppShell>
      <div className="mx-auto max-w-6xl space-y-6 p-4 sm:p-6">
        <PageHeader
          title="Counting house"
          meta={quarter ? `${quarter.label} · ${quarter.status}` : undefined}
          actions={
            state.data && quarter ? (
              <div className="flex flex-wrap items-center gap-2">
                <Select
                  aria-label="Quarter"
                  value={quarter.id}
                  onChange={(e) => setSelectedQuarterId(e.target.value)}
                >
                  {state.data.quarters.map((q) => (
                    <option key={q.id} value={q.id}>
                      {q.label} ({q.status})
                    </option>
                  ))}
                </Select>
                {me.isAdmin && quarter.status === 'active' && (
                  <Button size="sm" disabled={updating} onClick={() => handleStatusChange('grading')}>
                    Open grading
                  </Button>
                )}
                {me.isAdmin && quarter.status === 'grading' && (
                  <Button size="sm" disabled={updating} onClick={() => handleStatusChange('closed')}>
                    Close quarter
                  </Button>
                )}
              </div>
            ) : undefined
          }
        />

        {error && <InlineError error={error} />}

        <DataState state={state}>
          {() =>
            grading && (
              <div className="space-y-6">
                <StatStrip>
                  <Stat label="Hits" value={`${grading.hitCount} / ${grading.flat.length}`} />
                  <Stat label="Aspirational (0.7 bar)" value={String(grading.aspCount)} />
                  <Stat label="Committed (1.0 bar)" value={String(grading.comCount)} />
                  <Stat label="Teams" value={String(grading.calibrations.length)} />
                </StatStrip>

                <Section title="Team calibration verdicts">
                  <TableWrap>
                    <Table>
                      <thead>
                        <Tr>
                          <Th>Team</Th>
                          <Th numeric>Aspirational mean</Th>
                          <Th numeric>Committed hit rate</Th>
                          <Th>Calibration</Th>
                        </Tr>
                      </thead>
                      <tbody>
                        {grading.calibrations.map((c) => (
                          <Tr key={c.team}>
                            <Td className="font-medium text-fg">{c.team}</Td>
                            <Td numeric>
                              {c.aspirationalMean !== null ? c.aspirationalMean.toFixed(2) : '—'}
                            </Td>
                            <Td numeric>
                              {c.committedHitRate !== null ? `${Math.round(c.committedHitRate * 100)}%` : '—'}
                            </Td>
                            <Td>
                              <div className="flex flex-wrap gap-1">
                                {c.verdicts.map((v) => (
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
                        ))}
                      </tbody>
                    </Table>
                  </TableWrap>
                </Section>

                <Section title="Key result verdicts">
                  <TableWrap>
                    <Table>
                      <thead>
                        <Tr>
                          <Th>Team</Th>
                          <Th>Key result</Th>
                          <Th>Bar</Th>
                          <Th numeric>Score</Th>
                          <Th>Verdict</Th>
                        </Tr>
                      </thead>
                      <tbody>
                        {grading.flat.map(({ kr, objective, metrics }) => (
                          <Tr key={kr.id}>
                            <Td>{objective.team}</Td>
                            <Td className="font-medium text-fg">{kr.title}</Td>
                            <Td>
                              <Badge tone={kr.commitment === 'aspirational' ? 'info' : 'neutral'}>
                                {kr.commitment} ({metrics.passBar.toFixed(1)})
                              </Badge>
                            </Td>
                            <Td numeric>{metrics.score.toFixed(2)}</Td>
                            <Td>
                              <Badge tone={metrics.hit ? 'ok' : 'bad'}>
                                {metrics.hit ? 'Hit' : 'Miss'}
                              </Badge>
                            </Td>
                          </Tr>
                        ))}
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
