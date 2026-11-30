import { cleanup, screen, waitFor } from '@testing-library/react';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { handleGetDemoConfig } from '../../api/generated/msw.gen';
import { demoOff, server } from '../../test-utils/msw';
import { renderWithProviders } from '../../test-utils/render';
import { PrivacyPage } from './PrivacyPage';
import { builtWith, sections } from './PrivacyPage.helpers';
import type { SiteSetup } from './PrivacyPage.types';

describe('PrivacyPage', () => {
  beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
  afterEach(() => {
    cleanup();
    server.resetHandlers();
  });
  afterAll(() => server.close());

  it('names who runs it, what is processed and how long data is kept', async () => {
    let asked = 0;
    server.use(
      handleGetDemoConfig(() => {
        asked++;
        return Response.json(demoOff);
      }),
    );
    renderWithProviders(<PrivacyPage />);
    expect(screen.getByRole('heading', { name: 'Privacy' })).toBeInTheDocument();
    for (const heading of [
      'About Pet Portal',
      'Information we collect',
      'Cookies and analytics',
      'AI features',
      'Data retention',
      'Use of the demo',
    ])
      expect(screen.getByRole('heading', { name: heading })).toBeInTheDocument();
    const page = screen.getByTestId('privacy-page');
    expect(page).toHaveTextContent('We do not use advertising or tracking cookies');
    expect(page).not.toHaveTextContent(/salted|hash|sandbox|hosted|scrambled|portfolio/i);
    expect(page).toHaveTextContent('do not use it to train their models');
    expect(page).toHaveTextContent('deleted about ten minutes after your session ends');
    await waitFor(() => expect(asked).toBe(1));
    expect(page).not.toHaveTextContent('Cloudflare');
  });

  it('names the human check only when one is configured', async () => {
    server.use(handleGetDemoConfig({ body: { ...demoOff, turnstileSiteKey: 'site' } }));
    renderWithProviders(<PrivacyPage />);
    expect(
      await screen.findByText(/Cloudflare Turnstile verifies that the request comes from a person/),
    ).toBeInTheDocument();
  });

  it('mentions page counts and fault reports only when the site is built with them', () => {
    const text = (setup: SiteSetup) =>
      sections(setup)
        .flatMap((section) => section.body)
        .join(' ');
    expect(builtWith({})).toEqual({ pageCounts: false, errorReports: false });
    expect(builtWith({ VITE_UMAMI_WEBSITE_ID: 'x', VITE_SENTRY_DSN: 'y' })).toEqual({
      pageCounts: true,
      errorReports: true,
    });
    const off = text({ humanCheck: false, pageCounts: false, errorReports: false });
    const on = text({ humanCheck: false, pageCounts: true, errorReports: true });
    expect(off).not.toMatch(/aggregate page views|technical report/);
    expect(on).toMatch(/We record aggregate page views/);
    expect(on).toMatch(/a technical report is recorded/);
  });
});
