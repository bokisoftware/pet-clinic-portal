import { useState } from 'react';
import { screen, waitFor } from '@testing-library/react';
import { useForm } from 'react-hook-form';
import { Link } from 'react-router';
import { describe, expect, it, vi } from 'vitest';
import { problemBody } from '../../../testing/problems';
import { useSaveBarForm } from '../../../lib/saveBarForm';
import { LocationProbe, renderRoute } from '../../../testing/router';
import { SaveBar } from '.';

export type Persist = (values: { name: string }) => Promise<void>;

export type NameSectionProps = { id: string; initial: string; persist: Persist };

export type PageProps = { profile: Persist; hours: Persist };

function NameSection({ id, initial, persist }: NameSectionProps) {
  const form = useForm({ defaultValues: { name: initial } });
  useSaveBarForm(id, form, persist);
  const { errors } = form.formState;
  return (
    <div>
      <input aria-label={id} {...form.register('name', { required: 'Required' })} />
      {errors.name && <p data-testid={`${id}-field-error`}>{errors.name.message}</p>}
      {errors.root && <p data-testid={`${id}-root-error`}>{errors.root.message}</p>}
    </div>
  );
}

function Page({ profile, hours }: PageProps) {
  const [showHours, setShowHours] = useState(true);
  return (
    <SaveBar>
      <NameSection id="profile" initial="North Paws" persist={profile} />
      {showHours && <NameSection id="hours" initial="9-17" persist={hours} />}
      <button type="button" onClick={() => setShowHours(false)}>
        Hide hours
      </button>
      <Link to="/elsewhere">Away</Link>
      <Link to="/settings?tab=team">Team tab</Link>
      <LocationProbe />
    </SaveBar>
  );
}

function renderPage(
  profile: Persist = vi.fn(async () => undefined),
  hours: Persist = vi.fn(async () => undefined),
) {
  return renderRoute(null, {
    route: '/settings',
    routes: [
      { path: '/settings', element: <Page profile={profile} hours={hours} /> },
      { path: '/elsewhere', element: <LocationProbe /> },
    ],
  });
}

