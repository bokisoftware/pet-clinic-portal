import { expect, type Page } from '@playwright/test';

export async function startDemo(page: Page): Promise<void> {
  await page.goto('/demo');
  await page.getByTestId('start-demo-button').click();
  await expect(page.getByTestId('demo-banner')).toBeVisible();
  await expect(page.getByTestId('tour-card')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('tour-card')).toHaveCount(0);
}

export async function endDemo(page: Page): Promise<void> {
  const refresh = await page.request.post('/api/v1/auth/refresh').catch(() => null);
  if (!refresh || refresh.status() !== 200) return;
  const { accessToken } = (await refresh.json()) as { accessToken: string };
  await page.request
    .post('/api/v1/demo/end', { headers: { authorization: `Bearer ${accessToken}` } })
    .catch(() => undefined);
}

export type DemoRole = 'vet' | 'owner' | 'admin';

const DEMO_HOMES: Record<DemoRole, RegExp> = {
  vet: /\/clinic\/today/,
  owner: /\/portal\/demo-\d+\/home/,
  admin: /\/admin\/clinics/,
};

export async function chooseRole(page: Page, role: DemoRole): Promise<void> {
  await page.getByTestId('demo-switch-button').click();
  await page.getByTestId(`demo-role-${role}`).click();
  await expect(page).toHaveURL(DEMO_HOMES[role]);
}

export async function switchTo(page: Page, role: DemoRole): Promise<void> {
  await chooseRole(page, role);
  const tour = page.getByTestId('tour-card');
  await tour.waitFor({ timeout: 3000 }).catch(() => undefined);
  if (await tour.count()) {
    await page.keyboard.press('Escape');
    await expect(tour).toHaveCount(0);
  }
}

export function sandboxSlug(page: Page): string {
  const match = /\/portal\/(demo-\d+)/.exec(page.url());
  if (!match?.[1]) throw new Error(`not in a sandbox owner portal: ${page.url()}`);
  return match[1];
}

export async function expectNoHorizontalOverflow(page: Page): Promise<void> {
  const offenders = await page.evaluate(() => {
    const width = window.innerWidth;
    const found: string[] = [];
    for (const element of Array.from(document.querySelectorAll('body *'))) {
      const box = element.getBoundingClientRect();
      if (box.width === 0 || box.height === 0 || (box.right <= width + 1 && box.left >= -1)) continue;
      let parent = element.parentElement;
      let clipped = false;
      while (parent) {
        if (/(auto|scroll|hidden|clip)/.test(getComputedStyle(parent).overflowX)) {
          clipped = true;
          break;
        }
        parent = parent.parentElement;
      }
      if (!clipped) found.push(`${element.tagName.toLowerCase()}.${String(element.className).slice(0, 40)}`);
    }
    return { scroll: document.documentElement.scrollWidth - width, found: found.slice(0, 5) };
  });
  expect(offenders.scroll, 'page scrolls sideways').toBeLessThanOrEqual(0);
  expect(offenders.found, 'elements outside the screen').toEqual([]);
}

export async function expectInViewport(page: Page, testId: string): Promise<void> {
  const box = await page.getByTestId(testId).first().boundingBox();
  const viewport = page.viewportSize();
  expect(box, `${testId} has a box`).not.toBeNull();
  if (!box || !viewport) return;
  expect(box.x, `${testId} left edge`).toBeGreaterThanOrEqual(0);
  expect(box.x + box.width, `${testId} right edge`).toBeLessThanOrEqual(viewport.width + 1);
  expect(box.y + box.height, `${testId} bottom edge`).toBeLessThanOrEqual(viewport.height + 1);
}
