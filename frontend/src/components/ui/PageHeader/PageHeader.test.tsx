import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { renderRoute } from '../../../test-utils/router';
import { PageHeader } from '.';

describe('PageHeader', () => {
  it('renders the title as the page heading with actions and children', () => {
    renderRoute(
      <PageHeader title="Patients" actions={<button type="button">Add</button>} testId="header">
        <p>Subtitle</p>
      </PageHeader>,
    );
    expect(screen.getByRole('heading', { level: 1, name: 'Patients' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Add' })).toBeInTheDocument();
    expect(screen.getByText('Subtitle')).toBeInTheDocument();
    expect(screen.queryByRole('link')).not.toBeInTheDocument();
  });

  it('links back to the parent page', async () => {
    const { user } = renderRoute(
      <PageHeader title="Max" back={{ to: '/patients', label: 'Patients', testId: 'back-link' }} />,
    );
    await user.click(screen.getByRole('link', { name: 'Patients' }));
    expect(screen.getByTestId('location')).toHaveTextContent('/patients');
  });
});
