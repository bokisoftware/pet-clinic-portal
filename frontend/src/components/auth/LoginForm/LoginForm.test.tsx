import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { problemBody } from '../../../test-utils/problems';
import { server } from '../../../test-utils/msw';
import { renderWithProviders } from '../../../test-utils/render';
import { LoginForm } from '.';

describe('LoginForm', () => {
  beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
  afterAll(() => server.close());
  afterEach(() => server.resetHandlers());

  it('requires both fields before submitting', async () => {
    const onSubmit = vi.fn();
    renderWithProviders(<LoginForm onSubmit={onSubmit} />);
    await userEvent.click(screen.getByTestId('login-button'));
    expect(await screen.findAllByText('Required')).toHaveLength(2);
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
    const onSubmit = vi.fn().mockRejectedValueOnce(problemBody(401, 'Invalid credentials'));
    renderWithProviders(<LoginForm onSubmit={onSubmit} />);
    await userEvent.type(screen.getByTestId('email-input'), 'a@b.co');
    await userEvent.type(screen.getByTestId('password-input'), 'x');
    await userEvent.click(screen.getByTestId('login-button'));
    expect(await screen.findByTestId('login-error')).toHaveTextContent('Invalid credentials');
    onSubmit.mockRejectedValueOnce(new Error('network'));
    await userEvent.click(screen.getByTestId('login-button'));
    expect(await screen.findByTestId('login-error')).toHaveTextContent('Logging in failed. Try again.');
  });

  it('disables the form when asked', () => {
    renderWithProviders(<LoginForm onSubmit={vi.fn()} disabled />);
    expect(screen.getByTestId('login-button')).toBeDisabled();
  });
});
