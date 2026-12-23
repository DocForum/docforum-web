import AxeBuilder from '@axe-core/playwright';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { test, expect } from './fixtures';
import { routes } from './routes';

type AllowEntry = { route: string; rule: string; target: string; issue: string };
const allowlist = JSON.parse(readFileSync(new URL('./axe-allowlist.json', import.meta.url), 'utf8')) as AllowEntry[];

// Record lists reflow into labelled cards below the breakpoint instead of
// requiring a second scroll axis (WCAG 1.4.10). These are the screens whose
// tables used to rely on `overflow-x: auto`. True analytics data grids (the
// insights charts' companion tables) are deliberately excluded: those are
// inherently two-dimensional and keep their horizontal scroll.
const reflowRoutes: ReadonlyArray<{ path: string; role: 'patient' | 'doctor' | 'facility' | 'admin' }> = [
  { path: '/admin/audit', role: 'admin' },
  { path: '/admin/audit?tab=access', role: 'admin' },
  { path: '/facility/payments', role: 'facility' },
];

for (const { path, role } of routes) {
  test(`${path} has no new axe violations`, async ({ page, visit }, testInfo) => {
    await visit(path, role);
    await expect(page.locator('main h1, main h2, #root h1, #root h2').first()).toBeVisible();
    const result = await new AxeBuilder({ page }).analyze();
    const violations = result.violations.flatMap((violation) =>
      violation.nodes.map((node) => ({ route: path, rule: violation.id, target: node.target.join(' '), issue: '' })),
    );
    if (process.env.AXE_DUMP_DIR) {
      mkdirSync(process.env.AXE_DUMP_DIR, { recursive: true });
      writeFileSync(`${process.env.AXE_DUMP_DIR}/${encodeURIComponent(path)}.json`, JSON.stringify(violations));
    }
    const known = allowlist.filter((entry) => entry.route === path);
    const newViolations = violations.filter((violation) => !known.some((entry) =>
      entry.rule === violation.rule && entry.target === violation.target && /^https:\/\/github\.com\/DocForum\/docforum-web\/issues\/\d+$/.test(entry.issue),
    ));
    await testInfo.attach('axe-results', {
      body: JSON.stringify({ violations: result.violations, incomplete: result.incomplete }, null, 2),
      contentType: 'application/json',
    });
    expect(newViolations, `New axe violations on ${path}`).toEqual([]);
  });
}

// Issue #238: one meaningful <h1> per route. The app shell used to add a
// second, route-derived <h1> ("Doctor · Apt Demo 2") on top of the page's own.
for (const { path, role, liveStream } of routes) {
  test(`${path} has exactly one h1, without a raw id`, async ({ page, visit }) => {
    await visit(path, role);
    const h1 = page.locator('h1');
    await expect(h1.first()).toBeVisible();
    // Wait for late data so a second <h1> would have rendered. Screens that
    // keep the event stream open never reach `networkidle`; for those, wait
    // for the page's own requests to settle instead.
    if (liveStream) {
      await page.waitForLoadState('load');
      await page.waitForTimeout(1_500);
    } else {
      await page.waitForLoadState('networkidle');
    }
    await expect(h1, `Expected exactly one <h1> on ${path}`).toHaveCount(1);

    const text = (await h1.textContent())?.trim() ?? '';
    expect(text, `<h1> on ${path} is empty`).not.toBe('');
    // Dynamic route segments (fixture ids such as "apt-demo-2") must not leak
    // into the heading, raw or title-cased.
    for (const segment of path.split('/').filter((s) => /\d/.test(s))) {
      const titled = segment.replace(/[-_]/g, ' ').toLowerCase();
      expect(text.toLowerCase(), `<h1> on ${path} contains the id "${segment}"`).not.toContain(segment.toLowerCase());
      expect(text.toLowerCase(), `<h1> on ${path} contains the id "${segment}"`).not.toContain(titled);
    }
    const id = await h1.getAttribute('id');
    if (id !== null) expect(id, `<h1> id on ${path} is not a valid token`).toMatch(/^\S+$/);
  });
}

// Issue #246: icon-only header controls meet the WCAG 2.5.8 minimum target
// size (24×24 CSS px) and have an accessible name, at desktop and phone widths.
const MIN_TARGET = 24;

