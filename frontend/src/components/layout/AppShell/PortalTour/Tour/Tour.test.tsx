import { cleanup, fireEvent, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { TourStep } from '../../../../../lib/tours.types';
import { renderWithProviders } from '../../../../../test-utils/render';
import { Tour } from './Tour';

const steps: TourStep[] = [
  { target: null, title: 'Welcome', body: 'Start here.' },
  { target: '[data-testid="anchor"]', title: 'Patients', body: 'Records live here.' },
  { target: null, title: 'Done soon', body: 'Last one.' },
];

function renderTour(index: number) {
  const onIndex = vi.fn();
  const onFinish = vi.fn();
  const onSkip = vi.fn();
  renderWithProviders(
    <>
      <button data-testid="anchor">Patients</button>
      <Tour steps={steps} index={index} onIndex={onIndex} onFinish={onFinish} onSkip={onSkip} />
    </>,
  );
  return { onIndex, onFinish, onSkip };
}

describe('Tour', () => {
  afterEach(() => cleanup());

  it('is a labelled dialog that takes focus, with progress dots and next', async () => {
    const { onIndex } = renderTour(0);
    const card = screen.getByRole('dialog', { name: 'Welcome' });
    expect(card).toHaveAccessibleDescription('Start here.');
    expect(card).toHaveFocus();
    expect(screen.getByRole('group', { name: 'Step 1 of 3' })).toBeInTheDocument();
    expect(screen.getAllByTestId('tour-dot')[0]).toHaveAttribute('aria-current', 'step');
    expect(screen.queryByTestId('tour-back')).not.toBeInTheDocument();
    await userEvent.click(screen.getByTestId('tour-next'));
    expect(onIndex).toHaveBeenCalledWith(1);
  });

  it('goes back and forward with the arrow keys and skips with Escape', () => {
    const { onIndex, onSkip } = renderTour(1);
    const card = screen.getByRole('dialog', { name: 'Patients' });
    fireEvent.keyDown(card, { key: 'ArrowLeft' });
    fireEvent.keyDown(card, { key: 'ArrowRight' });
    expect(onIndex.mock.calls).toEqual([[0], [2]]);
    fireEvent.keyDown(card, { key: 'Escape' });
    expect(onSkip).toHaveBeenCalledOnce();
  });

  it('finishes on the last step and closes from the close button', async () => {
    const { onFinish, onSkip } = renderTour(2);
    expect(screen.getByTestId('tour-next')).toHaveTextContent('Done');
    await userEvent.click(screen.getByTestId('tour-next'));
    expect(onFinish).toHaveBeenCalledOnce();
    await userEvent.click(screen.getByTestId('tour-close'));
    expect(onSkip).toHaveBeenCalledOnce();
  });

  it('jumps to a step from its dot', async () => {
    const { onIndex } = renderTour(0);
    await userEvent.click(screen.getByRole('button', { name: 'Go to step 3: Done soon' }));
    expect(onIndex).toHaveBeenCalledWith(2);
  });

  it('docks to the bottom on a phone and keeps the same card between steps', () => {
    const onIndex = vi.fn();
    const { rerender } = renderWithProviders(
      <Tour steps={steps} index={0} onIndex={onIndex} onFinish={vi.fn()} onSkip={vi.fn()} docked />,
    );
    const card = screen.getByTestId('tour-card');
    expect(card).toHaveClass('docked');
    rerender(<Tour steps={steps} index={2} onIndex={onIndex} onFinish={vi.fn()} onSkip={vi.fn()} docked />);
    expect(screen.getByTestId('tour-card')).toBe(card);
    expect(card).toHaveTextContent('Last one.');
  });
});
