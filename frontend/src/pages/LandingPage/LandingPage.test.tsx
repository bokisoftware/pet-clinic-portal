import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { renderRoute } from '../../testing/router';
import { LandingPage } from './LandingPage';

describe('LandingPage', () => {
  it('shows the name and the artwork, and leads to the demo, the login, sign-up and the source', () => {
    renderRoute(<LandingPage />);
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Pet Portal');
    expect(screen.getByTestId('landing-source')).toHaveAttribute(
      'href',
      expect.stringContaining('github.com'),
    );
    expect(screen.getByTestId('landing-demo')).toHaveAttribute('href', '/demo');
    expect(screen.getByTestId('landing-login')).toHaveAttribute('href', '/login');
    expect(screen.getByTestId('landing-signup')).toHaveAttribute('href', '/signup');
    expect(screen.getByTestId('landing-art').dataset['animal']).toBeTruthy();
    expect(screen.queryByRole('list')).not.toBeInTheDocument();
  });
});
