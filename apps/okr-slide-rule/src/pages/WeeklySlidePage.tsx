import { useCallback, useMemo, useState } from 'react';

import { useAsync } from '@x10/shared/lib';
import { AppShell, useApp } from '@x10/shared/runtime';
import {
  Badge,
  Button,
  DataState,
  InlineError,
  Input,
  PageHeader,
  Section,
  Table,
  TableWrap,
  Td,
  Th,
  Tr,
} from '@x10/shared/ui';

import { loadOkrSnapshot, recordCheckIn } from '../domain/okrs';
import { evaluateObjectives, quarterWeekAt, startOfWeekMonday, toIsoDate } from '../domain/rules';
import type { KeyResult, Schema } from '../model';

export function WeeklySlidePage() {
  const { store, me } = useApp<Schema>();
  const load = useCallback(() => loadOkrSnapshot(store), [store]);
  const state = useAsync(load, [load]);

  const [values, setValues] = useState<Record<string, string>>({});
  const [confs, setConfs] = useState<Record<string, string>>({});
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [savingId, setSavingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [savedId, setSavedId] = useState<string | null>(null);

  const now = useMemo(() => new Date(), []);
  const currentMondayIso = useMemo(() => toIsoDate(startOfWeekMonday(now)), [now]);

  const activeQuarter = useMemo(
    () => state.data?.quarters.find((q) => q.status === 'active') ?? state.data?.quarters[0] ?? null,
    [state.data],
  );
  const currentWeek = activeQuarter ? quarterWeekAt(activeQuarter, now) : 1;

  const rows = useMemo(() => {
    if (!state.data || !activeQuarter) return [];
    const qObjectives = state.data.objectives.filter((o) => o.quarterId === activeQuarter.id);
    const qKrs = state.data.keyResults.filter((k) => k.quarterId === activeQuarter.id);
    const evaluated = evaluateObjectives(qObjectives, qKrs, state.data.checkIns, currentWeek, now);
    const all = evaluated.flatMap((o) => o.krs.map((item) => ({ ...item, objective: o.objective })));
    if (me.isAdmin) return all;
    return all.filter((item) => item.kr.ownerSub === me.sub);
  }, [state.data, activeQuarter, currentWeek, now, me]);

  async function handleSave(kr: KeyResult, fallbackValue: number, fallbackConf: number) {
    setError(null);
    setSavingId(kr.id);
    try {
      const value = Number(values[kr.id] ?? fallbackValue);
      const confidence = Number(confs[kr.id] ?? fallbackConf);
      const note = notes[kr.id] ?? '';
      await recordCheckIn(store, me, kr, { week: currentMondayIso, value, confidence, note }, now);
      setSavedId(kr.id);
      await state.reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Check-in failed.');
    } finally {
      setSavingId(null);
    }
  }

  return (
    <AppShell>
      <div className="mx-auto max-w-6xl space-y-6 p-4 sm:p-6">
        <PageHeader
          title="Weekly slide"
          meta={`Week ${currentWeek} (${currentMondayIso}) · ${rows.length} wires`}
        />
        {error && <InlineError error={error} />}
        <DataState state={state}>
          {() => (
            <Section title="Check in on your key results">
              <TableWrap>
                <Table>
                  <thead>
                    <Tr>
                      <Th>Key result</Th>
                      <Th numeric>Score</Th>
                      <Th>Value</Th>
                      <Th>Conf (0–10)</Th>
                      <Th>Note</Th>
                      <Th>Save</Th>
                    </Tr>
                  </thead>
                  <tbody>
                    {rows.map(({ kr, checkIns, metrics, objective }) => {
                      const latest = checkIns[checkIns.length - 1];
                      const curVal = latest ? latest.value : kr.startValue;
                      const curConf = latest ? latest.confidence : 7;
                      return (
                        <Tr key={kr.id}>
                          <Td>
                            <div className="font-medium text-fg">{kr.title}</div>
                            <div className="flex flex-wrap items-center gap-1.5 text-xs text-muted">
                              <span>{objective.team}</span>
                              <span>·</span>
                              <span className="font-mono">
                                {kr.startValue}→{kr.targetValue} {kr.unit}
                              </span>
                              {metrics.optimismFlagged && <Badge tone="bad">Optimism gap</Badge>}
                              {metrics.stale && <Badge tone="warn">Stale</Badge>}
                            </div>
                          </Td>
                          <Td numeric>{metrics.score.toFixed(2)}</Td>
                          <Td>
                            <Input
                              type="number"
                              step="any"
                              aria-label={`Value for ${kr.title}`}
                              className="w-24"
                              value={values[kr.id] ?? String(curVal)}
                              onChange={(e) => setValues((p) => ({ ...p, [kr.id]: e.target.value }))}
                            />
                          </Td>
                          <Td>
                            <Input
                              type="number"
                              min={0}
                              max={10}
                              aria-label={`Confidence for ${kr.title}`}
                              className="w-20"
                              value={confs[kr.id] ?? String(curConf)}
                              onChange={(e) => setConfs((p) => ({ ...p, [kr.id]: e.target.value }))}
                            />
                          </Td>
                          <Td>
                            <Input
                              aria-label={`Note for ${kr.title}`}
                              className="w-44"
                              placeholder="Weekly note"
                              value={notes[kr.id] ?? ''}
                              onChange={(e) => setNotes((p) => ({ ...p, [kr.id]: e.target.value }))}
                            />
                          </Td>
                          <Td>
                            <Button
                              size="sm"
                              disabled={savingId === kr.id}
                              onClick={() => handleSave(kr, curVal, curConf)}
                            >
                              {savingId === kr.id ? 'Saving…' : savedId === kr.id ? 'Recorded' : 'Slide'}
                            </Button>
                          </Td>
                        </Tr>
                      );
                    })}
                  </tbody>
                </Table>
              </TableWrap>
            </Section>
          )}
        </DataState>
      </div>
    </AppShell>
  );
}
