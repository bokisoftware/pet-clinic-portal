import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it } from 'vitest';
import { clearSession, setSession } from '../../../auth/store';
import { guideRun, stopTutorial } from '../../../lib/guide.store';
import { vetUser } from '../../../test-utils/fixtures';
import { renderWithProviders } from '../../../test-utils/render';
import { TutorialSection } from '.';

describe('TutorialSection', () => {
  afterEach(() => {
    stopTutorial();
    clearSession();
  });

  it('lists the walkthroughs of the portal and starts one', async () => {
    setSession('tok', vetUser);
    renderWithProviders(<TutorialSection portal="vet" />);
    expect(screen.getByTestId('tutorial-around-vet')).toHaveTextContent('Around the clinic portal');
    expect(screen.queryByTestId('tutorial-visit')).not.toBeInTheDocument();
    expect(screen.queryByTestId('tutorial-around-owner')).not.toBeInTheDocument();
    await userEvent.click(screen.getByTestId('tutorial-steps-around-vet'));
    expect(await screen.findByTestId('tutorial-step-around-vet-1')).toHaveTextContent('Today');
    await userEvent.click(screen.getByTestId('tutorial-start-around-vet'));
    expect(guideRun()).toMatchObject({ id: 'around-vet', index: 0 });
  });
});
