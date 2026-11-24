import { render, screen } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { describe, expect, it, vi } from 'vitest';

const tracking = vi.hoisted(() => ({ reportError: vi.fn() }));
vi.mock('../../../lib/errorTracking', () => tracking);

import { RouteError } from '.';

function Broken(): never {
  throw new Error('render failed');
}

describe('RouteError', () => {
  it('reports a crashed page and offers a reload', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const router = createMemoryRouter([
      { errorElement: <RouteError />, children: [{ path: '/', Component: Broken }] },
    ]);
    render(<RouterProvider router={router} />);
    expect(await screen.findByTestId('route-error')).toHaveTextContent('This page could not be shown');
    expect(screen.getByTestId('route-error-reload')).toBeInTheDocument();
    expect(tracking.reportError).toHaveBeenCalledWith(expect.objectContaining({ message: 'render failed' }));
  });
});
