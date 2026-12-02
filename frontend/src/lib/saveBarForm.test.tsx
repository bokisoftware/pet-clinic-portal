import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useForm } from 'react-hook-form';
import { describe, expect, it, vi } from 'vitest';
import { problemBody } from '../testing/problems';
import { SaveBarContext } from './saveBar';
import type { SaveBarApi, SaveBarSection } from './saveBar';
import { useSaveBarForm } from './saveBarForm';

export type Values = { name: string; phone: string };

export type ProfileFormProps = { persist: (values: Values) => Promise<void> };

function ProfileForm({ persist }: ProfileFormProps) {
  const form = useForm<Values>({ defaultValues: { name: 'Mia', phone: '' } });
  useSaveBarForm('profile', form, persist);
  const { errors } = form.formState;
  return (
    <form>
      <label>
        Name
        <input {...form.register('name', { required: 'Name is required' })} />
      </label>
      <label>
        Phone
        <input {...form.register('phone')} />
      </label>
      <output data-testid="name-error">{errors.name?.message ?? ''}</output>
      <output data-testid="phone-error">{errors.phone?.message ?? ''}</output>
      <output data-testid="root-error">{errors.root?.message ?? ''}</output>
    </form>
  );
}

function setup(persist: (values: Values) => Promise<void>) {
  const reports = new Map<string, SaveBarSection | null>();
  const api: SaveBarApi = { report: (id, s) => reports.set(id, s) };
  const view = render(
    <SaveBarContext.Provider value={api}>
      <ProfileForm persist={persist} />
    </SaveBarContext.Provider>,
  );
  const current = () => reports.get('profile') ?? null;
  return { view, current, user: userEvent.setup() };
}

describe('useSaveBarForm', () => {
  it('reports a clean section first and a dirty one after an edit', async () => {
    const { current, user } = setup(async () => undefined);
    expect(current()?.dirty).toBe(false);
    await user.type(screen.getByLabelText('Phone'), '060');
    expect(current()?.dirty).toBe(true);
  });

  it('saving persists the values and resets the form to them', async () => {
    const persist = vi.fn(async () => undefined);
    const { current, user } = setup(persist);
    await user.type(screen.getByLabelText('Phone'), '060');
    let saved = false;
    await act(async () => {
      saved = (await current()?.save()) ?? false;
    });
    expect(saved).toBe(true);
    expect(persist).toHaveBeenCalledWith({ name: 'Mia', phone: '060' });
    expect(current()?.dirty).toBe(false);
  });

  it('an invalid form is not persisted and reports failure', async () => {
    const persist = vi.fn(async () => undefined);
    const { current, user } = setup(persist);
    await user.clear(screen.getByLabelText('Name'));
    let saved = true;
    await act(async () => {
      saved = (await current()?.save()) ?? true;
    });
    expect(saved).toBe(false);
    expect(persist).not.toHaveBeenCalled();
    expect(screen.getByTestId('name-error')).toHaveTextContent('Name is required');
  });

  it('places server field errors on the matching inputs', async () => {
    const { current, user } = setup(async () => {
      throw problemBody(400, 'Invalid', [{ path: 'phone', message: 'Not a phone number' }]);
    });
    await user.type(screen.getByLabelText('Phone'), 'abc');
    let saved = true;
    await act(async () => {
      saved = (await current()?.save()) ?? true;
    });
    expect(saved).toBe(false);
    expect(screen.getByTestId('phone-error')).toHaveTextContent('Not a phone number');
    expect(screen.getByTestId('root-error')).toBeEmptyDOMElement();
    expect(current()?.dirty).toBe(true);
  });

  it('shows the API message at the form root when no field matches', async () => {
    const { current, user } = setup(async () => {
      throw problemBody(409, 'Someone else changed this', [{ path: 'other', message: 'x' }]);
    });
    await user.type(screen.getByLabelText('Phone'), '1');
    await act(async () => {
      await current()?.save();
    });
    expect(screen.getByTestId('root-error')).toHaveTextContent('Someone else changed this');
  });

  it('shows a generic message for unexpected failures', async () => {
    const { current, user } = setup(async () => {
      throw new TypeError('network');
    });
    await user.type(screen.getByLabelText('Phone'), '1');
    await act(async () => {
      await current()?.save();
    });
    expect(screen.getByTestId('root-error')).toHaveTextContent('Saving failed. Try again.');
  });

  it('discard restores the loaded values', async () => {
    const { current, user } = setup(async () => undefined);
    await user.type(screen.getByLabelText('Phone'), '060');
    act(() => current()?.discard());
    expect(screen.getByLabelText('Phone')).toHaveValue('');
    expect(current()?.dirty).toBe(false);
  });

  it('unregisters the section when the form unmounts', () => {
    const { current, view } = setup(async () => undefined);
    expect(current()).not.toBeNull();
    view.unmount();
    expect(current()).toBeNull();
  });
});
