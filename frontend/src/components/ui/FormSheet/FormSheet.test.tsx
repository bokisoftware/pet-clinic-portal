import { act, screen, waitFor } from '@testing-library/react';
import { StrictMode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { setPhone } from '../../../testing/media';
import { renderRoute } from '../../../testing/router';
import { FormSheet } from '.';

export type Props = { open?: boolean; onClose?: () => void; onSubmit?: () => void };

function sheet(props: Props = {}) {
  return (
    <FormSheet
      open={props.open ?? true}
      title="New pet"
      onClose={props.onClose ?? vi.fn()}
      onSubmit={(event) => {
        event.preventDefault();
        props.onSubmit?.();
      }}
      submitLabel="Create"
      submitting={false}
      submitTestId="create-button"
      className="pet-sheet"
      testId="pet-sheet"
    >
      <label>
        Name
        <input />
      </label>
    </FormSheet>
  );
}

describe('FormSheet', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('renders a desktop dialog with a title, cancel and submit actions', async () => {
    const onClose = vi.fn();
    const onSubmit = vi.fn();
    const { user } = renderRoute(sheet({ onClose, onSubmit }));
    expect(screen.getByRole('dialog')).not.toHaveClass('MuiDialog-paperFullScreen');
    expect(screen.getByRole('heading', { name: 'New pet' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Back' })).not.toBeInTheDocument();
    await user.click(screen.getByTestId('create-button'));
    expect(onSubmit).toHaveBeenCalledTimes(1);
    await user.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('does not touch history on desktop', () => {
    const push = vi.spyOn(window.history, 'pushState');
    renderRoute(sheet());
    expect(push).not.toHaveBeenCalled();
  });

  it('opens full screen on a phone with a back arrow that closes it', async () => {
    setPhone(true);
    const onClose = vi.fn();
    const { user } = renderRoute(sheet({ onClose }));
    expect(screen.getByTestId('pet-sheet')).toHaveClass('phone');
    expect(screen.queryByRole('button', { name: 'Cancel' })).not.toBeInTheDocument();
    expect(screen.getByText('New pet')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Back' }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('closes on the phone back gesture through a pushed history entry', () => {
    setPhone(true);
    const onClose = vi.fn();
    renderRoute(sheet({ onClose }));
    expect(window.history.state).toMatchObject({ formSheet: expect.any(String) });
    act(() => {
      window.dispatchEvent(new PopStateEvent('popstate'));
    });
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('pops its own history entry when closed by the app', async () => {
    setPhone(true);
    const back = vi.spyOn(window.history, 'back').mockImplementation(() => undefined);
    const { rerender } = renderRoute(sheet({ open: true }));
    rerender(<></>);
    await waitFor(() => expect(back).toHaveBeenCalledTimes(1));
  });

  it('stays open when React mounts its effects twice', async () => {
    setPhone(true);
    const back = vi.spyOn(window.history, 'back').mockImplementation(() => undefined);
    renderRoute(<StrictMode>{sheet({ open: true })}</StrictMode>);
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(back).not.toHaveBeenCalled();
  });

  it('leaves history alone when the entry was already popped', async () => {
    setPhone(true);
    const back = vi.spyOn(window.history, 'back').mockImplementation(() => undefined);
    const { unmount } = renderRoute(sheet({ open: true }));
    window.history.replaceState({ other: true }, '');
    unmount();
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(back).not.toHaveBeenCalled();
  });
});
