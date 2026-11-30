import { screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { renderWithProviders } from '../../test-utils/render';
import { AI_FEATURES } from './AiFeaturesPage.constants';
import { AiFeaturesPage } from './AiFeaturesPage';

describe('AiFeaturesPage', () => {
  it('lists every AI feature with its place and role, explains the models, and links to the demo pages', () => {
    renderWithProviders(<AiFeaturesPage />);
    expect(screen.getByRole('heading', { level: 1, name: 'AI in this app' })).toBeInTheDocument();
    const items = screen.getAllByTestId('ai-feature');
    expect(items).toHaveLength(AI_FEATURES.length);
    expect(AI_FEATURES.length).toBeGreaterThanOrEqual(15);
    for (const feature of AI_FEATURES) {
      const item = items.find((element) => within(element).queryByText(feature.title) !== null);
      expect(item, feature.title).toBeDefined();
    }
    expect(screen.getByText('Explain a record')).toBeInTheDocument();
    expect(screen.getByText('Dictation')).toBeInTheDocument();
    expect(screen.getAllByText('Pet owner').length).toBeGreaterThan(0);
    expect(screen.getByTestId('ai-explainer-how')).toHaveTextContent('marked with an AI label');
    expect(screen.getByTestId('ai-explainer-data')).toHaveTextContent(
      'Your content is not used to train AI models',
    );
    expect(screen.getByTestId('ai-explainer-data')).toHaveTextContent('do not retain your content');
    expect(screen.getByTestId('ai-explainer-control')).toHaveTextContent(
      'Each feature can be turned off individually',
    );
    expect(screen.getByTestId('ai-start-demo')).toHaveAttribute('href', '/demo');
    expect(screen.getByRole('link', { name: 'How the demo works' })).toHaveAttribute(
      'href',
      '/demo/how-it-works',
    );
  });
});
