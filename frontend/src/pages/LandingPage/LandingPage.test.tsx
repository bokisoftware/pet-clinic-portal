import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { renderRoute } from '../../test-utils/router';
import { LandingPage } from './LandingPage';

describe('LandingPage', () => {
  it('shows the name, one photo, and leads to the demo, the login and sign-up', () => {
    renderRoute(<LandingPage />);
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Pet Portal');
    expect(screen.getByTestId('landing-demo')).toHaveAttribute('href', '/demo');
    expect(screen.getByTestId('landing-login')).toHaveAttribute('href', '/login');
    expect(screen.getByTestId('landing-signup')).toHaveAttribute('href', '/signup');
    expect(screen.getAllByRole('img')).toHaveLength(1);
    expect(screen.getByText('Nenad Stojkovic')).toHaveAttribute(
      'href',
      expect.stringContaining('commons.wikimedia.org'),
    );
  });
});
