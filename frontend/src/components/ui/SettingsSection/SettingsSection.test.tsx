import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { SettingsSection } from '.';

describe('SettingsSection', () => {
  it('renders a titled section anchored by its id with actions and content', () => {
    render(
      <SettingsSection id="hours" title="Opening hours" actions={<button type="button">Reset</button>}>
        <p>Mon–Fri</p>
      </SettingsSection>,
    );
    const section = screen.getByTestId('section-hours');
    expect(section).toHaveAttribute('id', 'hours');
    expect(screen.getByRole('heading', { level: 2, name: 'Opening hours' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Reset' })).toBeInTheDocument();
    expect(section).toHaveTextContent('Mon–Fri');
  });
});
