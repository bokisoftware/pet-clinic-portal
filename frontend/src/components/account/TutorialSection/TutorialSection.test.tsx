import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { onTourRequest } from '../../../lib/tours';
import { renderWithProviders } from '../../../test-utils/render';
import { TutorialSection } from '.';

describe('TutorialSection', () => {
  it('asks the tour of its portal to start again', async () => {
    const requested = vi.fn();
    const stop = onTourRequest(requested);
    renderWithProviders(<TutorialSection portal="vet" />);
    await userEvent.click(screen.getByTestId('restart-tutorial-button'));
    stop();
    expect(requested).toHaveBeenCalledTimes(1);
    expect(requested).toHaveBeenCalledWith('vet');
  });
});
