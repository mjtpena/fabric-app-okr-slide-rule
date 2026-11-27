import { AppShell } from '@x10/shared/runtime';
import { PageHeader, Section, Stat, StatStrip } from '@x10/shared/ui';

import {
  ASPIRATIONAL_PASS,
  COMMITTED_PASS,
  COMMITTED_WISHES_BAR,
  FREEZE_WEEK,
  OPTIMISM_GAP,
  QUARTER_WEEKS,
  SANDBAG_BAR,
  STALE_DAYS,
  UNFREEZE_REASON_MIN,
  UNREALISTIC_BAR,
  VELOCITY_WEEKS,
} from '../domain/config';

export function AboutPage() {
  return (
    <AppShell>
      <div className="mx-auto max-w-4xl space-y-6 p-4 sm:p-6">
        <PageHeader title="About Slide Rule" meta="OKR cadence & honest grading" />

        <Section title="Why Slide Rule">
          <p className="text-sm leading-relaxed text-muted">
            Quarterly OKRs are often written in week one and graded from memory in week thirteen. Slide Rule anchors
            every key result to weekly check-ins, computes scores from start and target values, applies separate grading
            bars to committed and aspirational key results, freezes targets after week two, and calibrates teams at
            quarter close so sandbagging and wishful commitments are visible.
          </p>
        </Section>

        <Section title="Scoring & calibration thresholds">
          <StatStrip>
            <Stat label="Quarter length" value={`${QUARTER_WEEKS} weeks`} />
            <Stat label="Aspirational bar" value={ASPIRATIONAL_PASS.toFixed(1)} />
            <Stat label="Committed bar" value={COMMITTED_PASS.toFixed(1)} />
            <Stat label="Target freeze" value={`Week ${FREEZE_WEEK}`} />
          </StatStrip>
          <ul className="mt-4 list-disc space-y-1.5 pl-5 text-sm text-muted">
            <li>
              <strong>Score:</strong> <code>clamp((value − start) / (target − start), 0, 1)</code>, supporting both
              increasing and decreasing key results; beads lit = <code>round(score × 10)</code>.
            </li>
            <li>
              <strong>Pace &amp; velocity:</strong> Expected score at week <em>w</em> is <code>w / 13</code>. Velocity
              uses the last {VELOCITY_WEEKS} check-ins; stalled when movement is under 0.02 over 3 weeks.
            </li>
            <li>
              <strong>Optimism gap:</strong> Flagged when <code>confidence/10 − min(1, projected/passBar)</code>{' '}
              exceeds {OPTIMISM_GAP.toFixed(1)}.
            </li>
            <li>
              <strong>Team calibration:</strong> Aspirational mean above {SANDBAG_BAR} = sandbagging; below{' '}
              {UNREALISTIC_BAR} = unrealistic; committed hit rate below {COMMITTED_WISHES_BAR * 100}% = commitments are
              wishes.
            </li>
            <li>
              <strong>Target governance:</strong> Targets freeze from week {FREEZE_WEEK}. Only the quarter lead can
              unfreeze with a reason of at least {UNFREEZE_REASON_MIN} characters. Check-ins older than {STALE_DAYS}{' '}
              days dim the vernier.
            </li>
          </ul>
        </Section>

        <Section title="Governance note">
          <p className="text-sm text-muted">
            Slide Rule supports weekly OKR cadence and team calibration reviews; it is a planning and measurement aid,
            not formal HR or performance-evaluation advice.
          </p>
        </Section>
      </div>
    </AppShell>
  );
}
