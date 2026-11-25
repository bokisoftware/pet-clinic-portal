import { expect, type BrowserContext, type Page, type TestInfo } from '@playwright/test';

export type LayoutKind = 'outside-container' | 'outside-screen' | 'cut-off-text';

export type LayoutFinding = { kind: LayoutKind; element: string; container: string; by: number };

export type KnownLayoutIssue = { page: string; element: string; why: string; projects?: string[] };

const WIDE_FONT_SIZE = '110%';

export function wideFonts(testInfo: TestInfo): boolean {
  return testInfo.project.name.endsWith('-wide');
}

export async function widenFonts(context: BrowserContext): Promise<void> {
  await context.addInitScript((size: string) => {
    document.documentElement.style.fontSize = size;
  }, WIDE_FONT_SIZE);
}

function scan(): LayoutFinding[] {
  const CONTAINER =
    '.MuiPaper-root, [role="dialog"], [role="alertdialog"], [role="menu"], [role="listbox"], [role="tooltip"]';
  const SKIP =
    'svg, svg *, script, style, noscript, .react-joyride__overlay, .react-joyride__arrow, .MuiBackdrop-root';
  const SLACK = 1;
  const FREE_SPACE = 24;
  const screen = { width: window.innerWidth, height: window.innerHeight };
  const findings: LayoutFinding[] = [];

  const describe = (element: Element): string => {
    const id = element.getAttribute('data-testid');
    const classes =
      typeof element.className === 'string'
        ? element.className
            .split(' ')
            .filter((name) => name && !name.startsWith('Mui') && !name.startsWith('css-'))
            .slice(0, 2)
            .join('.')
        : '';
    const text = (element.textContent ?? '').trim().replace(/\s+/g, ' ').slice(0, 30);
    const name = element.tagName.toLowerCase() + (id ? `[${id}]` : classes ? `.${classes}` : '');
    return text ? `${name} "${text}"` : name;
  };

  const scrolls = (overflow: string) => overflow === 'auto' || overflow === 'scroll';
  const clips = (overflow: string) => overflow !== 'visible';

  for (const element of Array.from(document.querySelectorAll('body *'))) {
    if (element.matches(SKIP)) continue;
    const box = element.getBoundingClientRect();
    if (box.width === 0 || box.height === 0) continue;
    if (!element.checkVisibility({ opacityProperty: true, visibilityProperty: true })) continue;
    const style = getComputedStyle(element);
    const positioned = style.position === 'absolute' || style.position === 'fixed';

    let container: Element | null = null;
    let clippedInside = false;
    let scrollsInside = false;
    let fixed = style.position === 'fixed';
    for (let parent = element.parentElement; parent; parent = parent.parentElement) {
      const parentStyle = getComputedStyle(parent);
      if (parentStyle.position === 'fixed') fixed = true;
      if (parent.matches(CONTAINER) && !container) {
        container = parent;
        if (scrolls(parentStyle.overflowX) || scrolls(parentStyle.overflowY)) scrollsInside = true;
      } else if (!container && (clips(parentStyle.overflowX) || clips(parentStyle.overflowY)))
        clippedInside = true;
    }

    if (!clippedInside && !scrollsInside) {
      const sideways = Math.max(-box.left, box.right - screen.width);
      const vertical = fixed ? Math.max(-box.top, box.bottom - screen.height) : 0;
      const by = Math.max(sideways, vertical);
      if (by > SLACK)
        findings.push({ kind: 'outside-screen', element: describe(element), container: 'screen', by });
    }

    if (container && !clippedInside && !positioned) {
      const containerStyle = getComputedStyle(container);
      const frame = container.getBoundingClientRect();
      const sideways = scrolls(containerStyle.overflowX)
        ? 0
        : Math.max(frame.left - box.left, box.right - frame.right);
      const vertical = scrolls(containerStyle.overflowY)
        ? 0
        : Math.max(frame.top - box.top, box.bottom - frame.bottom);
      const by = Math.max(sideways, vertical);
      if (by > SLACK)
        findings.push({
          kind: 'outside-container',
          element: describe(element),
          container: describe(container),
          by,
        });
    }

    const truncated = style.textOverflow === 'ellipsis' && element.scrollWidth > element.clientWidth + SLACK;
    const parent = element.parentElement;
    if (truncated && parent) {
      const parentStyle = getComputedStyle(parent);
      const siblings = Array.from(parent.children).filter(
        (child) => child.getBoundingClientRect().width > 0 && getComputedStyle(child).position === 'static',
      );
      const gap = parseFloat(parentStyle.columnGap) || 0;
      const used = siblings.reduce((sum, child) => sum + child.getBoundingClientRect().width, 0);
      const inner =
        parent.clientWidth - parseFloat(parentStyle.paddingLeft) - parseFloat(parentStyle.paddingRight);
      const free = inner - used - gap * Math.max(0, siblings.length - 1);
      if (parentStyle.flexWrap !== 'wrap' && free > FREE_SPACE)
        findings.push({
          kind: 'cut-off-text',
          element: describe(element),
          container: describe(parent),
          by: free,
        });
    }
  }
  const spotlight = document.querySelector('.tour-ring');
  if (spotlight) {
    const ring = spotlight.getBoundingClientRect();
    const by = Math.max(-ring.left, -ring.top, ring.right - screen.width, ring.bottom - screen.height);
    if (by > SLACK) findings.push({ kind: 'outside-screen', element: 'tour ring', container: 'screen', by });
  }
  return findings;
}

function sentence(finding: LayoutFinding): string {
  const by = Math.round(finding.by);
  if (finding.kind === 'cut-off-text')
    return `${finding.element} is cut off with an ellipsis while ${finding.container} has ${by}px free`;
  return `${finding.element} sticks out of ${finding.container} by ${by}px`;
}

function allowedOn(
  known: readonly KnownLayoutIssue[],
  pageKey: string,
  testInfo: TestInfo,
): KnownLayoutIssue[] {
  return known.filter(
    (issue) => issue.page === pageKey && (!issue.projects || issue.projects.includes(testInfo.project.name)),
  );
}

async function settled(page: Page): Promise<void> {
  await page.evaluate(() => document.fonts.ready);
  await page.evaluate(() =>
    Promise.all(
      document
        .getAnimations()
        .filter((animation) => animation.effect?.getTiming().iterations !== Infinity)
        .map((animation) => animation.finished.catch(() => undefined)),
    ),
  );
}

export async function layoutFindings(page: Page): Promise<LayoutFinding[]> {
  await settled(page);
  return page.evaluate(scan);
}

export async function expectLayoutSound(
  page: Page,
  pageKey: string,
  known: readonly KnownLayoutIssue[],
  testInfo: TestInfo,
): Promise<void> {
  const findings = await layoutFindings(page);
  await testInfo.attach(`layout-${pageKey.replaceAll('/', '-')}.json`, {
    body: JSON.stringify(findings, null, 2),
    contentType: 'application/json',
  });
  const allowed = allowedOn(known, pageKey, testInfo);
  const tolerated = (finding: LayoutFinding) =>
    allowed.some((issue) => finding.element.includes(issue.element));
  for (const finding of findings.filter(tolerated))
    testInfo.annotations.push({ type: 'layout-known', description: `${pageKey} ${finding.element}` });
  const blocking = findings.filter((finding) => !tolerated(finding));
  if (blocking.length > 0)
    await testInfo.attach(`layout-${pageKey.replaceAll('/', '-')}.png`, {
      body: await page.screenshot(),
      contentType: 'image/png',
    });
  expect(blocking.map(sentence), `layout defects on ${pageKey}`).toEqual([]);
}
