import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { renderRoute } from '../../test-utils/router';
import { LandingPage } from './LandingPage';

describe('LandingPage', () => {
  it('says what the product is, shows it, and leads to the demo, the login and sign-up', () => {
    renderRoute(<LandingPage />);
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('vet clinic and its pet owners');
    expect(screen.getByTestId('landing-demo')).toHaveAttribute('href', '/demo');
    expect(screen.getByTestId('landing-login')).toHaveAttribute('href', '/login');
    expect(screen.getByTestId('landing-signup')).toHaveAttribute('href', '/signup');
    expect(screen.getAllByTestId('landing-feature')).toHaveLength(3);
    expect(screen.getAllByRole('img').length).toBeGreaterThanOrEqual(4);
  });
});
