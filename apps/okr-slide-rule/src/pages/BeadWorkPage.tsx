import { useCallback, useMemo, useState } from 'react';

import { useAsync } from '@x10/shared/lib';
import { AppShell, useApp } from '@x10/shared/runtime';
import {
  Badge,
  Button,
  DataState,
  Field,
  InlineError,
  Input,
  PageHeader,
  Section,
  Select,
  Stat,
  StatStrip,
  Table,
  TableWrap,
  Td,
  TextArea,
  Th,
  Tr,
} from '@x10/shared/ui';

import {
  createKeyResult,
  createObjective,
  loadOkrSnapshot,
  unfreezeKeyResultTarget,
  updateKeyResultTarget,
} from '../domain/okrs';
import { computeBeadsLit, computeKrScore, evaluateObjectives, quarterWeekAt } from '../domain/rules';
import type { KeyResult, KrCommitment, Schema } from '../model';

export function BeadWorkPage() {
  const { store, me } = useApp<Schema>();
  const load = useCallback(() => loadOkrSnapshot(store), [store]);
  const state = useAsync(load, [load]);

  const [objTitle, setObjTitle] = useState('');
  const [objTeam, setObjTeam] = useState('Platform');
  const [objRationale, setObjRationale] = useState('');
  const [objError, setObjError] = useState<string | null>(null);
  const [objSaving, setObjSaving] = useState(false);

  const [krObjectiveId, setKrObjectiveId] = useState('');
  const [krTitle, setKrTitle] = useState('');
  const [krStart, setKrStart] = useState('12');
  const [krTarget, setKrTarget] = useState('4');
  const [krSample, setKrSample] = useState('8');
  const [krUnit, setKrUnit] = useState('s');
  const [krCommitment, setKrCommitment] = useState<KrCommitment>('committed');
  const [krWeight, setKrWeight] = useState('3');
  const [krError, setKrError] = useState<string | null>(null);
  const [krSaving, setKrSaving] = useState(false);

  const [editKr, setEditKr] = useState<KeyResult | null>(null);
  const [editStart, setEditStart] = useState('');
  const [editTarget, setEditTarget] = useState('');
  const [unfreezeReason, setUnfreezeReason] = useState('');
  const [editError, setEditError] = useState<string | null>(null);
  const [editNotice, setEditNotice] = useState<string | null>(null);

  const now = useMemo(() => new Date(), []);

  const activeQuarter = useMemo(
    () => state.data?.quarters.find((q) => q.status === 'active') ?? state.data?.quarters[0] ?? null,
    [state.data],
  );
  const currentWeek = activeQuarter ? quarterWeekAt(activeQuarter, now) : 1;

  const qObjectives = useMemo(
    () => (state.data && activeQuarter ? state.data.objectives.filter((o) => o.quarterId === activeQuarter.id) : []),
    [state.data, activeQuarter],
  );
  const qKrs = useMemo(
    () => (state.data && activeQuarter ? state.data.keyResults.filter((k) => k.quarterId === activeQuarter.id) : []),
    [state.data, activeQuarter],
  );
  const evaluated = useMemo(
    () => (state.data ? evaluateObjectives(qObjectives, qKrs, state.data.checkIns, currentWeek, now) : []),
    [state.data, qObjectives, qKrs, currentWeek, now],
  );

  const selectedObjId = krObjectiveId || qObjectives[0]?.id || '';
  const previewScore = computeKrScore(Number(krStart) || 0, Number(krTarget) || 0, Number(krSample) || 0);
  const previewBeads = computeBeadsLit(previewScore);

  async function handleCreateObjective(e: React.FormEvent) {
    e.preventDefault();
    if (!activeQuarter) return;
    setObjError(null);
    setObjSaving(true);
    try {
      const created = await createObjective(store, me, {
        quarterId: activeQuarter.id,
        title: objTitle,
        team: objTeam,
        rationale: objRationale,
      });
      setObjTitle('');
      setObjRationale('');
      setKrObjectiveId(created.id);
      await state.reload();
    } catch (err) {
      setObjError(err instanceof Error ? err.message : 'Could not create objective.');
    } finally {
      setObjSaving(false);
    }
  }

  async function handleCreateKr(e: React.FormEvent) {
    e.preventDefault();
    if (!activeQuarter) return;
    const obj = qObjectives.find((o) => o.id === selectedObjId);
    if (!obj) {
      setKrError('Select an objective first.');
      return;
    }
    setKrError(null);
    setKrSaving(true);
    try {
      await createKeyResult(
        store,
        me,
        activeQuarter,
        obj,
        {
          title: krTitle,
          startValue: Number(krStart),
          targetValue: Number(krTarget),
          unit: krUnit,
          commitment: krCommitment,
          weight: Number(krWeight),
        },
        now,
      );
      setKrTitle('');
      await state.reload();
    } catch (err) {
      setKrError(err instanceof Error ? err.message : 'Could not create key result.');
    } finally {
      setKrSaving(false);
    }
  }

  function startEditTarget(kr: KeyResult) {
    setEditKr(kr);
    setEditStart(String(kr.startValue));
    setEditTarget(String(kr.targetValue));
    setUnfreezeReason('');
    setEditError(null);
    setEditNotice(null);
  }

  async function handleOwnerTargetEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!activeQuarter || !editKr) return;
    setEditError(null);
    setEditNotice(null);
    try {
      await updateKeyResultTarget(
        store,
        me,
        activeQuarter,
        editKr,
        { startValue: Number(editStart), targetValue: Number(editTarget) },
        now,
      );
      setEditNotice('Target updated.');
      setEditKr(null);
      await state.reload();
    } catch (err) {
      setEditError(err instanceof Error ? err.message : 'Target edit refused.');
    }
  }

  async function handleLeadUnfreeze() {
    if (!editKr || !state.data) return;
    setEditError(null);
    setEditNotice(null);
    const cis = state.data.checkIns.filter((c) => c.keyResultId === editKr.id);
    const latest = cis[cis.length - 1];
    try {
      await unfreezeKeyResultTarget(
        store,
        me,
        editKr,
        {
          startValue: Number(editStart),
          targetValue: Number(editTarget),
          reason: unfreezeReason,
          currentValue: latest ? latest.value : editKr.startValue,
          confidence: latest ? latest.confidence : 5,
        },
        now,
      );
      setEditNotice('Target unfrozen and audit note recorded.');
      setEditKr(null);
      await state.reload();
    } catch (err) {
      setEditError(err instanceof Error ? err.message : 'Unfreeze refused.');
    }
  }

  return (
    <AppShell>
      <div className="mx-auto max-w-6xl space-y-6 p-4 sm:p-6">
        <PageHeader
          title="Bead work"
          meta={activeQuarter ? `${activeQuarter.label} · Week ${currentWeek} · Targets freeze at week 3` : undefined}
        />

        <DataState state={state}>
          {() => (
            <div className="space-y-6">
              <div className="grid gap-6 lg:grid-cols-2">
                <Section title="Draft key result with live bead preview">
                  <form onSubmit={handleCreateKr} className="space-y-4">
                    <Field label="Objective" htmlFor="kr-obj">
                      <Select id="kr-obj" value={selectedObjId} onChange={(e) => setKrObjectiveId(e.target.value)}>
                        {qObjectives.map((o) => (
                          <option key={o.id} value={o.id}>
                            {o.team}: {o.title}
                          </option>
                        ))}
                      </Select>
                    </Field>
                    <Field label="Key result title" htmlFor="kr-title">
                      <Input
                        id="kr-title"
                        value={krTitle}
                        onChange={(e) => setKrTitle(e.target.value)}
                        placeholder="e.g. Reduce p95 checkout latency from 12s to 4s"
                        required
                      />
                    </Field>
                    <div className="grid grid-cols-3 gap-3">
                      <Field label="Start value" htmlFor="kr-start">
                        <Input
                          id="kr-start"
                          type="number"
                          step="any"
                          value={krStart}
                          onChange={(e) => setKrStart(e.target.value)}
                        />
                      </Field>
                      <Field label="Target value" htmlFor="kr-target">
                        <Input
                          id="kr-target"
                          type="number"
                          step="any"
                          value={krTarget}
                          onChange={(e) => setKrTarget(e.target.value)}
                        />
                      </Field>
                      <Field label="Unit" htmlFor="kr-unit">
                        <Input id="kr-unit" value={krUnit} onChange={(e) => setKrUnit(e.target.value)} />
                      </Field>
                    </div>
                    <div className="grid grid-cols-3 gap-3">
                      <Field label="Commitment" htmlFor="kr-commit">
                        <Select
                          id="kr-commit"
                          value={krCommitment}
                          onChange={(e) => setKrCommitment(e.target.value as KrCommitment)}
                        >
                          <option value="committed">Committed (1.0)</option>
                          <option value="aspirational">Aspirational (0.7)</option>
                        </Select>
                      </Field>
                      <Field label="Weight (1–5)" htmlFor="kr-weight">
                        <Input
                          id="kr-weight"
                          type="number"
                          min={1}
                          max={5}
                          value={krWeight}
                          onChange={(e) => setKrWeight(e.target.value)}
                        />
                      </Field>
                      <Field label="Sample value" htmlFor="kr-sample">
                        <Input
                          id="kr-sample"
                          type="number"
                          step="any"
                          value={krSample}
                          onChange={(e) => setKrSample(e.target.value)}
                        />
                      </Field>
                    </div>

                    <StatStrip>
                      <Stat label="Preview score" value={previewScore.toFixed(2)} />
                      <Stat label="Beads lit" value={`${previewBeads}/10`} />
                      <Stat label="Pass bar" value={krCommitment === 'aspirational' ? '0.70' : '1.00'} />
                    </StatStrip>

                    {krError && <InlineError error={krError} />}
                    <Button type="submit" disabled={krSaving}>
                      {krSaving ? 'Adding…' : 'Add key result'}
                    </Button>
                  </form>
                </Section>

                <Section title="Draft objective">
                  <form onSubmit={handleCreateObjective} className="space-y-4">
                    <Field label="Team" htmlFor="obj-team">
                      <Input id="obj-team" value={objTeam} onChange={(e) => setObjTeam(e.target.value)} required />
                    </Field>
                    <Field label="Objective title" htmlFor="obj-title">
                      <Input
                        id="obj-title"
                        value={objTitle}
                        onChange={(e) => setObjTitle(e.target.value)}
                        placeholder="e.g. Make checkout predictable under peak load"
                        required
                      />
                    </Field>
                    <Field label="Rationale" htmlFor="obj-rationale">
                      <TextArea
                        id="obj-rationale"
                        rows={3}
                        value={objRationale}
                        onChange={(e) => setObjRationale(e.target.value)}
                        placeholder="Why this matters this quarter"
                      />
                    </Field>
                    {objError && <InlineError error={objError} />}
                    <Button type="submit" variant="secondary" disabled={objSaving}>
                      {objSaving ? 'Creating…' : 'Create objective'}
                    </Button>
                  </form>
                </Section>
              </div>

              {editKr && (
                <Section title={`Target governance: ${editKr.title}`}>
                  <form onSubmit={handleOwnerTargetEdit} className="space-y-4">
                    <div className="grid gap-3 sm:grid-cols-2">
                      <Field label="Edit start value" htmlFor="edit-start">
                        <Input
                          id="edit-start"
                          type="number"
                          step="any"
                          value={editStart}
                          onChange={(e) => setEditStart(e.target.value)}
                        />
                      </Field>
                      <Field label="Edit target value" htmlFor="edit-target">
                        <Input
                          id="edit-target"
                          type="number"
                          step="any"
                          value={editTarget}
                          onChange={(e) => setEditTarget(e.target.value)}
                        />
                      </Field>
                    </div>
                    <Field label="Lead unfreeze reason (20+ chars)" htmlFor="unfreeze-reason">
                      <TextArea
                        id="unfreeze-reason"
                        rows={2}
                        value={unfreezeReason}
                        onChange={(e) => setUnfreezeReason(e.target.value)}
                        placeholder="Explain why the frozen target is being adjusted…"
                      />
                    </Field>
                    {editError && <InlineError error={editError} />}
                    <div className="flex flex-wrap gap-2">
                      <Button type="submit" variant="secondary">
                        Save target (owner)
                      </Button>
                      <Button type="button" onClick={handleLeadUnfreeze}>
                        Unfreeze &amp; update (lead)
                      </Button>
                      <Button type="button" variant="ghost" onClick={() => setEditKr(null)}>
                        Cancel
                      </Button>
                    </div>
                  </form>
                </Section>
              )}

              {editNotice && (
                <div className="rounded-lg border border-border bg-surface px-4 py-3 text-sm text-fg">
                  {editNotice}
                </div>
              )}

              <Section title="Active key results & freeze status">
                <TableWrap>
                  <Table>
                    <thead>
                      <Tr>
                        <Th>Key result</Th>
                        <Th>Range</Th>
                        <Th>Bar</Th>
                        <Th>Freeze</Th>
                        <Th>Action</Th>
                      </Tr>
                    </thead>
                    <tbody>
                      {evaluated.flatMap((o) =>
                        o.krs.map(({ kr }) => (
                          <Tr key={kr.id}>
                            <Td>
                              <div className="font-medium text-fg">{kr.title}</div>
                              <div className="text-xs text-muted">{o.objective.team}</div>
                            </Td>
                            <Td>
                              <span className="font-mono text-xs">
                                {kr.startValue} → {kr.targetValue} {kr.unit}
                              </span>
                            </Td>
                            <Td>
                              <Badge tone={kr.commitment === 'aspirational' ? 'info' : 'neutral'}>
                                {kr.commitment}
                              </Badge>
                            </Td>
                            <Td>
                              <Badge tone={kr.frozen || currentWeek >= 3 ? 'warn' : 'ok'}>
                                {kr.frozen || currentWeek >= 3 ? 'Frozen' : 'Open'}
                              </Badge>
                            </Td>
                            <Td>
                              <Button size="sm" variant="secondary" onClick={() => startEditTarget(kr)}>
                                Edit target
                              </Button>
                            </Td>
                          </Tr>
                        )),
                      )}
                    </tbody>
                  </Table>
                </TableWrap>
              </Section>
            </div>
          )}
        </DataState>
      </div>
    </AppShell>
  );
}
