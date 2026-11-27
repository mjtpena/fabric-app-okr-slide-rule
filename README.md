# Slide Rule (OKR cadence)

An OKR tracker built around the weekly check-in: scores are computed from start and target values, committed and aspirational key results are graded by different bars, targets freeze after week two, and the quarter ends with a grading session that shows whether the team sandbagged or reached for the moon.

![Screenshot](apps/okr-slide-rule/docs/screenshot.png)


## This repository

```text
apps/okr-slide-rule/   the app: React + Vite frontend, Rayfin data model (rayfin/), tests, demo walkthrough
shared/         shared package (@x10/shared): data store, sign-in runtime, UI kit, charts
tools/          deploy, seed, SQL and secrets-check scripts
```

Quick start (no Fabric tenant needed, runs in demo mode with sample data):

```bash
npm install
npm run dev
```

## 1. The problem and rules it supports

Quarterly OKRs are often written in week one and graded from memory in week thirteen. Targets drift upward in week four, committed and aspirational key results receive the same 0.7 verdict, and "confidence: high" is typed next to a number that says otherwise.

Slide Rule enforces five explicit cadence rules:
- **Score & beads:** `clamp((value - start) / (target - start), 0, 1)` (supporting decreasing targets); beads lit = `round(score * 10)`.
- **Separate grading bars:** Aspirational hits at `0.7`, committed hits at `1.0`. Team calibration flags sandbagging (aspirational mean > `0.85`), unrealistic (< `0.40`), and wishful commitments (committed hit rate < `80%`).
- **Pace & velocity:** Expected score at week `w` of 13 is `w / 13`; velocity averages the last 3 check-ins; stalled when movement is `< 0.02` over 3 weeks.
- **Optimism gap:** Flagged when `confidence / 10 - min(1, projected / passBar) > 0.3`.
- **Target freeze:** Targets freeze from week 3 (`FREEZE_WEEK = 3`). Only the quarter lead can unfreeze a target with a reason of at least 20 characters recorded in the check-in log.

## 2. What it looks like

A precision boxwood-and-brass duplex slide rule on a dark baize desk (with a designed light parchment-and-baize variant). Each Objective is a stock bank, each Key Result a sliding tongue with ten brass vernier beads and a vernier marker against a translucent glass hairline cursor at the current week.

- **Lenses (1–5):** Pace gap, Confidence, Freshness, Owner, Target drift.
- **Tools:** **Bead work** (draft objectives/KRs with live bead preview and target freeze/unfreeze), **Weekly slide** (batch weekly check-ins), **Counting house** (quarter grading and team calibration), **Frame check** (quarter-over-quarter comparison).
- **Fallbacks:** Accessible list view (`ViewToggle`), reduced-motion support, and pure SVG rendering (`?nowebgl` compatible).

## 3. Prerequisites

- Microsoft Fabric Apps workload enabled in a workspace on a Fabric capacity
- Edit permission on the workspace
- Node.js 20+

## 4. Run locally

```bash
# At repo root
npm install

# Demo mode (in-memory seed + persona switcher) on port 5333
npm run dev -w @x10/okr-slide-rule

# Fabric local dev mode
npm run dev:fabric -w @x10/okr-slide-rule
```

## 5. Deploy

```bash
cd apps/okr-slide-rule
npx rayfin up --workspace-id <workspace-id>
```

## 6. Seed

```bash
cd apps/okr-slide-rule
npm run seed:fabric -- --admin-email you@org.com
```

The first persona (`Quarter lead`) is seeded as admin. Additional leads can be promoted via the `Person` table (`isAdmin = true`).

## 7. How it works

| Entity | Purpose | Row security |
| --- | --- | --- |
| `Quarter` | Active & closed 13-week quarters | Read all authenticated; write `claims.sub.eq(item.leadSub)` + admin check in domain |
| `Objective` | Team objectives | Read all authenticated; write `claims.sub.eq(item.ownerSub)` |
| `KeyResult` | Measurable KRs with start/target/commitment/freeze | Read all authenticated; write `claims.sub.eq(item.ownerSub)` |
| `KrCheckIn` | Weekly value, confidence, and audit notes | Read all authenticated; write `claims.sub.eq(item.ownerSub)` |

## 8. Known limits

- Admin-only unfreeze and quarter status transitions are enforced in `src/domain/okrs.ts` in addition to row-level owner/lead policies.
- Supports weekly OKR cadence and calibration reviews; not formal HR or performance-evaluation advice.

## 9. Later

- Slack/Teams Thursday check-in reminders
- CSV export of quarter calibration packets

## 10. Gallery

**Title:** `12 Days of Fabric Apps: Day 11.1 – Slide Rule`

**Blurb:** Quarterly OKRs fail when targets drift and confidence ratings disconnect from actual progress. Slide Rule turns OKR cadence into a precision brass slide rule built on Microsoft Fabric Apps for AI at Work. Each key result slides along a ten-bead vernier against the current week hairline, flagging stalled wires, optimism gaps, and stale check-ins. Targets freeze in week three unless a lead unfreezes them with a logged reason, and quarter close separates aspirational hits from committed bars with team calibration verdicts.

**Tags:** `Partner | 12 Days of Fabric Apps`

## License

MIT. See [LICENSE](LICENSE).
