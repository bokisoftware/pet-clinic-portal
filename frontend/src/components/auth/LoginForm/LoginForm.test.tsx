import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { http, HttpResponse } from 'msw';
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
    await userEvent.click(screen.getByTestId('login-with-password'));
    await userEvent.click(screen.getByTestId('login-button'));
    expect(await screen.findAllByText('Required')).toHaveLength(2);
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('submits the typed credentials', async () => {
    const onSubmit = vi.fn().mockResolvedValue(undefined);
    renderWithProviders(<LoginForm onSubmit={onSubmit} />);
    await userEvent.click(screen.getByTestId('login-with-password'));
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
    await userEvent.click(screen.getByTestId('login-with-password'));
    await userEvent.type(screen.getByTestId('email-input'), 'a@b.co');
    await userEvent.type(screen.getByTestId('password-input'), 'x');
    await userEvent.click(screen.getByTestId('login-button'));
    expect(await screen.findByTestId('login-error')).toHaveTextContent('Invalid credentials');
    onSubmit.mockRejectedValueOnce(new Error('network'));
    await userEvent.click(screen.getByTestId('login-button'));
    expect(await screen.findByTestId('login-error')).toHaveTextContent('Logging in failed. Try again.');
  });

  it('disables the form when asked', async () => {
    renderWithProviders(<LoginForm onSubmit={vi.fn()} disabled />);
    expect(screen.getByTestId('login-link-button')).toBeDisabled();
    await userEvent.click(screen.getByTestId('login-with-password'));
    expect(screen.getByTestId('login-button')).toBeDisabled();
  });

  it('starts with the email alone, sends a login link and keeps the email when switching to the password', async () => {
    let sent: unknown;
    server.use(
      http.post('*/api/v1/auth/link', async ({ request }) => {
        sent = await request.json();
        return new HttpResponse(null, { status: 204 });
      }),
    );
    renderWithProviders(<LoginForm onSubmit={vi.fn()} />);
    expect(screen.queryByTestId('password-input')).not.toBeInTheDocument();
    await userEvent.click(screen.getByTestId('login-link-button'));
    expect(await screen.findByText('Enter your email')).toBeInTheDocument();
    await userEvent.type(screen.getByTestId('email-input'), 'mia@example.com');
    await userEvent.click(screen.getByTestId('login-with-password'));
    expect(screen.getByTestId('email-input')).toHaveValue('mia@example.com');
    await userEvent.click(screen.getByTestId('login-with-email'));
    await userEvent.click(screen.getByTestId('login-link-button'));
    expect(await screen.findByTestId('login-link-sent')).toHaveTextContent('mia@example.com');
    expect(sent).toEqual({ email: 'mia@example.com' });
  });
});
