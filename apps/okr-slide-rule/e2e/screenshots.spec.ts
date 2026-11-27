import { test } from '@playwright/test';

import { openApp } from '@x10/shared/e2e';

const ADMIN = 'Alex Rivera';

test.describe('Slide Rule redesign screenshots', () => {
  test('capture 6 required screenshots', async ({ page }, info) => {
    test.skip(!process.env.SCREENSHOTS, 'Set SCREENSHOTS=1 to capture screenshots.');
    const isPhone = info.project.name === 'phone';
    await page.emulateMedia({ reducedMotion: 'reduce' });

    if (!isPhone) {
      // 1. desktop-light-stage.png
      await page.emulateMedia({ colorScheme: 'light' });
      await openApp(page, '/', ADMIN);
      await page.getByTestId('demo-banner').getByRole('button').first().click().catch(() => undefined);
      await page.waitForTimeout(400);
      await page.screenshot({ path: 'docs/redesign/desktop-light-stage.png' });

      // 2. desktop-lens.png (Confidence lens + Today focus)
      await page.getByRole('radiogroup', { name: 'Lens' }).getByRole('radio', { name: /Confidence/ }).click();
      await page.getByRole('button', { name: /Increase day-7 workspace activation rate/ }).click();
      await page.waitForTimeout(300);
      await page.screenshot({ path: 'docs/redesign/desktop-lens.png' });

      // 3. desktop-tool.png (Counting house)
      await page.goto('/#/grading');
      await page.waitForTimeout(400);
      await page.screenshot({ path: 'docs/redesign/desktop-tool.png' });

      // 4. desktop-dark-stage.png
      await page.emulateMedia({ colorScheme: 'dark' });
      await page.goto('/#/');
      await page.waitForTimeout(500);
      await page.screenshot({ path: 'docs/redesign/desktop-dark-stage.png' });
    } else {
      // 5. phone-light-stage.png
      await page.emulateMedia({ colorScheme: 'light' });
      await openApp(page, '/', ADMIN);
      await page.getByTestId('demo-banner').getByRole('button').first().click().catch(() => undefined);
      await page.waitForTimeout(400);
      await page.screenshot({ path: 'docs/redesign/phone-light-stage.png' });

      // 6. phone-dark-stage.png
      await page.emulateMedia({ colorScheme: 'dark' });
      await page.goto('/#/');
      await page.waitForTimeout(500);
      await page.screenshot({ path: 'docs/redesign/phone-dark-stage.png' });
    }
  });
});