test('forced colors keeps status badges and insight bars outlined', async ({ page, visit }) => {
  await page.emulateMedia({ forcedColors: 'active' });
  await visit('/patient', 'patient');
  const badge = page.locator('button[aria-label^="Notifications,"] [class*="badge"]').first();
  await expect(badge).toBeVisible();
  expect(await badge.evaluate((element) => getComputedStyle(element).borderStyle)).not.toBe('none');

  await visit('/doctor/insights', 'doctor');
  const bar = page.locator('svg rect').first();
  await expect(bar).toBeVisible();
  expect(await bar.evaluate((element) => getComputedStyle(element).stroke)).not.toBe('none');
});

async function expectTarget(locator: import('@playwright/test').Locator, label: string) {
  await expect(locator, `${label} is visible`).toBeVisible();
  const box = await locator.boundingBox();
  expect(box, `${label} has a box`).not.toBeNull();
  expect(box!.width, `${label} width`).toBeGreaterThanOrEqual(MIN_TARGET);
  expect(box!.height, `${label} height`).toBeGreaterThanOrEqual(MIN_TARGET);
}

test('header icon controls meet the 24px target size (desktop)', async ({ page, visit }) => {
  await visit('/patient', 'patient');
  await expectTarget(page.getByRole('button', { name: /^Notifications, / }), 'Notification bell');
  await expectTarget(page.getByRole('combobox', { name: 'Language' }), 'Language switcher');
});

test('header icon controls meet the 24px target size (mobile)', async ({ page, visit }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await visit('/patient', 'patient');
  await expectTarget(page.getByRole('button', { name: /^Notifications, / }), 'Notification bell');
  await expectTarget(page.getByRole('combobox', { name: 'Language' }), 'Language switcher');
  const toggle = page.getByRole('button', { name: 'Toggle navigation menu' });
  await expectTarget(toggle, 'Menu toggle');
  await toggle.click();
  const close = page.getByRole('button', { name: 'Close navigation menu' });
  await expectTarget(close, 'Drawer close');
  await expect(close.locator('svg')).toHaveAttribute('aria-hidden', 'true');
});

// Issue #239: at phone width the closed drawer is inert (its links can't be
// focused at all) and the open drawer is a modal dialog that Escape closes,
// returning focus to the toggle. Axe agrees at both states.
test('the mobile nav drawer is inert when closed and a modal dialog when open', async ({ page, visit }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await visit('/patient', 'patient');

  const drawer = page.locator('#mobile-drawer');
  await expect(drawer).toHaveAttribute('inert', '');

  // A closed drawer link cannot take focus, so it is not in the tab order.
  const reachedClosedDrawer = await page.evaluate(() => {
    const link = document.querySelector<HTMLElement>('#mobile-drawer a[href]');
    link?.focus();
    return document.activeElement === link;
  });
  expect(reachedClosedDrawer).toBe(false);

  const closedScan = await new AxeBuilder({ page }).analyze();
  expect(closedScan.violations.map((violation) => violation.id)).not.toContain('aria-hidden-focus');

  const toggle = page.getByRole('button', { name: 'Toggle navigation menu' });
  await toggle.click();

  const dialog = page.getByRole('dialog', { name: 'Mobile navigation menu' });
  await expect(dialog).toBeVisible();
  await expect(dialog).toHaveAttribute('aria-modal', 'true');
  expect(
    await page.evaluate(() => Boolean(document.getElementById('mobile-drawer')?.contains(document.activeElement))),
  ).toBe(true);

  const openScan = await new AxeBuilder({ page }).analyze();
  expect(openScan.violations.map((violation) => violation.id)).not.toContain('aria-hidden-focus');

  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await expect(toggle).toBeFocused();
});

// Issue #246: a new notification is announced once, politely; the count that
// was already there on load is not.
test('a new notification is announced in a polite live region', async ({ page, visit }) => {
  await visit('/patient', 'patient');
  const bell = page.getByRole('button', { name: /^Notifications, \d+ unread$/ });
  await expect(bell).toBeVisible();
  const before = Number((await bell.getAttribute('aria-label'))!.match(/(\d+) unread/)![1]);

  // Past the batching window: the initial count must not have been announced.
  await page.waitForTimeout(1000);
  await expect(page.getByText(/new notifications?\. \d+ unread\./)).toHaveCount(0);

  await page.getByRole('button', { name: 'MOCK API' }).click();
  await page.getByRole('button', { name: 'Simulate a new notification' }).click();

  await expect(bell).toHaveAccessibleName(`Notifications, ${before + 1} unread`);
  await expect(page.getByRole('status').filter({ hasText: '1 new notification.' })).toHaveText(
    `1 new notification. ${before + 1} unread.`,
  );
  await expect(page.getByRole('status').filter({ hasText: '1 new notification.' })).toHaveAttribute('aria-live', 'polite');
});

