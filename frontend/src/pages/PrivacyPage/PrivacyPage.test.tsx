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
      'Who runs this',
      'What the site keeps about you',
      'What the AI sees',
      'How long it is kept',
      'Please use made-up details',
    ])
      expect(screen.getByRole('heading', { name: heading })).toBeInTheDocument();
    const page = screen.getByTestId('privacy-page');
    expect(page).toHaveTextContent('no advertising or tracking cookies');
    expect(page).not.toHaveTextContent(/salted|hash|sandbox|hosted/i);
    expect(page).toHaveTextContent('not to train their AI on it');
    expect(page).toHaveTextContent('erased about ten minutes after you stop using it');
    await waitFor(() => expect(asked).toBe(1));
    expect(page).not.toHaveTextContent('Cloudflare');
  });

  it('names the human check only when one is configured', async () => {
    server.use(handleGetDemoConfig({ body: { ...demoOff, turnstileSiteKey: 'site' } }));
    renderWithProviders(<PrivacyPage />);
    expect(
      await screen.findByText(/Cloudflare checks that you are a person and not a program/),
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
    expect(off).not.toMatch(/counts how often|report of the fault/);
    expect(on).toMatch(/counts how often each page is opened/);
    expect(on).toMatch(/report of the fault is saved/);
  });
});
