import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it } from 'vitest';
import { chooseAccent, currentAccent } from '../../../app/appearance';
import { ACCENT_IDS } from '../../../app/colors';
import { renderWithProviders } from '../../../test-utils/render';
import { ThemeSection } from '.';

describe('ThemeSection', () => {
  afterEach(() => chooseAccent('indigo'));

  it('offers light, dark and the device setting, with light chosen until someone picks, and ten colours to choose from', async () => {
    renderWithProviders(<ThemeSection />);
    expect(screen.getByTestId('theme-mode-light')).toBeInTheDocument();
    expect(screen.getByTestId('theme-mode-dark')).toBeInTheDocument();
    expect(screen.getByTestId('theme-mode-light')).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByTestId('theme-mode-system')).toHaveAttribute('aria-pressed', 'false');
    expect(ACCENT_IDS).toHaveLength(10);
    expect(screen.getAllByRole('radio')).toHaveLength(10);
    expect(screen.getByRole('radio', { name: 'Indigo' })).toBeChecked();
    await userEvent.click(screen.getByRole('radio', { name: 'Violet' }));
    expect(currentAccent()).toBe('violet');
    expect(screen.getByRole('radio', { name: 'Violet' })).toBeChecked();
    expect(window.localStorage.getItem('pp-accent')).toBe('violet');
  });
});
