import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { QueryView } from './QueryView';
import type { ViewedQuery } from './QueryView.types';

function query(state: Partial<ViewedQuery<string[]>>): ViewedQuery<string[]> {
  return {
    isPending: false,
    isError: false,
    data: undefined,
    refetch: vi.fn(async () => undefined),
    ...state,
  };
}

function view(state: Partial<ViewedQuery<string[]>>) {
  return render(
    <QueryView
      query={query(state)}
      loading="Loading pets"
      error="Pets could not be loaded."
      isEmpty={(pets) => pets.length === 0}
      empty={<p>No pets</p>}
    >
      {(pets) => <p>{pets.join(', ')}</p>}
    </QueryView>,
  );
}

describe('QueryView', () => {
  it('shows the loading state while the query is pending', () => {
    view({ isPending: true });
    expect(screen.getByRole('status', { name: 'Loading pets' })).toBeInTheDocument();
  });

  it('shows the error with a retry that refetches', async () => {
    const refetch = vi.fn(async () => undefined);
    render(
      <QueryView
        query={query({ isError: true, refetch })}
        loading="Loading"
        error="Pets could not be loaded."
      >
        {() => null}
      </QueryView>,
    );
    expect(screen.getByTestId('error-state')).toHaveTextContent('Pets could not be loaded.');
    await userEvent.click(screen.getByTestId('retry-button'));
    expect(refetch).toHaveBeenCalledTimes(1);
  });

  it('shows the empty state for empty data and the content otherwise', () => {
    const { unmount } = view({ data: [] });
    expect(screen.getByText('No pets')).toBeInTheDocument();
    unmount();
    view({ data: ['Max', 'Luna'] });
    expect(screen.getByText('Max, Luna')).toBeInTheDocument();
  });
});