// Issue #237 (WCAG 2.4.2 Page Titled): every route names its own tab, the
// names are unique across the app, and none of them carries patient data.
test('every route has a unique, descriptive document title', async ({ page, visit }) => {
  test.slow();
  // Unique per role: a patient and a doctor never see each other's tabs, so
  // the two sides of one message thread may share a title. An `aliasOf` URL
  // is the same screen as its target and shares its title on purpose.
  const titles = new Map<string, string[]>();

  for (const { path, role, aliasOf } of routes) {
    await visit(path, role);
    await expect(page.locator('main h1, main h2, #root h1, #root h2').first()).toBeVisible();

    const title = (await page.title()).trim();
    expect(title, `${path} has a document title`).not.toBe('');
    expect(title, `${path} title names the product`).toContain('DocForum');
    // Generic labels only: a record screen is titled after the record *type*,
    // never after the patient, medication or appointment it shows.
    expect(title, `${path} title leaks patient data`).not.toMatch(/Placeholder|Example \(fake\)|Tyke|Junior/);

    if (aliasOf) continue;
    const key = `${role} ${title}`;
    titles.set(key, [...(titles.get(key) ?? []), path]);
  }

  const duplicate = [...titles].filter(([, paths]) => paths.length > 1);
  expect(duplicate, 'routes that share a document title').toEqual([]);
});

for (const { path, role } of reflowRoutes) {
  test(`${path} has no horizontal page scroll at 320px`, async ({ page, visit }) => {
    await page.setViewportSize({ width: 320, height: 640 });
    await visit(path, role);

    // Wait for the table (and therefore the reflow styling) to be present.
    await expect(page.locator('table').first()).toBeVisible();

    const widths = await page.evaluate(() => ({
      scroll: document.documentElement.scrollWidth,
      client: document.documentElement.clientWidth,
    }));
    expect(
      widths.scroll,
      `${path} scrolls horizontally at 320px (scrollWidth ${widths.scroll} > clientWidth ${widths.client})`,
    ).toBeLessThanOrEqual(widths.client + 1);
  });
}

const rtlScreens = [
  { path: '/patient/book?doctorId=doc-demo-derm-1&slotId=slot-doc-demo-derm-1-open-1', role: 'patient', target: 'ol[aria-label="Booking steps"]' },
  { path: '/patient/messages/mth-demo-1', role: 'patient', target: 'main li time' },
  { path: '/admin/audit', role: 'admin', target: 'main tbody time' },
  { path: '/admin/users', role: 'admin', target: 'main tbody td bdi' },
] as const;

for (const { path, role, target } of rtlScreens) {
  test(`RTL layout mirrors ${path}`, async ({ page, visit }) => {
    await visit(path, role);
    const value = page.locator(target).first();
    await expect(value).toBeVisible();
    // Exercise the same formatting-locale action as the application.
    await page.evaluate(async (modulePath) => {
      const { useLocaleStore } = await import(modulePath);
      useLocaleStore.getState().setFormattingLocale('ar-EG');
    }, '/src/store/locale-store.ts');
    await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
    if (path.startsWith('/patient/book')) {
      const steps = value.locator('li');
      const positions = await steps.evaluateAll(items => items.map(item => item.getBoundingClientRect().x));
      expect(positions[0]).toBeGreaterThan(positions[1]);
      await expect(page.locator('main header strong').first()).toHaveCSS('direction', 'ltr');
    } else {
      await expect(value).toHaveCSS('direction', 'ltr');
      if (role === 'admin') {
        await expect(page.locator('main th').first()).toHaveCSS('text-align', 'start');
        const cell = value.locator('xpath=ancestor::td[1]');
        await expect(cell).toHaveCSS('direction', 'rtl');
        await expect(cell).toHaveCSS('text-align', path === '/admin/users' ? 'end' : 'start');
      } else {
        const messages = page.locator('main li').filter({ has: page.locator('time') });
        await expect(messages.first()).toHaveCSS('direction', 'rtl');
        await expect(messages.last()).toHaveCSS('direction', 'rtl');
        await expect(page.locator('main form textarea')).toHaveCSS('direction', 'rtl');
      }
    }
  });
}

