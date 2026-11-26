import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it } from 'vitest';
import { chooseAccent, currentAccent } from '../../../app/appearance';
import { ACCENT_IDS } from '../../../app/colors';
import { renderWithProviders } from '../../../test-utils/render';
import { ThemeSection } from '.';

describe('ThemeSection', () => {
  afterEach(() => chooseAccent('teal'));

  it('offers light, dark and the device setting, and ten colours to choose from', async () => {
    renderWithProviders(<ThemeSection />);
    expect(screen.getByTestId('theme-mode-light')).toBeInTheDocument();
    expect(screen.getByTestId('theme-mode-dark')).toBeInTheDocument();
    expect(screen.getByTestId('theme-mode-system')).toHaveTextContent('Same as device');
    expect(ACCENT_IDS).toHaveLength(10);
    expect(screen.getAllByRole('radio')).toHaveLength(10);
    expect(screen.getByRole('radio', { name: 'Teal' })).toBeChecked();
    await userEvent.click(screen.getByRole('radio', { name: 'Violet' }));
    expect(currentAccent()).toBe('violet');
    expect(screen.getByRole('radio', { name: 'Violet' })).toBeChecked();
    expect(window.localStorage.getItem('pp-accent')).toBe('violet');
  });
});
