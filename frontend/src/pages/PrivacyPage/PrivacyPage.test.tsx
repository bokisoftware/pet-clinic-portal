import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { renderWithProviders } from '../../test-utils/render';
import { PrivacyPage } from './PrivacyPage';

describe('PrivacyPage', () => {
  it('names what is processed, the processors and how long data is kept', () => {
    renderWithProviders(<PrivacyPage />);
    expect(screen.getByRole('heading', { name: 'Privacy' })).toBeInTheDocument();
    for (const heading of ['What is processed', 'Processors', 'How long', 'Contact'])
      expect(screen.getByRole('heading', { name: heading })).toBeInTheDocument();
    expect(screen.getByTestId('privacy-page')).toHaveTextContent('no tracking cookies');
    expect(screen.getByTestId('privacy-page')).toHaveTextContent('OpenRouter');
  });
});