// Issue #514: shared components use logical CSS properties, so toggling
// `dir="rtl"` mirrors the drawer, data tables, callout accents, error-summary
// indentation and combobox without touching the layout.
test('right-to-left: shared layout and page header mirror', async ({ page, visit }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await visit('/patient', 'patient');
  await page.evaluate(() => document.documentElement.setAttribute('dir', 'rtl'));

  const drawer = page.locator('#mobile-drawer');
  // Changing dir starts the closed drawer's slide transition; wait for it to
  // rest off the right edge before opening so the test does not race it.
  await expect
    .poll(async () => (await drawer.boundingBox())?.x ?? -1, { message: 'closed drawer rests off the right edge' })
    .toBeGreaterThanOrEqual(389);
  await page.getByRole('button', { name: 'Toggle navigation menu' }).click();
  await expect(drawer).toBeVisible();
  await expect
    .poll(async () => {
      const box = await drawer.boundingBox();
      return box ? box.x + box.width : 0;
    }, { message: 'drawer sits on the inline-start (right) edge' })
    .toBeGreaterThan(388);
  await page.keyboard.press('Escape');

  await page.setViewportSize({ width: 1280, height: 900 });
  await visit('/patient', 'patient');
  await page.evaluate(() => document.documentElement.setAttribute('dir', 'rtl'));
  const header = page.locator('header').first();
  await expect(header).toBeVisible();
  expect(await header.evaluate((element) => getComputedStyle(element).direction)).toBe('rtl');
});

test('right-to-left: data table columns, public callout and error summary mirror', async ({ page, visit }) => {
  await page.setViewportSize({ width: 1280, height: 900 });

  await visit('/facility/payments', 'facility');
  await page.evaluate(() => document.documentElement.setAttribute('dir', 'rtl'));
  const cells = page.locator('table thead th');
  await expect(cells.first()).toBeVisible();
  const firstCell = await cells.nth(0).boundingBox();
  const secondCell = await cells.nth(1).boundingBox();
  expect(firstCell, 'first header cell has a box').not.toBeNull();
  expect(secondCell, 'second header cell has a box').not.toBeNull();
  expect(firstCell!.x, 'first column starts on the right in RTL').toBeGreaterThan(secondCell!.x);

  await visit('/how-it-works', 'patient');
  await page.evaluate(() => document.documentElement.setAttribute('dir', 'rtl'));
  const callout = page.locator('aside').first();
  await expect(callout).toBeVisible();
  const calloutBorder = await callout.evaluate((element) => {
    const style = getComputedStyle(element);
    return { left: style.borderLeftWidth, right: style.borderRightWidth };
  });
  expect(calloutBorder.right, 'callout accent border sits on the right in RTL').toBe('4px');
  expect(calloutBorder.left, 'callout thin border sits on the left in RTL').toBe('1px');

  await visit('/facility/settings', 'facility');
  await page.evaluate(() => document.documentElement.setAttribute('dir', 'rtl'));
  await page.locator('#facility-address').fill('');
  await page.getByRole('button', { name: 'Save location & contact' }).click();
  const summaryHeading = page.getByRole('heading', { name: /problem with this form/ });
  await expect(summaryHeading).toBeVisible();
  const listPadding = await summaryHeading.locator('xpath=following-sibling::ul').evaluate((element) => {
    const style = getComputedStyle(element);
    return { left: parseFloat(style.paddingLeft), right: parseFloat(style.paddingRight) };
  });
  expect(listPadding.right, 'error-summary list indents from the right in RTL').toBeGreaterThan(0);
  expect(listPadding.left, 'error-summary list has no left indent in RTL').toBe(0);
});

test('right-to-left: combobox listbox stays aligned inside its wrapper', async ({ page, visit }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await visit('/patient/search', 'patient');
  await page.evaluate(() => document.documentElement.setAttribute('dir', 'rtl'));
  const input = page.getByRole('combobox', { name: /bothering you/i });
  await expect(input).toBeVisible();
  await input.fill('chest');
  const listbox = page.getByRole('listbox');
  await expect(listbox).toBeVisible();
  const inputBox = await input.boundingBox();
  const listboxBox = await listbox.boundingBox();
  expect(inputBox, 'combobox input has a box').not.toBeNull();
  expect(listboxBox, 'combobox listbox has a box').not.toBeNull();
  expect(Math.abs(inputBox!.x - listboxBox!.x), 'listbox starts at the same inline edge as the input').toBeLessThan(24);
  expect(await input.evaluate((element) => getComputedStyle(element).direction)).toBe('rtl');
});
