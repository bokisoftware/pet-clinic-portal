import { cleanup, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { TourStep } from '../../../../lib/tours.types';
import { renderWithProviders } from '../../../../test-utils/render';
import { PortalTour } from './PortalTour';

const steps: TourStep[] = [
  { target: null, title: 'Welcome', body: 'Start here.' },
  { target: '[data-testid="anchor"]', inMenu: true, title: 'Patients', body: 'Records live here.' },
  { target: null, title: 'Done soon', body: 'Last one.' },
];

function renderTour() {
  const finish = vi.fn();
  const skip = vi.fn();
  const onMenu = vi.fn(() => Promise.resolve());
  renderWithProviders(
    <>
      <button data-testid="anchor">Patients</button>
      <PortalTour tour={{ steps, running: true, run: 0, finish, leave: skip }} onMenu={onMenu} />
    </>,
  );
  return { finish, skip, onMenu };
}

describe('PortalTour', () => {
  afterEach(() => cleanup());

  it('walks the steps with next and back, asks for the menu on menu steps and finishes', async () => {
    const { finish, skip, onMenu } = renderTour();
    const first = await screen.findByRole('dialog', { name: 'Welcome' });
    expect(first).toHaveAccessibleDescription('Start here.');
    expect(screen.getByRole('group', { name: 'Step 1 of 3' })).toBeInTheDocument();
    expect(screen.queryByTestId('tour-back')).not.toBeInTheDocument();
    expect(onMenu).toHaveBeenLastCalledWith(false);

    await userEvent.click(screen.getByTestId('tour-next'));
    expect(await screen.findByRole('dialog', { name: 'Patients' })).toBeInTheDocument();
    expect(onMenu).toHaveBeenLastCalledWith(true);

    await userEvent.click(screen.getByTestId('tour-back'));
    expect(await screen.findByRole('dialog', { name: 'Welcome' })).toBeInTheDocument();

    await userEvent.click(screen.getAllByTestId('tour-dot')[2]!);
    expect(await screen.findByRole('dialog', { name: 'Done soon' })).toBeInTheDocument();
    expect(screen.getByTestId('tour-next')).toHaveTextContent('Done');
    await userEvent.click(screen.getByTestId('tour-next'));
    await waitFor(() => expect(finish).toHaveBeenCalledOnce());
    expect(skip).not.toHaveBeenCalled();
    expect(onMenu).toHaveBeenLastCalledWith(false);
  });

  it('skips from the skip button, the close button and Escape', async () => {
    for (const leave of [
      () => userEvent.click(screen.getByTestId('tour-skip')),
      () => userEvent.click(screen.getByTestId('tour-close')),
      () => userEvent.keyboard('{Escape}'),
    ]) {
      const { finish, skip } = renderTour();
      await screen.findByRole('dialog', { name: 'Welcome' });
      await leave();
      await waitFor(() => expect(skip).toHaveBeenCalledOnce());
      expect(finish).not.toHaveBeenCalled();
      cleanup();
    }
  });

  it('renders nothing when the tour is not running', () => {
    renderWithProviders(
      <PortalTour
        tour={{ steps, running: false, run: 0, finish: vi.fn(), leave: vi.fn() }}
        onMenu={vi.fn()}
      />,
    );
    expect(screen.queryByTestId('tour-card')).not.toBeInTheDocument();
  });
});
