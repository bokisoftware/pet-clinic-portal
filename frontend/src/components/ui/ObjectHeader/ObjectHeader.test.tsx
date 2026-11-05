import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { renderRoute } from '../../../test-utils/router';
import { ObjectHeader } from '.';

describe('ObjectHeader', () => {
  it('shows the title, badges, facts as a definition list, actions and tabs', () => {
    renderRoute(
      <ObjectHeader
        avatar={<span>avatar</span>}
        title="Max"
        badges={<span>Archived</span>}
        facts={[
          { label: 'Species', value: 'Dog', testId: 'fact-species' },
          { label: 'Owner', value: 'Mia' },
        ]}
        actions={<button type="button">Edit</button>}
        tabs={<nav>tabs</nav>}
        testId="object-header"
      />,
    );
    expect(screen.getByRole('heading', { level: 1, name: 'Max' })).toBeInTheDocument();
    expect(screen.getByText('Archived')).toBeInTheDocument();
    expect(screen.getByTestId('fact-species')).toHaveTextContent('Dog');
    expect(screen.getByText('Owner')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Edit' })).toBeInTheDocument();
    expect(screen.getByRole('navigation')).toHaveTextContent('tabs');
  });

  it('omits the facts list when there are none and links back', async () => {
    const { user } = renderRoute(
      <ObjectHeader title="Max" facts={[]} back={{ to: '/patients', label: 'All patients' }} />,
    );
    expect(screen.queryByRole('definition')).not.toBeInTheDocument();
    await user.click(screen.getByRole('link', { name: 'All patients' }));
    expect(screen.getByTestId('location')).toHaveTextContent('/patients');
  });
});
