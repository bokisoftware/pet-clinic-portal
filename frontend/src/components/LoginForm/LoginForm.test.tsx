import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '../../api/client';
import type { DemoAccount } from '../../api/generated/portal';
import { handleListDemoAccounts } from '../../api/generated/portal/msw.gen';
import { server } from '../../test-utils/msw';
import { renderWithProviders } from '../../test-utils/render';
import { LoginForm } from '.';

const ACCOUNTS: DemoAccount[] = [
  {
    portal: 'staff',
    clinicSlug: null,
    label: 'Dr. Ann James',
    detail: 'Clinic manager',
    email: 'ann.james@test.com',
    password: 'Passw0rd!',
  },
  {
    portal: 'staff',
    clinicSlug: null,
    label: 'Dr. Ben Carter',
    detail: 'Vet',
    email: 'ben.carter@test.com',
    password: 'Passw0rd!',
  },
  {
    portal: 'owner',
    clinicSlug: 'north-paws',
    label: 'Mia Walker',
    detail: 'Max',
    email: 'mia.walker@test.com',
    password: 'Passw0rd!',
  },
];

describe('LoginForm', () => {
  beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
  afterAll(() => server.close());
  beforeEach(() => server.use(handleListDemoAccounts({ body: { accounts: ACCOUNTS } })));
  afterEach(() => server.resetHandlers());

  it('requires both fields before submitting', async () => {
    const onSubmit = vi.fn();
    renderWithProviders(<LoginForm onSubmit={onSubmit} />);
    await userEvent.click(screen.getByTestId('login-button'));
    expect(await screen.findByText('Email is required')).toBeInTheDocument();
    expect(screen.getByText('Password is required')).toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('submits the typed credentials', async () => {
    const onSubmit = vi.fn().mockResolvedValue(undefined);
    renderWithProviders(<LoginForm onSubmit={onSubmit} />);
    await userEvent.type(screen.getByTestId('email-input'), 'mia@example.com');
    await userEvent.type(screen.getByTestId('password-input'), 'Passw0rd!');
    await userEvent.click(screen.getByTestId('login-button'));
    await waitFor(() =>
      expect(onSubmit).toHaveBeenCalledWith({ email: 'mia@example.com', password: 'Passw0rd!' }),
    );
  });

  it('shows a friendly message on 401 and a generic one otherwise', async () => {
    const onSubmit = vi.fn().mockRejectedValueOnce(new ApiError(401, 'UNAUTHORIZED', 'Invalid credentials'));
    renderWithProviders(<LoginForm onSubmit={onSubmit} />);
    await userEvent.type(screen.getByTestId('email-input'), 'a@b.c');
    await userEvent.type(screen.getByTestId('password-input'), 'x');
    await userEvent.click(screen.getByTestId('login-button'));
    expect(await screen.findByTestId('login-error')).toHaveTextContent('Invalid credentials');
    onSubmit.mockRejectedValueOnce(new Error('network'));
    await userEvent.click(screen.getByTestId('login-button'));
    expect(await screen.findByTestId('login-error')).toHaveTextContent('Logging in failed. Try again.');
  });

  it('a demo account fills the demo credentials and submits them', async () => {
    const onSubmit = vi.fn().mockResolvedValue(undefined);
    renderWithProviders(<LoginForm onSubmit={onSubmit} demoPortal="staff" />);
    await userEvent.click(await screen.findByTestId('demo-account-button'));
    const options = await screen.findAllByTestId('demo-account-option');
    expect(options).toHaveLength(2);
    await userEvent.click(screen.getByRole('menuitem', { name: /Dr. Ben Carter/ }));
    await waitFor(() =>
      expect(onSubmit).toHaveBeenCalledWith({ email: 'ben.carter@test.com', password: 'Passw0rd!' }),
    );
    expect(screen.getByTestId('email-input')).toHaveValue('ben.carter@test.com');
  });

  it('offers an owner only the demo owners of the clinic they log in to', async () => {
    renderWithProviders(<LoginForm onSubmit={vi.fn()} demoPortal="owner" clinicSlug="north-paws" />);
    await userEvent.click(await screen.findByTestId('demo-account-button'));
    expect(await screen.findAllByTestId('demo-account-option')).toHaveLength(1);
    expect(screen.getByRole('menuitem', { name: /Mia Walker/ })).toBeInTheDocument();
  });

  it('hides the demo picker without demo accounts and disables the form when asked', () => {
    renderWithProviders(<LoginForm onSubmit={vi.fn()} disabled />);
    expect(screen.queryByTestId('demo-account-button')).not.toBeInTheDocument();
    expect(screen.getByTestId('login-button')).toBeDisabled();
  });

  it('closes the demo picker without submitting when dismissed', async () => {
    const onSubmit = vi.fn();
    renderWithProviders(<LoginForm onSubmit={onSubmit} demoPortal="staff" />);
    await userEvent.click(await screen.findByTestId('demo-account-button'));
    await screen.findByRole('menu');
    await userEvent.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole('menu')).not.toBeInTheDocument());
    expect(onSubmit).not.toHaveBeenCalled();
  });
});
