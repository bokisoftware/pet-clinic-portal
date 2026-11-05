import { cleanup, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { clearSession, setSession } from '../../../auth/store';
import { vetUser } from '../../../test-utils/fixtures';
import { renderWithProviders } from '../../../test-utils/render';
import { DemoWarning } from './DemoWarning';

describe('DemoWarning', () => {
  afterEach(() => {
    cleanup();
    clearSession();
  });

  it('warns only in demo sessions', () => {
    setSession('tok', vetUser);
    renderWithProviders(<DemoWarning what="notes may go to AI" />);
    expect(screen.queryByTestId('demo-warning')).not.toBeInTheDocument();
    cleanup();
    setSession('tok', { ...vetUser, demo: true });
    renderWithProviders(<DemoWarning what="notes may go to AI" />);
    expect(screen.getByTestId('demo-warning')).toHaveTextContent(
      'Demo: notes may go to AI. No real personal data, please.',
    );
  });
});
