import type { DemoScript } from '@x10/shared/demo';

export const script: DemoScript = {
  title: 'Slide Rule — OKR cadence & honest grading',
  scenes: [
    {
      id: 'step-1',
      say: ['Every winter workshop keeps a brass slide rule on the bench so measurements stay honest.'],
      run: async (h) => {
        await h.goto('/');
      },
    },
    {
      id: 'step-2',
      say: ['Slide Rule brings that same precision to quarterly OKRs, anchored to weekly check-ins instead of week-thirteen memory.'],
      run: async (h) => {
        await h.goto('/');
      },
    },
    {
      id: 'step-3',
      say: ['Each objective is a boxwood stock bank, and each key result is a sliding tongue with ten vernier beads.'],
      run: async (h) => {
        await h.goto('/');
      },
    },
    {
      id: 'step-4',
      say: ['The vertical glass hairline marks expected linear pace for week seven of thirteen.'],
      run: async (h) => {
        await h.goto('/');
      },
    },
    {
      id: 'step-5',
      say: ['Switching to the Confidence lens highlights optimism gaps where high confidence disagrees with projected pace.'],
      run: async (h) => {
        const page = h.page;
        await h.goto('/');
        await h.click(page.getByRole('radiogroup', { name: 'Lens' }).getByRole('radio', { name: /Confidence/ }));
      },
    },
    {
      id: 'step-6',
      say: ['Selecting the flagged item in Today focuses the exact tongue whose confidence is nine against a forty percent projection.'],
      run: async (h) => {
        const page = h.page;
        await h.goto('/');
        await h.click(page.getByRole('button', { name: /Increase day-7 workspace activation rate/ }));
      },
    },
    {
      id: 'step-7',
      say: ['The list view exposes the same beads, scores, and optimism flags in an accessible table.'],
      run: async (h) => {
        const page = h.page;
        await h.goto('/');
        await h.click(page.getByRole('radio', { name: 'List' }));
      },
    },
    {
      id: 'step-8',
      say: ['View-as switches immediately between the quarter lead overview and an individual owner’s key results.'],
      run: async (h) => {
        const page = h.page;
        await h.goto('/');
        await h.click(page.getByRole('radio', { name: 'Rule' }));
        await h.click(page.getByRole('button', { name: /My KRs/ }));
      },
    },
    {
      id: 'step-9',
      say: ['In Bead work, teams draft objectives and key results with a live preview of score and lit beads.'],
      run: async (h) => {
        await h.goto('/beads');
      },
    },
    {
      id: 'step-10',
      say: ['From week three onward, targets are frozen for owners; only the quarter lead can unfreeze a target with a twenty-character audit reason.'],
      run: async (h) => {
        await h.goto('/beads');
      },
    },
    {
      id: 'step-11',
      say: ['Weekly slide puts all of an owner’s wires in one sheet so every Friday check-in takes two minutes.'],
      run: async (h) => {
        await h.goto('/checkin');
      },
    },
    {
      id: 'step-12',
      say: ['At quarter close, Counting house applies separate bars: zero point seven for aspirational, one point zero for committed.'],
      run: async (h) => {
        await h.goto('/grading');
      },
    },
    {
      id: 'step-13',
      say: ['Team calibration verdicts flag sandbagging above zero point eight five and wishful commitments below eighty percent.'],
      run: async (h) => {
        await h.goto('/grading');
      },
    },
    {
      id: 'step-14',
      say: ['Frame check compares this quarter against the last closed quarter so calibration improves over time.'],
      run: async (h) => {
        await h.goto('/compare');
      },
    },
  ],
};
