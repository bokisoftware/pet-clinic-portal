import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it } from 'vitest';
import { chooseAccent, currentAccent, settleMode } from '../../../app/appearance';
import { ACCENT_IDS } from '../../../app/colors';
import { renderWithProviders } from '../../../test-utils/render';
import { ThemeSection } from '.';

describe('ThemeSection', () => {
  afterEach(() => chooseAccent('cobalt'));

  it('offers light and dark, light chosen, and ten colours to choose from', async () => {
    renderWithProviders(<ThemeSection />);
    expect(screen.getByTestId('theme-mode-light')).toBeInTheDocument();
    expect(screen.getByTestId('theme-mode-dark')).toBeInTheDocument();
    expect(screen.getByTestId('theme-mode-light')).toHaveAttribute('aria-pressed', 'true');
    expect(screen.queryByTestId('theme-mode-system')).not.toBeInTheDocument();
    expect(ACCENT_IDS).toHaveLength(10);
    expect(screen.getAllByRole('radio')).toHaveLength(10);
    expect(screen.getByRole('radio', { name: 'Cobalt' })).toBeChecked();
    await userEvent.click(screen.getByRole('radio', { name: 'Violet' }));
    expect(currentAccent()).toBe('violet');
    expect(screen.getByRole('radio', { name: 'Violet' })).toBeChecked();
    expect(window.localStorage.getItem('pp-accent')).toBe('violet');
  });

  it('turns a stored device setting into light and leaves a chosen dark alone', () => {
    window.localStorage.setItem('mui-mode', 'system');
    settleMode();
    expect(window.localStorage.getItem('mui-mode')).toBe('light');
    window.localStorage.setItem('mui-mode', 'dark');
    settleMode();
    expect(window.localStorage.getItem('mui-mode')).toBe('dark');
    window.localStorage.removeItem('mui-mode');
  });
});
