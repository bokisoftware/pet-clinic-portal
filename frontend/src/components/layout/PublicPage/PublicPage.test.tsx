import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { renderWithProviders } from '../../../test-utils/render';
import { PublicPage } from '.';

describe('PublicPage', () => {
  it('puts the Pet Portal brand above the content of a form page', () => {
    renderWithProviders(
      <PublicPage className="login-page" testId="login">
        <h1>Log in</h1>
      </PublicPage>,
    );
    const page = screen.getByTestId('login');
    expect(page).toHaveClass('public-page', 'login-page');
    expect(page).not.toHaveClass('document');
    expect(page).toHaveTextContent(/^Pet Portal\s*Log in$/);
  });

  it('shows a custom brand, or none, and marks document pages', () => {
    const { rerender } = renderWithProviders(
      <PublicPage className="doc" testId="doc" layout="document" brand="North Paws">
        <p>Body</p>
      </PublicPage>,
    );
    expect(screen.getByTestId('doc')).toHaveClass('document');
    expect(screen.getByText('North Paws')).toBeInTheDocument();
    rerender(
      <PublicPage className="doc" testId="doc" brand={null}>
        <p>Body</p>
      </PublicPage>,
    );
    expect(screen.queryByText('Pet Portal')).not.toBeInTheDocument();
    expect(screen.getByTestId('doc')).toHaveTextContent(/^Body$/);
  });

  it('links the brand line to the landing page', () => {
    renderWithProviders(
      <PublicPage className="form" testId="form">
        <p>body</p>
      </PublicPage>,
    );
    expect(screen.getByTestId('public-brand')).toHaveAttribute('href', '/');
  });
});
