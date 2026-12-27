import AxeBuilder from '@axe-core/playwright';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { applyTextSpacing, test, expect, type Page } from './fixtures';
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
  // Visits every route; each visit reloads the dev bundle, so give the tour
  // more room than the default slow-test budget.
  test.setTimeout(600_000);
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
  { path: '/admin/users', role: 'admin', target: 'main tbody td' },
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
    } else if (path === '/admin/users') {
      // This table has no numeric column: headings and cells both mirror.
      await expect(page.locator('main th').first()).toHaveCSS('text-align', 'start');
      await expect(value).toHaveCSS('direction', 'rtl');
      await expect(value).toHaveCSS('text-align', 'start');
    } else {
      await expect(value).toHaveCSS('direction', 'ltr');
      if (role === 'admin') {
        await expect(page.locator('main th').first()).toHaveCSS('text-align', 'start');
        const cell = value.locator('xpath=ancestor::td[1]');
        await expect(cell).toHaveCSS('direction', 'rtl');
        await expect(cell).toHaveCSS('text-align', 'start');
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


// Issue #452: WCAG 1.4.12 text-spacing overrides must not clip content on the
// main screen of each role, or on the public login and booking flows.
const textSpacingRoutes: ReadonlyArray<{
  path: string;
  role: 'patient' | 'doctor' | 'facility' | 'admin';
}> = [
  { path: '/login', role: 'patient' },
  { path: '/patient', role: 'patient' },
  { path: '/patient/book', role: 'patient' },
  { path: '/patient/appointments/apt-demo-1', role: 'patient' },
  { path: '/doctor', role: 'doctor' },
  { path: '/facility', role: 'facility' },
  { path: '/admin', role: 'admin' },
];

for (const { path, role } of textSpacingRoutes) {
  test(`${path} keeps text visible with WCAG text spacing`, async ({ page, visit }, testInfo) => {
    test.skip(testInfo.project.name !== 'a11y-light', 'Text spacing runs in the a11y-light project only');
    await visit(path, role);
    await expect(page.locator('main h1, main h2, #root h1, #root h2').first()).toBeVisible();
    await applyTextSpacing(page);

    const result = await page.evaluate(() => {
      const textContainers = new Map<string, {
        selector: string;
        text: string;
        overflowX: string;
        overflowY: string;
        scrollWidth: number;
        clientWidth: number;
        scrollHeight: number;
        clientHeight: number;
      }>();
      const selectorFor = (element: HTMLElement) => {
        const id = element.id ? `#${CSS.escape(element.id)}` : '';
        const classes = Array.from(element.classList)
          .slice(0, 2)
          .map((name) => `.${CSS.escape(name)}`)
          .join('');
        return `${element.tagName.toLowerCase()}${id}${classes}`;
      };

      for (const element of Array.from(document.querySelectorAll<HTMLElement>('body *'))) {
        if (!(element instanceof HTMLElement)) continue;
        const style = getComputedStyle(element);
        if (style.display === 'none' || style.visibility === 'hidden') continue;
        const clipsX = style.overflowX === 'hidden' || style.overflowX === 'clip';
        const clipsY = style.overflowY === 'hidden' || style.overflowY === 'clip';
        if (!clipsX && !clipsY) continue;

        // Dev-only tooling (React Query Devtools) is not part of the app.
        if (element.closest('[class*="tsqd"], #tanstack-query-devtools')) continue;

        // Visually-hidden helper text is supposed to be clipped.
        const rect = element.getBoundingClientRect();
        if (
          style.clip.startsWith('rect(0') ||
          style.clipPath === 'inset(50%)' ||
          (rect.width <= 1 && rect.height <= 1)
        ) {
          continue;
        }

        const clippedX = clipsX && element.scrollWidth > element.clientWidth + 1;
        const clippedY = clipsY && element.scrollHeight > element.clientHeight + 1;
        if (!clippedX && !clippedY) continue;

        const selector = selectorFor(element);
        if (textContainers.has(selector)) continue;
        textContainers.set(selector, {
          selector,
          text: (element.textContent ?? '').replace(/\s+/g, ' ').trim().slice(0, 80),
          overflowX: style.overflowX,
          overflowY: style.overflowY,
          scrollWidth: element.scrollWidth,
          clientWidth: element.clientWidth,
          scrollHeight: element.scrollHeight,
          clientHeight: element.clientHeight,
        });
      }

      return {
        clipped: [...textContainers.values()],
        pageOverflow: document.documentElement.scrollWidth > document.documentElement.clientWidth + 1,
      };
    });

    const detail = JSON.stringify(result.clipped, null, 2);
    expect(result.clipped, `${path} clips content with text-spacing overrides: ${detail}`).toEqual([]);
    expect(result.pageOverflow, `${path} overflows horizontally with text-spacing overrides`).toBe(false);
  });
}

// Issue #451: keyboard focus and the skip link must clear the sticky header,
// whose height changes when its actions wrap.
async function expectTabFocusClearsHeader(page: Page, label: string) {
  for (let step = 0; step < 40; step += 1) {
    await page.keyboard.press('Tab');
    const focused = await page.evaluate(() => {
      const header = document.querySelector<HTMLElement>('header[role="banner"]');
      const active = document.activeElement;
      if (!header || !(active instanceof HTMLElement) || active === document.body) return null;
      if (header.contains(active) || active.matches('a[href="#main-content"]')) return null;
      const style = getComputedStyle(active);
      if (style.display === 'none' || style.visibility === 'hidden') return null;
      const box = active.getBoundingClientRect();
      const headerBox = header.getBoundingClientRect();
      return {
        tag: active.tagName.toLowerCase(),
        text: (active.textContent ?? active.getAttribute('aria-label') ?? '').trim().slice(0, 60),
        top: box.top,
        bottom: box.bottom,
        left: box.left,
        right: box.right,
        headerBottom: headerBox.bottom,
        viewportHeight: window.innerHeight,
        viewportWidth: window.innerWidth,
      };
    });
    if (!focused) continue;
    if (focused.bottom <= 0 || focused.top >= focused.viewportHeight) continue;
    const target = `Focused element "${focused.text || focused.tag}" on ${label}`;
    expect(focused.top, `${target} overlaps the sticky header`).toBeGreaterThanOrEqual(focused.headerBottom - 1);
    expect(focused.bottom, `${target} is cut off at the bottom`).toBeLessThanOrEqual(focused.viewportHeight + 1);
    expect(focused.left, `${target} is cut off on the left`).toBeGreaterThanOrEqual(-1);
    expect(focused.right, `${target} is cut off on the right`).toBeLessThanOrEqual(focused.viewportWidth + 1);
  }
}

for (const { label, path, role, viewport } of [
  { label: 'desktop FAQ', path: '/faq', role: 'patient' as const, viewport: null },
  { label: 'desktop signup', path: '/signup', role: 'patient' as const, viewport: null },
  { label: 'mobile FAQ', path: '/faq', role: 'patient' as const, viewport: { width: 390, height: 844 } },
  { label: 'mobile signup', path: '/signup', role: 'patient' as const, viewport: { width: 390, height: 844 } },
]) {
  test(`tab focus clears the sticky header (${label})`, async ({ page, visit }) => {
    if (viewport) await page.setViewportSize(viewport);
    await visit(path, role);
    await expectTabFocusClearsHeader(page, label);

    // Hash routing cannot use a raw fragment navigation for the skip link, so
    // activating it from deep in the page must keep the route and land main
    // below the header.
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    await page.locator('a[href="#main-content"]').evaluate((link: HTMLAnchorElement) => link.click());
    await expect(page).toHaveURL(new RegExp(`#${path.replace('/', '\\/')}$`));
    const skipTarget = await page.evaluate(() => {
      const header = document.querySelector<HTMLElement>('header[role="banner"]');
      const main = document.getElementById('main-content');
      return header && main ? main.getBoundingClientRect().top - header.getBoundingClientRect().bottom : -1;
    });
    expect(skipTarget, `Skip link target on ${path} lands behind the sticky header`).toBeGreaterThanOrEqual(-1);
    await expect(page.locator('#main-content')).toBeFocused();
  });
}

// ─── WCAG 1.4.4: text resizes to 200 % (issue #453) ───────────────────────
//
// Reflow at 320 px is covered by its own check; this one raises the root font
// size instead, so `rem`-based text doubles inside containers that are still
// measured in `px`. On a 1280 px viewport the page does not need to reflow, so
// a failure here is clipped or overlapping text, not a layout breakpoint.
//
// Screens: login, patient home, booking (the doctor search that starts a
// booking), doctor dashboard, facility queue and the admin dashboard. This
// repo has no dedicated `/admin/users` screen yet, so the admin dashboard
// stands in for it.

const TEXT_SIZE_ROUTES = [
  { path: '/login', role: 'patient', label: 'login' },
  { path: '/patient', role: 'patient', label: 'patient home' },
  { path: '/patient/search', role: 'patient', label: 'booking' },
  { path: '/doctor', role: 'doctor', label: 'doctor dashboard' },
  { path: '/facility', role: 'facility', label: 'facility queue' },
  { path: '/admin', role: 'admin', label: 'admin users' },
] as const;

/** Routes whose clipping is known and tracked, keyed `route → selector`. */
const TEXT_SIZE_ALLOWLIST: Record<string, string[]> = {};

interface Box {
  tag: string;
  text: string;
  left: number;
  right: number;
  top: number;
  bottom: number;
}

/** Header controls that overlap each other, and buttons or field labels that
 * clip their own text. Both are measured after the double-size text lays out. */
async function textSizeProblems(page: import('@playwright/test').Page) {
  return page.evaluate(() => {
    const visible = (element: HTMLElement) => {
      const style = getComputedStyle(element);
      if (style.display === 'none' || style.visibility === 'hidden') return false;
      const rect = element.getBoundingClientRect();
      return rect.width > 0 && rect.height > 0;
    };

    const describe = (element: HTMLElement) => ({
      tag: element.tagName.toLowerCase(),
      text: (element.textContent ?? element.getAttribute('aria-label') ?? '').trim().slice(0, 60),
    });

    const controlSelector = 'header button, header a, header select, header input';
    const boxes: Box[] = Array.from(document.querySelectorAll<HTMLElement>(controlSelector))
      .filter(visible)
      .filter((element) => !element.closest('[aria-hidden="true"]'))
      .map((element) => {
        const rect = element.getBoundingClientRect();
        return { ...describe(element), left: rect.left, right: rect.right, top: rect.top, bottom: rect.bottom };
      });

    const overlaps: string[] = [];
    for (let i = 0; i < boxes.length; i += 1) {
      for (let j = i + 1; j < boxes.length; j += 1) {
        const a = boxes[i];
        const b = boxes[j];
        // A 1 px tolerance absorbs sub-pixel rounding on adjacent flex items.
        const horizontal = Math.min(a.right, b.right) - Math.max(a.left, b.left) > 1;
        const vertical = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 1;
        if (horizontal && vertical) {
          overlaps.push(`${a.tag} "${a.text}" overlaps ${b.tag} "${b.text}"`);
        }
      }
    }

    // A button or a field label that is taller or wider than its own content
    // box while hiding the overflow is truncating real text.
    const clippers = Array.from(
      document.querySelectorAll<HTMLElement>('button, label, th, td'),
    ).filter(visible);
    const clipped: string[] = [];
    for (const element of clippers) {
      if (element.closest('[aria-hidden="true"]')) continue;
      const style = getComputedStyle(element);
      // Visually hidden helper text (`.srOnly`-style labels, clip rectangles)
      // is not clipped copy — it is meant to be invisible.
      const rect = element.getBoundingClientRect();
      if (rect.width <= 2 || rect.height <= 2) continue;
      if (style.clip !== 'auto' || (style.clipPath && style.clipPath !== 'none')) continue;
      if (element.scrollWidth <= 1 && element.scrollHeight <= 1) continue;
      // A deliberate ellipsis (a list preview that ends in "…") is a design
      // choice, not clipped copy; only a hard cut counts here.
      if (style.textOverflow === 'ellipsis') continue;
      const hidesOverflow =
        style.overflow !== 'visible' || style.overflowY !== 'visible' || style.overflowX !== 'visible';
      if (!hidesOverflow) continue;
      if (element.scrollWidth - element.clientWidth > 1 || element.scrollHeight - element.clientHeight > 1) {
        clipped.push(`${describe(element).tag} "${describe(element).text}"`);
      }
    }

    return { overlaps, clipped };
  });
}

test.describe('200 % text size (WCAG 1.4.4)', () => {
  for (const { path, role, label } of TEXT_SIZE_ROUTES) {
    test(`${label} (${path}) keeps its text readable at 200 %`, async ({ page, visit }, testInfo) => {
      test.skip(testInfo.project.name !== 'a11y-light', 'runs in the a11y-light project only');
      await page.setViewportSize({ width: 1280, height: 900 });

      // Before any script runs, so the first layout is already at double size.
      await page.addInitScript(() => {
        document.documentElement.style.fontSize = '200%';
      });

      await visit(path, role);
      await expect(page.locator('main h1, main h2, #root h1, #root h2').first()).toBeVisible();

      const { overlaps, clipped } = await textSizeProblems(page);
      const allowed = TEXT_SIZE_ALLOWLIST[path] ?? [];
      const problems = [...overlaps, ...clipped].filter(
        (problem) => !allowed.some((selector) => problem.includes(selector)),
      );

      await testInfo.attach('text-200-results', {
        body: JSON.stringify({ overlaps, clipped, problems }, null, 2),
        contentType: 'application/json',
      });

      expect(problems, `Text at 200 % breaks on ${path}`).toEqual([]);
    });
  }
});
