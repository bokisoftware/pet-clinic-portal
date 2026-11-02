import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { ApiError } from '../../api/client';
import { DEMO_PASSWORD, STAFF_DEMO_ACCOUNTS } from '../../lib/demoAccounts';
import { renderWithProviders } from '../../test-utils/render';
import { LoginForm } from '.';

describe('LoginForm', () => {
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
    renderWithProviders(<LoginForm onSubmit={onSubmit} demoAccounts={STAFF_DEMO_ACCOUNTS} />);
    await userEvent.click(screen.getByTestId('demo-account-button'));
    const options = await screen.findAllByTestId('demo-account-option');
    expect(options).toHaveLength(STAFF_DEMO_ACCOUNTS.length);
    await userEvent.click(screen.getByRole('menuitem', { name: /Dr. Ben Carter/ }));
    await waitFor(() =>
      expect(onSubmit).toHaveBeenCalledWith({ email: 'ben.carter@test.com', password: DEMO_PASSWORD }),
    );
    expect(screen.getByTestId('email-input')).toHaveValue('ben.carter@test.com');
  });

  it('hides the demo picker without demo accounts and disables the form when asked', () => {
    renderWithProviders(<LoginForm onSubmit={vi.fn()} disabled />);
    expect(screen.queryByTestId('demo-account-button')).not.toBeInTheDocument();
    expect(screen.getByTestId('login-button')).toBeDisabled();
  });

  it('closes the demo picker without submitting when dismissed', async () => {
    const onSubmit = vi.fn();
    renderWithProviders(<LoginForm onSubmit={onSubmit} demoAccounts={STAFF_DEMO_ACCOUNTS} />);
    await userEvent.click(screen.getByTestId('demo-account-button'));
    await screen.findByRole('menu');
    await userEvent.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole('menu')).not.toBeInTheDocument());
    expect(onSubmit).not.toHaveBeenCalled();
  });
});
