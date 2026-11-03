import { expect, test } from '@playwright/test';
import { endDemo, startDemo, switchTo } from '../../fixtures/demo.js';
import { linkIn, openPixelIn, waitForEmail } from '../../fixtures/mailpit.js';
import { EVENT_TIMEOUT, getAs, session } from '../../fixtures/platform.js';

test.afterEach(({ page }) => endDemo(page));

type Stats = { email: { opened: number; clicked: number } };
type Notifications = { items: { kind: string; title: string; data: { campaignId?: string } }[] };

const GOAL = 'remind owners whose vaccination is due';

test.describe('platform: campaigns and email', () => {
  test('the manager drafts a campaign with AI and sends it; the owner gets the notification and the email in Mailpit, opens it and clicks; the stats show both', async ({
    page,
  }) => {
    test.setTimeout(300_000);
    await startDemo(page);
    const vet = await session(page);

    await page.getByTestId('nav-campaigns').click();
    await expect(page.getByTestId('campaigns-page')).toBeVisible();
    await page.getByTestId('new-campaign-button').click();
    await page.getByTestId('campaign-goal-input').fill(GOAL);
    await page.getByTestId('campaign-draft-button').click();
    await expect(page.getByTestId('campaign-subject-input')).not.toHaveValue('', { timeout: 30_000 });
    await expect(page.getByTestId('campaign-ctaLabel-input')).not.toHaveValue('');
    const subject = await page.getByTestId('campaign-subject-input').inputValue();
    const ctaLabel = await page.getByTestId('campaign-ctaLabel-input').inputValue();
    const name = await page.getByTestId('campaign-name-input').inputValue();
    await expect(page.getByTestId('preview-email')).toContainText(subject);
    await expect(page.getByTestId('audience-vaccination')).toHaveValue('yes');
    await expect(page.getByTestId('recipients-card')).toHaveAttribute('aria-busy', 'false', {
      timeout: 15_000,
    });
    await expect(page.getByTestId('recipients-card')).toContainText('Susan Davis');
    await expect(page.getByTestId('recipients-count')).not.toHaveText('0');
    const counted = await page.getByTestId('recipients-count').innerText();

    await page.getByTestId('save-campaign-button').click();
    await expect(page).toHaveURL(/\/clinic\/campaigns\/[^/]+\/edit$/);
    await expect(page.getByTestId('recipients-count')).toHaveText(counted);
    await expect(page.getByTestId('recipients-card')).toContainText('Susan Davis');

    await page.getByTestId('send-campaign-button').click();
    await page.getByTestId('confirm-dialog').getByTestId('confirm-button').click();
    await expect(page).toHaveURL(/\/clinic\/campaigns\/[^/]+$/);
    await expect(page.getByTestId('campaign-detail-page')).toBeVisible();
    const campaignPath = new URL(page.url()).pathname;
    const campaignId = (
      (await (await getAs(page, vet, '/api/campaigns/v1/campaigns')).json()) as {
        items: { id: string; name: string; status: string }[];
      }
    ).items.find((campaign) => campaign.name === name)?.id;
    expect(campaignId, 'the campaign is listed').toBeDefined();
    await expect
      .poll(
        async () =>
          (
            (await (await getAs(page, vet, `/api/campaigns/v1/campaigns/${campaignId}`)).json()) as {
              status: string;
            }
          ).status,
        { message: 'the dispatcher sends the campaign', timeout: EVENT_TIMEOUT },
      )
      .toBe('sent');

    await switchTo(page, 'owner');
    const owner = await session(page);
    await expect
      .poll(
        async () =>
          ((await (await getAs(page, owner, '/api/v1/notifications')).json()) as Notifications).items.some(
            (n) => n.kind === 'campaign.message' && n.data.campaignId === campaignId,
          ),
        { message: 'the api turns the campaign message into a notification', timeout: EVENT_TIMEOUT },
      )
      .toBe(true);
    await page.reload();
    await page.getByTestId('notification-bell').click();
    const bellItem = page.locator('[data-testid="notification-item"][data-kind="campaign.message"]').first();
    await expect(bellItem).toContainText('From your clinic');
    await expect(bellItem).toContainText(subject);
    await page.keyboard.press('Escape');

    const email = await waitForEmail(owner.email, subject, EVENT_TIMEOUT);
    expect(email.to).toEqual([owner.email]);
    expect(email.fromAddress).toBe('no-reply@petportal.local');
    expect(email.html).toContain('This is a demo; no real email was sent.');
    const pixel = await page.request.get(openPixelIn(email.html));
    expect(pixel.headers()['content-type']).toBe('image/gif');
    const cta = linkIn(email.html, ctaLabel);
    expect(cta, 'the call to action goes through click tracking').toContain('/api/campaigns/t/c/');
    await page.goto(cta);
    await expect(page).toHaveURL(/\/appointments\/new/);
    await expect(page.getByTestId('book-appointment-page')).toBeVisible();

    await switchTo(page, 'vet');
    await expect
      .poll(
        async () => {
          const stats = (await (
            await getAs(page, vet, `/api/campaigns/v1/campaigns/${campaignId}/stats`)
          ).json()) as Stats;
          return [stats.email.opened, stats.email.clicked];
        },
        { message: 'the open pixel and the tracked click are recorded', timeout: EVENT_TIMEOUT },
      )
      .toEqual([1, 1]);
    await page.goto(campaignPath);
    const rates = page.getByTestId('campaign-rates-row');
    await expect(rates.filter({ hasText: 'Email opened' })).toContainText('1 ·');
    await expect(rates.filter({ hasText: 'Email clicked' })).toContainText('1 ·');
    const funnel = page.getByTestId('campaign-funnel-row');
    await expect(funnel.filter({ hasText: 'Recipients' })).toContainText(`${counted} · 100%`);
    await expect(funnel.filter({ hasText: 'Delivered' })).toContainText(`${counted} · 100%`);
    await expect(funnel.filter({ hasText: 'Opened or read' })).toContainText('1 ·');
    await expect(funnel.filter({ hasText: 'Clicked' })).toContainText('1 ·');
    const link = page.getByTestId('campaign-links-row').first();
    await expect(link).toContainText('/appointments/new');
    await expect(link).not.toContainText('http');
  });
});
