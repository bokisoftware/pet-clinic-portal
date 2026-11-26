import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { renderWithProviders } from '../../../../test-utils/render';
import { HistorySummary } from '.';

describe('HistorySummary', () => {
  it('shows a skeleton while summarising', () => {
    renderWithProviders(<HistorySummary lines={undefined} isPending isError={false} onRetry={vi.fn()} />);
    expect(screen.getByLabelText('Loading the summary')).toBeInTheDocument();
    expect(screen.queryByTestId('brief-synopsis-line')).not.toBeInTheDocument();
  });

  it('offers a retry when the summary failed', async () => {
    const onRetry = vi.fn();
    renderWithProviders(<HistorySummary lines={undefined} isPending={false} isError onRetry={onRetry} />);
    expect(screen.getByText('The summary could not be written. Try again.')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it('lists each summary line', () => {
    renderWithProviders(
      <HistorySummary
        lines={['Vaccinated in May', 'Weight stable']}
        isPending={false}
        isError={false}
        onRetry={vi.fn()}
      />,
    );
    expect(screen.getAllByTestId('brief-synopsis-line').map((l) => l.textContent)).toEqual([
      'Vaccinated in May',
      'Weight stable',
    ]);
  });
});
