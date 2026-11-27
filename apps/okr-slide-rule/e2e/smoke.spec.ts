import { expect, test } from '@playwright/test';

import { openApp } from '@x10/shared/e2e';

const ADMIN = 'Alex Rivera';
const OWNER = 'Sam Taylor';

test.describe('Slide Rule E2E & Acceptance Criteria', () => {
  test('smoke: loads stage, switches lenses, focuses Today item, toggles list view, and supports ?nowebgl', async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(msg.text());
    });
    page.on('pageerror', (err) => errors.push(err.message));

    await openApp(page, '/?nowebgl=1', ADMIN);
    await expect(page.getByTestId('slide-rule-stage')).toBeVisible();

    // Switch lens to Confidence
    await page.getByRole('radiogroup', { name: 'Lens' }).getByRole('radio', { name: /Confidence/ }).click();

    // AC4: Seeded optimism-gap check-in appears in Today and focuses
    const phone = (page.viewportSize()?.width ?? 1280) < 768;
    if (phone) {
      await page.getByRole('button', { name: /^Today/ }).click();
    }
    const optBtn = page.getByRole('button', { name: /Increase day-7 workspace activation rate/ });
    await expect(optBtn).toBeVisible();
    await optBtn.click();

    // Switch to List view and verify AC1: decreasing KR (12 -> 4, value 8) shows 5/10 beads and 0.50 score
    await page.getByRole('radio', { name: 'List' }).click();
    const row = page.locator('tr', { hasText: 'Reduce p95 checkout latency from 12s to 4s' });
    await expect(row).toBeVisible();
    await expect(row).toContainText('5/10');
    await expect(row).toContainText('0.50');

    expect(errors).toEqual([]);
  });

  test('AC2: Counting house grades 0.7 as Hit for aspirational and Miss for committed', async ({ page }) => {
    await openApp(page, '/grading', ADMIN);
    // Active quarter has "Maintain post-resolution CSAT at 95%" (aspirational, score 0.70 -> Hit)
    const aspRow = page.locator('tr', { hasText: 'Maintain post-resolution CSAT at 95%' });
    await expect(aspRow).toContainText('0.70');
    await expect(aspRow).toContainText('Hit');

    // Active quarter also has "Ship 20 paper-cut fixes nominated by support" (committed, score 0.70 -> Miss)
    const comRow = page.locator('tr', { hasText: 'Ship 20 paper-cut fixes nominated by support' });
    await expect(comRow).toContainText('0.70');
    await expect(comRow).toContainText('Miss');
  });

  test('AC3: Owner editing a frozen target in week 7 is refused; lead can unfreeze with 20+ char reason', async ({
    page,
  }) => {
    // Owner attempt refused
    await openApp(page, '/beads', OWNER);
    const krRow = page.locator('tr', { hasText: 'Reduce p95 checkout latency from 12s to 4s' });
    await krRow.getByRole('button', { name: 'Edit target' }).click();
    await page.getByLabel('Edit target value').fill('5');
    await page.getByRole('button', { name: 'Save target (owner)' }).click();
    await expect(page.getByText(/Targets are frozen from week 3/)).toBeVisible();

    // Lead unfreeze succeeds with 20+ char reason
    await openApp(page, '/beads', ADMIN);
    const leadRow = page.locator('tr', { hasText: 'Reduce p95 checkout latency from 12s to 4s' });
    await leadRow.getByRole('button', { name: 'Edit target' }).click();
    await page.getByLabel('Edit target value').fill('3.5');
    await page
      .getByLabel(/Lead unfreeze reason/)
      .fill('Approved revised p95 SLA target after architecture review.');
    await page.getByRole('button', { name: 'Unfreeze & update (lead)' }).click();
    await expect(page.getByText(/Target unfrozen and audit note recorded/)).toBeVisible();
  });
});
