import AxeBuilder from '@axe-core/playwright';
import { expect, type Page, type TestInfo } from '@playwright/test';

export type Impact = 'minor' | 'moderate' | 'serious' | 'critical';

export type KnownViolation = { rule: string; page: string; why: string; projects?: string[] };

export type Finding = { rule: string; impact: Impact; help: string; targets: string[] };

const BLOCKING: readonly Impact[] = ['serious', 'critical'];

export async function settle(page: Page): Promise<void> {
  await page.waitForLoadState('networkidle');
  await expect(page.getByTestId('loading-state')).toHaveCount(0);
  await page.evaluate(() => document.fonts.ready);
}

export async function axeFindings(page: Page): Promise<Finding[]> {
  const results = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa'])
    .exclude('iframe[sandbox]')
    .analyze();
  return results.violations.map((violation) => ({
    rule: violation.id,
    impact: (violation.impact ?? 'minor') as Impact,
    help: violation.help,
    targets: violation.nodes.map((node) => node.target.join(' ')),
  }));
}

export async function expectNoBlockingViolations(
  page: Page,
  pageKey: string,
  known: readonly KnownViolation[],
  testInfo: TestInfo,
): Promise<void> {
  const findings = await axeFindings(page);
  await testInfo.attach(`axe-${pageKey.replaceAll('/', '-')}.json`, {
    body: JSON.stringify(findings, null, 2),
    contentType: 'application/json',
  });
  const allowed = new Set(
    known
      .filter((k) => k.page === pageKey && (!k.projects || k.projects.includes(testInfo.project.name)))
      .map((k) => k.rule),
  );
  for (const finding of findings) {
    const tolerated = !BLOCKING.includes(finding.impact) || allowed.has(finding.rule);
    if (tolerated)
      testInfo.annotations.push({
        type: allowed.has(finding.rule) ? 'axe-known' : `axe-${finding.impact}`,
        description: `${pageKey} ${finding.rule}: ${finding.targets.slice(0, 3).join(', ')}`,
      });
  }
  const blocking = findings.filter((f) => BLOCKING.includes(f.impact) && !allowed.has(f.rule));
  expect(
    blocking.map((f) => `${f.impact} ${f.rule} (${f.help}): ${f.targets.slice(0, 5).join(' | ')}`),
    `serious or critical axe violations on ${pageKey}`,
  ).toEqual([]);
}
