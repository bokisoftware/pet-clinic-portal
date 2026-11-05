import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { EmptyState } from '.';

describe('EmptyState', () => {
  it('shows the message and an optional action', () => {
    render(
      <EmptyState message="No pets yet" action={<button type="button">Add pet</button>} testId="empty" />,
    );
    expect(screen.getByTestId('empty')).toHaveTextContent('No pets yet');
    expect(screen.getByRole('button', { name: 'Add pet' })).toBeInTheDocument();
  });
});