describe('SaveBar', { timeout: 20000 }, () => {
  it('stays hidden until a section becomes dirty', async () => {
    const { user } = renderPage();
    expect(screen.queryByTestId('save-bar')).not.toBeInTheDocument();
    await user.type(screen.getByRole('textbox', { name: 'profile' }), '!');
    expect(await screen.findByTestId('save-bar')).toHaveTextContent('Unsaved changes');
  });

  it('discard resets every dirty section and hides the bar', async () => {
    const { user } = renderPage();
    await user.type(screen.getByRole('textbox', { name: 'profile' }), ' Clinic');
    await user.type(screen.getByRole('textbox', { name: 'hours' }), '30');
    await user.click(await screen.findByTestId('save-bar-discard'));
    expect(screen.getByRole('textbox', { name: 'profile' })).toHaveValue('North Paws');
    expect(screen.getByRole('textbox', { name: 'hours' })).toHaveValue('9-17');
    await waitFor(() => expect(screen.queryByTestId('save-bar')).not.toBeInTheDocument());
  });

  it('save persists every dirty section, hides the bar and confirms', async () => {
    const profile = vi.fn<Persist>(async () => undefined);
    const hours = vi.fn<Persist>(async () => undefined);
    const { user } = renderPage(profile, hours);
    await user.type(screen.getByRole('textbox', { name: 'profile' }), ' Vet');
    await user.type(screen.getByRole('textbox', { name: 'hours' }), '30');
    await user.click(await screen.findByTestId('save-bar-save'));
    await waitFor(() => expect(screen.queryByTestId('save-bar')).not.toBeInTheDocument());
    expect(profile).toHaveBeenCalledWith({ name: 'North Paws Vet' });
    expect(hours).toHaveBeenCalledWith({ name: '9-1730' });
    expect(await screen.findByText('Saved')).toBeInTheDocument();
  });

  it('skips clean sections when saving', async () => {
    const profile = vi.fn<Persist>(async () => undefined);
    const hours = vi.fn<Persist>(async () => undefined);
    const { user } = renderPage(profile, hours);
    await user.type(screen.getByRole('textbox', { name: 'hours' }), '!');
    await user.click(await screen.findByTestId('save-bar-save'));
    await waitFor(() => expect(hours).toHaveBeenCalledTimes(1));
    expect(profile).not.toHaveBeenCalled();
  });

  it('keeps the bar with a failure message and places server field errors on the field', async () => {
    const profile = vi.fn<Persist>(async () => {
      throw problemBody(400, 'Invalid', [{ path: 'name', message: 'Name taken' }]);
    });
    const hours = vi.fn<Persist>(async () => undefined);
    const { user } = renderPage(profile, hours);
    await user.type(screen.getByRole('textbox', { name: 'profile' }), '!');
    await user.type(screen.getByRole('textbox', { name: 'hours' }), '!');
    await user.click(await screen.findByTestId('save-bar-save'));
    expect(await screen.findByTestId('profile-field-error')).toHaveTextContent('Name taken');
    expect(screen.getByTestId('save-bar')).toHaveTextContent('Some changes could not be saved');
    expect(hours).toHaveBeenCalledWith({ name: '9-17!' });
  });

  it('shows the API message as a form error when no field matches', async () => {
    const profile = vi.fn<Persist>(async () => {
      throw problemBody(409, 'Clinic was changed by someone else');
    });
    const { user } = renderPage(profile);
    await user.type(screen.getByRole('textbox', { name: 'profile' }), '!');
    await user.click(await screen.findByTestId('save-bar-save'));
    expect(await screen.findByTestId('profile-root-error')).toHaveTextContent(
      'Clinic was changed by someone else',
    );
  });

  it('shows a generic form error for unexpected failures', async () => {
    const profile = vi.fn<Persist>(async () => {
      throw new Error('offline');
    });
    const { user } = renderPage(profile);
    await user.type(screen.getByRole('textbox', { name: 'profile' }), '!');
    await user.click(await screen.findByTestId('save-bar-save'));
    expect(await screen.findByTestId('profile-root-error')).toHaveTextContent('Saving failed. Try again.');
  });

  it('does not call persist when client validation fails', async () => {
    const profile = vi.fn<Persist>(async () => undefined);
    const { user } = renderPage(profile);
    await user.clear(screen.getByRole('textbox', { name: 'profile' }));
    await user.click(await screen.findByTestId('save-bar-save'));
    expect(await screen.findByTestId('profile-field-error')).toHaveTextContent('Required');
    expect(profile).not.toHaveBeenCalled();
    expect(screen.getByTestId('save-bar')).toHaveTextContent('Some changes could not be saved');
  });

  it('drops a section from the bar when it unmounts', async () => {
    const { user } = renderPage();
    await user.type(screen.getByRole('textbox', { name: 'hours' }), '!');
    await screen.findByTestId('save-bar');
    await user.click(screen.getByRole('button', { name: 'Hide hours' }));
    await waitFor(() => expect(screen.queryByTestId('save-bar')).not.toBeInTheDocument());
  });

  it('asks before leaving the page with unsaved changes; stay keeps the page', async () => {
    const { user } = renderPage();
    await user.type(screen.getByRole('textbox', { name: 'profile' }), '!');
    await user.click(screen.getByRole('link', { name: 'Away' }));
    expect(await screen.findByText('Leave without saving?')).toBeInTheDocument();
    await user.click(screen.getByTestId('stay-button'));
    await waitFor(() => expect(screen.queryByText('Leave without saving?')).not.toBeInTheDocument());
    expect(screen.getByTestId('location')).toHaveTextContent('/settings');
    expect(screen.getByRole('textbox', { name: 'profile' })).toHaveValue('North Paws!');
  });

  it('leave proceeds with the blocked navigation', async () => {
    const { user } = renderPage();
    await user.type(screen.getByRole('textbox', { name: 'profile' }), '!');
    await user.click(screen.getByRole('link', { name: 'Away' }));
    await user.click(await screen.findByTestId('leave-button'));
    await waitFor(() => expect(screen.getByTestId('location')).toHaveTextContent('/elsewhere'));
  });

  it('lets query-only navigation on the same page through without asking', async () => {
    const { user } = renderPage();
    await user.type(screen.getByRole('textbox', { name: 'profile' }), '!');
    await user.click(screen.getByRole('link', { name: 'Team tab' }));
    expect(screen.getByTestId('location')).toHaveTextContent('/settings?tab=team');
    expect(screen.queryByText('Leave without saving?')).not.toBeInTheDocument();
  });

  it('leaves without asking when nothing is dirty', async () => {
    const { user } = renderPage();
    await user.click(screen.getByRole('link', { name: 'Away' }));
    expect(screen.getByTestId('location')).toHaveTextContent('/elsewhere');
  });

  it('warns on page unload only while dirty', async () => {
    const { user } = renderPage();
    const clean = new Event('beforeunload', { cancelable: true });
    window.dispatchEvent(clean);
    expect(clean.defaultPrevented).toBe(false);
    await user.type(screen.getByRole('textbox', { name: 'profile' }), '!');
    const dirty = new Event('beforeunload', { cancelable: true });
    window.dispatchEvent(dirty);
    expect(dirty.defaultPrevented).toBe(true);
  });
});
