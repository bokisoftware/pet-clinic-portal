import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { SCENARIOS } from '../../lib/scenarios';
import { renderWithProviders } from '../../test-utils/render';
import { HowDemoWorksPage } from '.';

describe('HowDemoWorksPage', () => {
  it('explains the sandbox, lists every scenario and links to the start and privacy pages', () => {
    renderWithProviders(<HowDemoWorksPage />);
    expect(screen.getByRole('heading', { level: 1, name: 'How the demo works' })).toBeInTheDocument();
    for (const scenario of SCENARIOS) expect(screen.getByText(`${scenario.title}.`)).toBeInTheDocument();
    expect(screen.getByTestId('how-start-demo')).toHaveAttribute('href', '/demo');
    expect(screen.getByTestId('how-ai-features')).toHaveAttribute('href', '/demo/ai');
    expect(screen.getByRole('link', { name: 'Privacy' })).toHaveAttribute('href', '/privacy');
  });
});
