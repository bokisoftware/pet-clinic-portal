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
      expect(within(item!).getByText(feature.where)).toBeInTheDocument();
    }
    expect(screen.getByText('Explain a record')).toBeInTheDocument();
    expect(screen.getByText('Dictation')).toBeInTheDocument();
    expect(screen.getAllByText('Pet owner').length).toBeGreaterThan(0);
    expect(screen.getByTestId('ai-explainer-how')).toHaveTextContent('small AI mark');
    expect(screen.getByTestId('ai-explainer-data')).toHaveTextContent(
      'does not train any model on your records, messages or questions',
    );
    expect(screen.getByTestId('ai-explainer-data')).toHaveTextContent('zero data retention');
    expect(screen.getByTestId('ai-explainer-control')).toHaveTextContent('Settings, AI features');
    expect(screen.getByTestId('ai-start-demo')).toHaveAttribute('href', '/demo');
    expect(screen.getByRole('link', { name: 'How the demo works' })).toHaveAttribute(
      'href',
      '/demo/how-it-works',
    );
  });
});
