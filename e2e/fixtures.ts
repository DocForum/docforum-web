import { test as base, expect, type Page } from '@playwright/test';

export type Role = 'patient' | 'doctor' | 'facility' | 'admin';

export const test = base.extend<{
  visit: (route: string, role?: Role) => Promise<void>;
}>({
  visit: async ({ page }, use) => {
    // Default screenshots to the light theme without clobbering an explicit
    // choice: the theme projects set their own value in an init script, and
    // which script runs first is not guaranteed.
    await page.addInitScript(() => {
      if (!localStorage.getItem('docforum-theme')) localStorage.setItem('docforum-theme', 'light');
    });
    await use(async (route, role = 'patient') => {
      await page.goto(`/?previewRole=${role}#${route}`);
      await expect(page.locator('#root')).not.toBeEmpty();
      // Routes are lazy chunks with loaders (#112). The mock panel mounts as
      // soon as MSW is up, but the page itself appears only once its chunk
      // (hundreds of unbundled modules on a cold Vite dev server) and its
      // guard/prefetch have finished — wait for the real page, not the panel.
      await expect(page.locator('#main-content')).toBeVisible({ timeout: 30_000 });
      await expect(page.locator('#main-content .routeFallback')).toHaveCount(0, { timeout: 30_000 });
      const hideButton = page.getByRole('button', { name: 'Hide', exact: true });
      await expect(hideButton).toBeVisible();
      if (route === '/') {
        await page.getByRole('button', { name: 'Sign out' }).evaluate((button: HTMLButtonElement) => button.click());
      }
      // Hide the mock panel before any real clicks so its tall fixed card
      // cannot cover the header at common viewport heights.
      await hideButton.evaluate((button: HTMLButtonElement) => button.click());
      if (route === '/') {
        await page.getByRole('link', { name: 'DocForum' }).click();
        await expect(page).toHaveURL(/#\/$/);
      }
      await page.evaluate(() => document.fonts.ready);
      await page.waitForFunction(() =>
        Array.from(document.querySelectorAll('[data-reveal]')).every(
          (element) => getComputedStyle(element).opacity === '1',
        ),
      );
    });
  },
});

export const TEXT_SPACING_CSS = `
* { line-height: 1.5 !important; letter-spacing: 0.12em !important; word-spacing: 0.16em !important; }
p { margin-bottom: 2em !important; }
`;

// WCAG 1.4.12: emulate the text-spacing overrides used by many browser
// extensions and check that the layout still has room for its content.
export async function applyTextSpacing(page: Page): Promise<void> {
  await page.addStyleTag({ content: TEXT_SPACING_CSS });
  await page.evaluate(
    () => new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))),
  );
}

export { expect };
export type { Page };
