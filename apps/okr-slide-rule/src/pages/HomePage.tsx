import { useCallback, useMemo, useState } from 'react';

import { useAsync, usePolling } from '@x10/shared/lib';
import { AppShell, useApp } from '@x10/shared/runtime';
import {
  Badge,
  DataState,
  Legend,
  LensBar,
  StagePage,
  Table,
  TableWrap,
  Td,
  Th,
  TodayPanel,
  Tr,
  ViewAsSwitch,
  ViewToggle,
  useHotkeys,
  type LensOption,
  type TodayItem,
} from '@x10/shared/ui';

import { loadOkrSnapshot } from '../domain/okrs';
import { evaluateObjectives, quarterWeekAt } from '../domain/rules';
import type { Schema } from '../model';
import { SlideRuleStage, type SlideLens } from '../stage/SlideRuleStage';

const LENSES: LensOption<SlideLens>[] = [
  { value: 'pace', label: 'Pace gap' },
  { value: 'confidence', label: 'Confidence' },
  { value: 'freshness', label: 'Freshness' },
  { value: 'owner', label: 'Owner' },
  { value: 'drift', label: 'Target drift' },
];

export function HomePage() {
  const { store, me } = useApp<Schema>();
  const [view, setView] = useState<'stage' | 'list'>('stage');
  const [lens, setLens] = useState<SlideLens>('pace');
  const [roleMode, setRoleMode] = useState<'lead' | 'owner'>('lead');
  const [focusedKrId, setFocusedKrId] = useState<string | null>(null);

  const load = useCallback(() => loadOkrSnapshot(store), [store]);
  const state = useAsync(load, [load]);
  usePolling(state.reload, 5000);

  useHotkeys({
    '1': () => setLens('pace'),
    '2': () => setLens('confidence'),
    '3': () => setLens('freshness'),
    '4': () => setLens('owner'),
    '5': () => setLens('drift'),
    v: () => setRoleMode((r) => (r === 'lead' ? 'owner' : 'lead')),
    Escape: () => setFocusedKrId(null),
  });

  const now = useMemo(() => new Date(), []);

  const legendItems = useMemo(() => {
    if (lens === 'pace') {
      return [
        { label: 'On pace', color: '#5c8a68' },
        { label: 'Watch (≥80% bar)', color: '#c99738' },
        { label: 'Off pace', color: '#b8563c' },
        { label: 'Stalled (3w)', color: '#8c7a6b' },
      ];
    }
    if (lens === 'confidence') {
      return [
        { label: 'Optimism gap (>0.3)', color: '#c2593f' },
        { label: 'High confidence (7–10)', color: '#5c8a68' },
        { label: 'Moderate (5–6)', color: '#c99738' },
      ];
    }
    if (lens === 'freshness') {
      return [
        { label: 'Fresh (≤10d)', color: '#5c8a68' },
        { label: 'Stale (>10d)', color: '#b8563c' },
      ];
    }
    if (lens === 'drift') {
      return [
        { label: 'Unfrozen target', color: '#c99738' },
        { label: 'Frozen since W3', color: '#6b7d75' },
      ];
    }
    return [
      { label: 'Platform', color: '#b07d4f' },
      { label: 'Growth', color: '#6b8f71' },
      { label: 'Data', color: '#5a7ea6' },
      { label: 'Support', color: '#9b6b8a' },
    ];
  }, [lens]);

  return (
    <AppShell immersive>
      <DataState state={state}>
        {(data) => {
          const activeQuarter =
            data.quarters.find((q) => q.status === 'active') ?? data.quarters[0];
          const currentWeek = quarterWeekAt(activeQuarter, now);
          const qObjectives = data.objectives.filter((o) => o.quarterId === activeQuarter.id);
          const qKrs = data.keyResults.filter((k) => k.quarterId === activeQuarter.id);
          const evaluated = evaluateObjectives(qObjectives, qKrs, data.checkIns, currentWeek, now);

          const allKrs = evaluated.flatMap((o) =>
            o.krs.map((item) => ({
              ...item,
              objective: o.objective,
            })),
          );

          const todayItems: TodayItem[] = [];
          for (const item of allKrs) {
            if (item.metrics.optimismFlagged) {
              todayItems.push({
                id: item.kr.id,
                title: item.kr.title,
                meta: `Optimism gap · conf ${item.metrics.latestConfidence}/10 vs proj ${(item.metrics.projectedEnd * 100).toFixed(0)}%`,
                severity: 'bad',
              });
            } else if (item.metrics.stalled) {
              todayItems.push({
                id: item.kr.id,
                title: item.kr.title,
                meta: `Stalled for 3+ weeks · score ${item.metrics.score.toFixed(2)}`,
                severity: 'warn',
              });
            } else if (item.metrics.stale) {
              todayItems.push({
                id: item.kr.id,
                title: item.kr.title,
                meta: `Stale check-in · ${item.metrics.daysSinceCheckIn}d since last reading`,
                severity: 'warn',
              });
            } else if (item.metrics.paceState === 'off_pace') {
              todayItems.push({
                id: item.kr.id,
                title: item.kr.title,
                meta: `Behind pace · ${item.metrics.beadsLit}/10 beads`,
                severity: 'warn',
              });
            }
          }
          const today = todayItems.slice(0, 5);

          return (
            <StagePage
              label="Slide rule"
              view={view}
              title={`${activeQuarter.label} · Week ${currentWeek} of 13`}
              meta={`${evaluated.length} objectives · ${allKrs.length} key results`}
              breadcrumb={
                focusedKrId
                  ? [
                      { label: activeQuarter.label, onClick: () => setFocusedKrId(null) },
                      {
                        label:
                          allKrs.find((k) => k.kr.id === focusedKrId)?.kr.title.slice(0, 32) ??
                          'Key result',
                      },
                    ]
                  : [{ label: activeQuarter.label }]
              }
              topRight={
                <ViewToggle
                  value={view}
                  onChange={setView}
                  stageLabel="Rule"
                  glass={view === 'stage'}
                />
              }
              lenses={<LensBar lenses={LENSES} value={lens} onChange={setLens} />}
              legend={<Legend title="Vernier key" items={legendItems} collapsible />}
              bottomRight={
                <ViewAsSwitch
                  options={[
                    { value: 'lead', label: 'Quarter lead' },
                    { value: 'owner', label: 'My KRs' },
                  ]}
                  value={roleMode}
                  onChange={setRoleMode}
                />
              }
              side={
                <TodayPanel
                  bare
                  items={today}
                  activeId={focusedKrId}
                  onSelect={(item) => setFocusedKrId(item.id === focusedKrId ? null : item.id)}
                />
              }
              sideCount={today.length}
              stage={
                <SlideRuleStage
                  objectives={evaluated}
                  currentWeek={currentWeek}
                  lens={lens}
                  focusedKrId={focusedKrId}
                  onSelectKr={(id) => setFocusedKrId(id === focusedKrId ? null : id)}
                  roleFilterSub={roleMode === 'owner' ? me.sub : null}
                />
              }
              list={
                <div className="mx-auto max-w-6xl p-4 sm:p-6">
                  <TableWrap>
                    <Table>
                      <thead>
                        <Tr>
                          <Th>Team / Objective</Th>
                          <Th>Key result</Th>
                          <Th>Bar</Th>
                          <Th numeric>Beads</Th>
                          <Th numeric>Score</Th>
                          <Th numeric>Projected</Th>
                          <Th numeric>Conf</Th>
                          <Th>Status</Th>
                        </Tr>
                      </thead>
                      <tbody>
                        {allKrs.map(({ kr, objective, metrics }) => (
                          <Tr
                            key={kr.id}
                            onClick={() => setFocusedKrId(kr.id)}
                            className={focusedKrId === kr.id ? 'bg-accent-3/40' : undefined}
                          >
                            <Td>
                              <div className="font-medium text-fg">{objective.team}</div>
                              <div className="text-xs text-muted">{objective.ownerName}</div>
                            </Td>
                            <Td>
                              <div className="font-medium text-fg">{kr.title}</div>
                              <div className="text-xs text-muted">
                                {kr.startValue} → {kr.targetValue} {kr.unit}
                              </div>
                            </Td>
                            <Td>
                              <Badge tone={kr.commitment === 'aspirational' ? 'info' : 'neutral'}>
                                {kr.commitment}
                              </Badge>
                            </Td>
                            <Td numeric>{metrics.beadsLit}/10</Td>
                            <Td numeric>{metrics.score.toFixed(2)}</Td>
                            <Td numeric>{metrics.projectedEnd.toFixed(2)}</Td>
                            <Td numeric>{metrics.latestConfidence}/10</Td>
                            <Td>
                              <div className="flex flex-wrap gap-1">
                                <Badge
                                  tone={
                                    metrics.paceState === 'on_pace'
                                      ? 'ok'
                                      : metrics.paceState === 'watch'
                                        ? 'warn'
                                        : 'bad'
                                  }
                                >
                                  {metrics.paceState.replace('_', ' ')}
                                </Badge>
                                {metrics.optimismFlagged && <Badge tone="bad">Optimism gap</Badge>}
                                {metrics.stale && <Badge tone="warn">Stale</Badge>}
                              </div>
                            </Td>
                          </Tr>
                        ))}
                      </tbody>
                    </Table>
                  </TableWrap>
                </div>
              }
            />
          );
        }}
      </DataState>
    </AppShell>
  );
}
