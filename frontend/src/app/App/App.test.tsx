import { render, screen, waitFor } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { getAuthState } from '../../auth/store';
import { server } from '../../test-utils/msw';
import { App } from './App';

describe('App', () => {
  beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
  afterAll(() => server.close());

  it('boots without a session and shows the clinic login on the root route', async () => {
    server.use(http.post('*/api/v1/auth/refresh', () => new HttpResponse(null, { status: 204 })));
    render(<App />);
    expect(await screen.findByTestId('clinic-login-page')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Log in' })).toBeInTheDocument();
    await waitFor(() => expect(getAuthState().status).toBe('anonymous'));
  });
});
