import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { handleGetAiSettings } from '../../../api/generated/msw.gen';
import { clearSession, setSession } from '../../../auth/store';
import { ownerUser, vetUser } from '../../../test-utils/fixtures';
import { server } from '../../../test-utils/msw';
import { renderWithProviders } from '../../../test-utils/render';
import { AiBadge } from '.';

describe('AiBadge', () => {
  beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
  afterAll(() => server.close());
  afterEach(() => {
    server.resetHandlers();
    clearSession();
  });

  it('says what the feature is and links to the explanation and the switches', async () => {
    setSession('tok', vetUser);
    server.use(
      handleGetAiSettings({
        body: { scope: 'clinic', canChange: true, features: [{ key: 'reply_drafts', on: true }] },
      }),
    );
    renderWithProviders(<AiBadge feature="reply_drafts" />);
    await userEvent.click(await screen.findByRole('button', { name: 'Reply drafts: AI feature' }));
    const tip = await screen.findByTestId('ai-badge-tip');
    expect(tip).toHaveTextContent('Reply drafts is an AI feature.');
    expect(screen.getByTestId('ai-badge-learn')).toHaveAttribute('href', '/demo/ai');
    expect(screen.getByTestId('ai-badge-settings')).toHaveAttribute('href', '/clinic/settings?tab=ai');
  });

  it('points a pet owner at their account and disappears when the feature is off', async () => {
    setSession('tok', ownerUser);
    server.use(
      handleGetAiSettings({
        body: {
          scope: 'personal',
          canChange: true,
          features: [
            { key: 'assistant', on: true },
            { key: 'visit_prep', on: false },
          ],
        },
      }),
    );
    renderWithProviders(
      <>
        <AiBadge feature="assistant" />
        <AiBadge feature="visit_prep" />
      </>,
    );
    await waitFor(() => expect(screen.getAllByTestId('ai-badge')).toHaveLength(1));
    await userEvent.click(screen.getByTestId('ai-badge'));
    expect(await screen.findByTestId('ai-badge-settings')).toHaveAttribute(
      'href',
      '/portal/north-paws/account?tab=ai',
    );
  });
});
