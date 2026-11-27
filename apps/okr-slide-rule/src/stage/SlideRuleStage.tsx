import { useMemo } from 'react';

import { useReducedMotion, useThemeColors } from '@x10/shared/ui';

import type { EvaluatedObjective } from '../domain/rules';

export type SlideLens = 'pace' | 'confidence' | 'freshness' | 'owner' | 'drift';

interface Props {
  objectives: EvaluatedObjective[];
  currentWeek: number;
  lens: SlideLens;
  focusedKrId: string | null;
  onSelectKr: (krId: string) => void;
  roleFilterSub: string | null;
}

const TEAM_TINTS = ['#b07d4f', '#6b8f71', '#5a7ea6', '#9b6b8a'];

export function SlideRuleStage({
  objectives,
  currentWeek,
  lens,
  focusedKrId,
  onSelectKr,
  roleFilterSub,
}: Props) {
  const reducedMotion = useReducedMotion();
  const colors = useThemeColors();

  // Flatten into stock banks (Objectives) and sliding tongues (Key Results)
  const visibleObjectives = useMemo(() => {
    if (!roleFilterSub) return objectives;
    return objectives
      .map((o) => ({
        ...o,
        krs: o.krs.filter((k) => k.kr.ownerSub === roleFilterSub),
      }))
      .filter((o) => o.krs.length > 0);
  }, [objectives, roleFilterSub]);

  const dark = colors.dark;
  // Baize desk & boxwood/brass instrument palette (festive in materials & light, never kitsch)
  const deskBg = dark ? '#121916' : '#e8e2d5';
  const deskGrid = dark ? 'rgba(215, 190, 145, 0.05)' : 'rgba(92, 70, 42, 0.06)';
  const stockFill = dark ? '#2a2219' : '#f5ebd6';
  const stockStroke = dark ? '#6e5638' : '#b89b6e';
  const tongueFill = dark ? '#211b14' : '#fdf8ec';
  const brassHi = dark ? '#e0b86b' : '#c49138';
  const brassLo = dark ? '#8c6930' : '#7a561e';
  const inkMain = dark ? '#f0e6d2' : '#261d13';
  const inkMuted = dark ? '#a89a82' : '#6c5d49';
  const cursorFill = dark ? 'rgba(224, 184, 107, 0.14)' : 'rgba(196, 145, 56, 0.14)';
  const cursorLine = dark ? '#f0c878' : '#9c6b1c';

  const padX = 56;
  const labelW = 240;
  const scaleX = padX + labelW;
  const scaleW = 540;
  const endCapW = 28;
  const totalW = scaleX + scaleW + endCapW + 40;

  const rowH = 34;
  const bankHeaderH = 26;
  const bankGap = 14;
  const topY = 74;

  // Compute vertical layout
  let yCursor = topY;
  const layout = visibleObjectives.map((obj, objIdx) => {
    const startY = yCursor;
    yCursor += bankHeaderH;
    const rows = obj.krs.map((item) => {
      const ry = yCursor;
      yCursor += rowH;
      return { ...item, y: ry };
    });
    const height = yCursor - startY + 6;
    yCursor += bankGap;
    return { ...obj, objIdx, startY, height, rows };
  });

  const totalH = Math.max(420, yCursor + 42);
  const expectedRatio = Math.min(1, Math.max(0, currentWeek / 13));
  const cursorX = scaleX + expectedRatio * scaleW;

  const colorForItem = (item: EvaluatedObjective['krs'][number], objIdx: number): string => {
    const m = item.metrics;
    if (lens === 'pace') {
      if (m.paceState === 'on_pace') return '#5c8a68';
      if (m.paceState === 'watch') return '#c99738';
      if (m.paceState === 'stalled') return '#8c7a6b';
      return '#b8563c';
    }
    if (lens === 'confidence') {
      if (m.optimismFlagged) return '#c2593f';
      if (m.latestConfidence >= 7) return '#5c8a68';
      if (m.latestConfidence >= 5) return '#c99738';
      return '#7b6f63';
    }
    if (lens === 'freshness') {
      return m.stale ? '#b8563c' : '#5c8a68';
    }
    if (lens === 'drift') {
      return m.unfreezeCount > 0 ? '#c99738' : '#6b7d75';
    }
    return TEAM_TINTS[objIdx % TEAM_TINTS.length];
  };

  return (
    <div
      className="relative h-full w-[calc(100%-var(--side-w,0px))] overflow-auto select-none"
      style={{ background: deskBg }}
      data-testid="slide-rule-stage"
    >
      <svg
        viewBox={`0 0 ${totalW} ${totalH}`}
        className="mx-auto block w-full max-w-[1040px] px-3 py-4"
        role="img"
        aria-label={`Brass slide rule showing ${visibleObjectives.length} objectives at week ${currentWeek} of 13`}
      >
        <defs>
          <linearGradient id="brass-cap" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={brassHi} />
            <stop offset="50%" stopColor={brassLo} />
            <stop offset="100%" stopColor={brassHi} />
          </linearGradient>
          <pattern id="baize-grid" width="24" height="24" patternUnits="userSpaceOnUse">
            <path d="M 24 0 L 0 0 0 24" fill="none" stroke={deskGrid} strokeWidth="1" />
          </pattern>
        </defs>

        {/* Baize desk surface */}
        <rect x="0" y="0" width={totalW} height={totalH} fill="url(#baize-grid)" />

        {/* Top graduated scale header */}
        <g>
          <rect
            x={padX - 18}
            y={22}
            width={totalW - padX * 2 + 16}
            height={38}
            rx={6}
            fill={stockFill}
            stroke={stockStroke}
            strokeWidth={1.2}
          />
          {/* Left & right brass end-caps */}
          <rect x={padX - 18} y={22} width={14} height={38} rx={4} fill="url(#brass-cap)" />
          <rect x={scaleX + scaleW + 10} y={22} width={14} height={38} rx={4} fill="url(#brass-cap)" />

          <text
            x={padX + 8}
            y={45}
            fill={inkMain}
            fontSize="11"
            fontWeight="600"
            letterSpacing="0.08em"
            fontFamily="var(--font-mono, monospace)"
          >
            DUPLEX OKR RULE · W{currentWeek}/13
          </text>

          {/* 0.0 to 1.0 major ticks + 0.7 aspirational bar */}
          {Array.from({ length: 11 }, (_, i) => {
            const frac = i / 10;
            const tx = scaleX + frac * scaleW;
            const isMajor = i === 0 || i === 5 || i === 7 || i === 10;
            return (
              <g key={i}>
                <line
                  x1={tx}
                  y1={isMajor ? 26 : 36}
                  x2={tx}
                  y2={58}
                  stroke={i === 7 ? brassHi : stockStroke}
                  strokeWidth={isMajor ? 1.5 : 0.9}
                />
                <text
                  x={tx}
                  y={35}
                  textAnchor="middle"
                  fill={i === 7 ? brassHi : inkMuted}
                  fontSize="9.5"
                  fontFamily="var(--font-mono, monospace)"
                >
                  {(frac).toFixed(1)}
                </text>
              </g>
            );
          })}
        </g>

        {/* Objective stock banks & KR sliding tongues */}
        {layout.map((bank) => (
          <g key={bank.objective.id}>
            {/* Stock bank frame */}
            <rect
              x={padX - 18}
              y={bank.startY}
              width={totalW - padX * 2 + 16}
              height={bank.height}
              rx={6}
              fill={stockFill}
              stroke={stockStroke}
              strokeWidth={1}
            />
            {/* Brass rivets on left & right stock caps */}
            <circle cx={padX - 11} cy={bank.startY + 13} r={2.5} fill={brassHi} />
            <circle cx={scaleX + scaleW + 17} cy={bank.startY + 13} r={2.5} fill={brassHi} />

            {/* Bank header */}
            <text
              x={padX + 4}
              y={bank.startY + 17}
              fill={inkMain}
              fontSize="11.5"
              fontWeight="600"
            >
              {bank.objective.team} · {bank.objective.title.slice(0, 56)}
              {bank.objective.title.length > 56 ? '…' : ''}
            </text>
            <text
              x={scaleX + scaleW}
              y={bank.startY + 17}
              textAnchor="end"
              fill={brassHi}
              fontSize="10.5"
              fontWeight="600"
              fontFamily="var(--font-mono, monospace)"
            >
              OBJ {(bank.score * 100).toFixed(0)}%
            </text>

            {/* Sliding tongues (Key Results) */}
            {bank.rows.map((row) => {
              const isFocused = focusedKrId === row.kr.id;
              const markerX = scaleX + row.metrics.score * scaleW;
              const tone = colorForItem(row, bank.objIdx);
              const opacity = row.metrics.stale ? 0.55 : 1;

              return (
                <g
                  key={row.kr.id}
                  onClick={() => onSelectKr(row.kr.id)}
                  style={{ cursor: 'pointer', opacity }}
                  data-testid={`kr-tongue-${row.kr.id}`}
                >
                  {/* Tongue recess */}
                  <rect
                    x={padX - 6}
                    y={row.y + 2}
                    width={totalW - padX * 2 - 8}
                    height={rowH - 4}
                    rx={4}
                    fill={tongueFill}
                    stroke={isFocused ? brassHi : 'transparent'}
                    strokeWidth={isFocused ? 1.8 : 0}
                  />

                  {/* KR title + commitment tag */}
                  <text
                    x={padX + 4}
                    y={row.y + 15}
                    fill={inkMain}
                    fontSize="10.5"
                    fontWeight={isFocused ? '600' : '500'}
                  >
                    {row.kr.title.slice(0, 34)}
                    {row.kr.title.length > 34 ? '…' : ''}
                  </text>
                  <text
                    x={padX + 4}
                    y={row.y + 26}
                    fill={inkMuted}
                    fontSize="9"
                    fontFamily="var(--font-mono, monospace)"
                  >
                    {row.kr.commitment === 'aspirational' ? 'ASP 0.7' : 'COM 1.0'} · {row.metrics.beadsLit}/10 beads
                    {row.metrics.optimismFlagged ? ' · OPT!' : ''}
                    {row.metrics.stale ? ' · STALE' : ''}
                  </text>

                  {/* Wire track */}
                  <line
                    x1={scaleX}
                    y1={row.y + rowH / 2}
                    x2={scaleX + scaleW}
                    y2={row.y + rowH / 2}
                    stroke={stockStroke}
                    strokeWidth={1.2}
                  />

                  {/* 10 brass vernier beads */}
                  {Array.from({ length: 10 }, (_, b) => {
                    const bx = scaleX + ((b + 0.5) / 10) * scaleW;
                    const lit = b < row.metrics.beadsLit;
                    return (
                      <circle
                        key={b}
                        cx={bx}
                        cy={row.y + rowH / 2}
                        r={lit ? 4.2 : 2.4}
                        fill={lit ? tone : 'none'}
                        stroke={lit ? brassHi : stockStroke}
                        strokeWidth={lit ? 1.1 : 0.8}
                      />
                    );
                  })}

                  {/* Ghosted original tick if unfrozen/drifted */}
                  {row.metrics.unfreezeCount > 0 && (
                    <line
                      x1={scaleX + 0.75 * scaleW}
                      y1={row.y + 6}
                      x2={scaleX + 0.75 * scaleW}
                      y2={row.y + rowH - 6}
                      stroke={brassHi}
                      strokeDasharray="2 2"
                      strokeWidth={1.2}
                    />
                  )}

                  {/* Vernier brass marker at actual score */}
                  <g
                    transform={`translate(${markerX}, ${row.y + rowH / 2})`}
                    style={{
                      transition: reducedMotion ? 'none' : 'transform 280ms ease-out',
                    }}
                  >
                    <polygon
                      points="0,-9 5,0 0,9 -5,0"
                      fill={tone}
                      stroke={brassHi}
                      strokeWidth={1.2}
                    />
                  </g>

                  {/* Right numeric readout */}
                  <text
                    x={scaleX + scaleW + 10}
                    y={row.y + 20}
                    fill={inkMain}
                    fontSize="10"
                    fontWeight="600"
                    fontFamily="var(--font-mono, monospace)"
                  >
                    {row.metrics.score.toFixed(2)}
                  </text>
                </g>
              );
            })}
          </g>
        ))}

        {/* Translucent glass hairline cursor at current week expected pace */}
        <g pointerEvents="none">
          <rect
            x={cursorX - 11}
            y={16}
            width={22}
            height={totalH - 32}
            rx={4}
            fill={cursorFill}
            stroke={cursorLine}
            strokeWidth={0.9}
          />
          <line
            x1={cursorX}
            y1={16}
            x2={cursorX}
            y2={totalH - 16}
            stroke={cursorLine}
            strokeWidth={1.5}
          />
          <rect x={cursorX - 24} y={4} width={48} height={15} rx={3} fill={cursorLine} />
          <text
            x={cursorX}
            y={14.5}
            textAnchor="middle"
            fill={dark ? '#17120c' : '#fffdf8'}
            fontSize="9"
            fontWeight="700"
            fontFamily="var(--font-mono, monospace)"
          >
            W{currentWeek} {(expectedRatio * 100).toFixed(0)}%
          </text>
        </g>
      </svg>
    </div>
  );
}
