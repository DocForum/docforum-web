import type { Locator } from '@playwright/test';
import { test, expect, type Page } from './fixtures';

/**
 * Keyboard-only booking journey (issue #456).
 *
 * Constraint: no `page.click` or `locator.click` anywhere in this file —
 * navigation, filtering, slot selection, intake and confirmation must all
 * succeed with keyboard presses alone (`Tab`, `Shift+Tab`, arrows, `Enter`,
 * `Space`, `Escape`).
 */

async function activeTag(page: Page): Promise<string> {
  return page.evaluate(() => document.activeElement?.tagName.toLowerCase() ?? 'none');
}

async function assertNotBody(page: Page): Promise<void> {
  expect(await activeTag(page)).not.toBe('body');
}

async function tabUntilFocused(page: Page, target: Locator, maxTabs = 60): Promise<void> {
  for (let i = 0; i < maxTabs; i += 1) {
    const isFocused = await target.evaluate((el: Element) => el === document.activeElement).catch(() => false);
    if (isFocused) return;
    await page.keyboard.press('Tab');
  }
  await expect(target).toBeFocused();
}

test('patient finds a doctor and books a visit using only the keyboard', async ({ page, visit }) => {
  await visit('/patient/search', 'patient');

  // 1. Symptom combobox: Tab to it, type "Rash", ArrowDown + Enter to select.
  const combobox = page.getByRole('combobox', { name: /bothering you/i });
  await tabUntilFocused(page, combobox);
  await expect(combobox).toBeFocused();
  await assertNotBody(page);

  await page.keyboard.type('Rash');
  await expect(page.getByRole('option', { name: 'Rash' })).toBeVisible();
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  await expect(combobox).toBeFocused();
  await assertNotBody(page);

  // 2. Availability filter: Tab to the active tab, move with ArrowRight/ArrowLeft.
  const anyTimeTab = page.getByRole('tab', { name: 'Any time' });
  await tabUntilFocused(page, anyTimeTab);
  await expect(anyTimeTab).toBeFocused();
  await page.keyboard.press('ArrowRight');
  await expect(page.getByRole('tab', { name: 'This week' })).toBeFocused();
  await page.keyboard.press('ArrowLeft');
  await expect(anyTimeTab).toBeFocused();
  await assertNotBody(page);

  // 3. Doctor card: Tab to Dr. Dana Placeholder's profile link and press Enter.
  const card = page.getByRole('listitem').filter({ hasText: 'Dr. Dana Placeholder (fake)' });
  await expect(card).toBeVisible();
  const profileLink = card.getByRole('link', { name: 'View profile & availability' });
  await tabUntilFocused(page, profileLink);
  await expect(profileLink).toBeFocused();
  await page.keyboard.press('Enter');

  await expect(
    page.getByRole('heading', { level: 1, name: 'Dr. Dana Placeholder (fake)' }),
  ).toBeVisible();
  await assertNotBody(page);

  // 4. Week availability calendar: wait for slots (or advance week via keyboard).
  await page.waitForFunction(() => {
    const hasSlot = Array.from(document.querySelectorAll('button[aria-label]')).some((button) =>
      button.getAttribute('aria-label')?.startsWith('Book '),
    );
    return hasSlot || (document.body.textContent?.includes('No openings this week') ?? false);
  });

  const slotButtons = page.getByRole('button', {
    name: /^Book .* with Dr\. Dana Placeholder \(fake\)$/,
  });
  for (let week = 0; week < 2 && (await slotButtons.count()) === 0; week += 1) {
    const nextWeekBtn = page.getByRole('button', { name: 'Next week' });
    await tabUntilFocused(page, nextWeekBtn);
    await page.keyboard.press('Enter');
    await page.waitForFunction(() => {
      const hasSlot = Array.from(document.querySelectorAll('button[aria-label]')).some((button) =>
        button.getAttribute('aria-label')?.startsWith('Book '),
      );
      return hasSlot || (document.body.textContent?.includes('No openings this week') ?? false);
    });
  }

  const firstSlot = slotButtons.first();
  await expect(firstSlot).toBeVisible();
  await tabUntilFocused(page, firstSlot, 80);
  await expect(firstSlot).toBeFocused();
  await assertNotBody(page);
  await page.keyboard.press('Enter');

  // 5. Intake step: fill symptom, duration, severity, and submit via keyboard.
  await expect(page.getByRole('heading', { name: 'What brings you in?' })).toBeVisible();
  await assertNotBody(page);

  const symptomInput = page.getByRole('textbox', { name: 'Symptom 1', exact: true });
  await tabUntilFocused(page, symptomInput);
  await expect(symptomInput).toBeFocused();
  await page.keyboard.type('Demo cough (fake)');

  const durationInput = page.getByRole('textbox', { name: 'How long (symptom 1)', exact: true });
  await tabUntilFocused(page, durationInput);
  await expect(durationInput).toBeFocused();
  await page.keyboard.type('3 days');

  const severitySelect = page.getByLabel('Severity (symptom 1)');
  await tabUntilFocused(page, severitySelect);
  await expect(severitySelect).toBeFocused();
  await page.keyboard.press('ArrowDown');
  await expect(severitySelect).toHaveValue('mild');

  const continueBtn = page.getByRole('button', { name: 'Continue to confirmation' });
  await tabUntilFocused(page, continueBtn);
  await expect(continueBtn).toBeFocused();
  await page.keyboard.press('Enter');

  // 6. Confirmation step: focus moves to the step heading (never body), then Tab to Confirm.
  const confirmHeading = page.getByRole('heading', { name: 'Confirm your booking' });
  await expect(confirmHeading).toBeVisible();
  await expect(confirmHeading).toBeFocused();
  await assertNotBody(page);

  const confirmBtn = page.getByRole('button', { name: 'Confirm booking' });
  await tabUntilFocused(page, confirmBtn);
  await expect(confirmBtn).toBeFocused();
  await page.keyboard.press('Enter');

  // 7. Booked step: focus moves to the confirmation heading (never body).
  const bookedHeading = page.getByRole('heading', { name: "You're booked" });
  await expect(bookedHeading).toBeVisible();
  await expect(bookedHeading).toBeFocused();
  await assertNotBody(page);
});
