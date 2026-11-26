import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { HttpResponse } from 'msw';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import type { AiSettings } from '../../../api/generated';
import { handleGetAiSettings, handleUpdateAiSettings } from '../../../api/generated/msw.gen';
import { clearSession, setSession } from '../../../auth/store';
import { vetUser } from '../../../test-utils/fixtures';
import { server } from '../../../test-utils/msw';
import { problem } from '../../../test-utils/problems';
import { renderWithProviders } from '../../../test-utils/render';
import { AiSettingsSection } from '.';

const settings = (off: string[], canChange = true): AiSettings => ({
  scope: 'clinic',
  canChange,
  features: [
    { key: 'visit_notes', on: !off.includes('visit_notes') },
    { key: 'reply_drafts', on: !off.includes('reply_drafts') },
  ],
});

describe('AiSettingsSection', () => {
  beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
  afterAll(() => server.close());
  afterEach(() => {
    server.resetHandlers();
    clearSession();
  });

  it('lists every feature with a switch, saves a change and can turn all off and on', async () => {
    const saved: unknown[] = [];
    setSession('tok', vetUser);
    server.use(
      handleGetAiSettings({ body: settings([]) }),
      handleUpdateAiSettings(async ({ request }) => {
        const body = await request.json();
        saved.push(body);
        return HttpResponse.json(settings(body.off));
      }),
    );
    renderWithProviders(<AiSettingsSection />);
    const notes = await screen.findByTestId('ai-feature-visit_notes');
    expect(notes).toHaveTextContent('Visit notes');
    expect(screen.getByTestId('ai-scope-note')).toHaveTextContent('every vet of the clinic');
    expect(screen.getByTestId('ai-learn-more')).toHaveAttribute('href', '/demo/ai');
    await userEvent.click(within(notes).getByRole('switch'));
    await waitFor(() => expect(saved).toEqual([{ off: ['visit_notes'] }]));
    await waitFor(() => expect(within(notes).getByRole('switch')).not.toBeChecked());
    await userEvent.click(screen.getByTestId('ai-all-button'));
    await waitFor(() => expect(saved[1]).toEqual({ off: ['visit_notes', 'reply_drafts'] }));
    await waitFor(() => expect(screen.getByTestId('ai-all-button')).toHaveTextContent('Turn all on'));
    await userEvent.click(screen.getByTestId('ai-all-button'));
    await waitFor(() => expect(saved[2]).toEqual({ off: [] }));
  });

  it('is read-only for a vet who is not a manager and says why a save failed', async () => {
    setSession('tok', vetUser);
    server.use(handleGetAiSettings({ body: settings([], false) }));
    const view = renderWithProviders(<AiSettingsSection />);
    const notes = await screen.findByTestId('ai-feature-visit_notes');
    expect(within(notes).getByRole('switch')).toBeDisabled();
    expect(screen.queryByTestId('ai-all-button')).not.toBeInTheDocument();
    expect(screen.getByTestId('ai-scope-note')).toHaveTextContent('A clinic manager sets these');
    view.unmount();

    server.use(
      handleGetAiSettings({ body: settings([]) }),
      handleUpdateAiSettings(() => problem(403, 'Only a clinic manager can change the AI settings')),
    );
    renderWithProviders(<AiSettingsSection />);
    await userEvent.click(within(await screen.findByTestId('ai-feature-reply_drafts')).getByRole('switch'));
    expect(await screen.findByTestId('ai-settings-error')).toHaveTextContent('Only a clinic manager');
  });
});
