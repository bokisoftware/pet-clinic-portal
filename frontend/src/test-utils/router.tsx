import type { ReactElement, ReactNode } from 'react';
import { render, type RenderResult } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClientProvider, type QueryClient } from '@tanstack/react-query';
import { ThemeProvider } from '@mui/material/styles';
import { createMemoryRouter, RouterProvider, useLocation, type RouteObject } from 'react-router';
import { createQueryClient } from '../api/queryClient';
import { theme } from '../app/theme';

export type RouterRender = RenderResult & {
  router: ReturnType<typeof createMemoryRouter>;
  queryClient: QueryClient;
  user: ReturnType<typeof userEvent.setup>;
};

type Options = {
  route?: string;
  path?: string;
  routes?: RouteObject[];
  queryClient?: QueryClient;
  userOptions?: Parameters<typeof userEvent.setup>[0];
};

export function createTestQueryClient(): QueryClient {
  return createQueryClient({ queries: { retry: false, gcTime: Infinity }, mutations: { retry: false } });
}

export function LocationProbe() {
  const location = useLocation();
  return <div data-testid="location">{`${location.pathname}${location.search}`}</div>;
}

export function TestProviders({ queryClient, children }: { queryClient: QueryClient; children: ReactNode }) {
  return (
    <ThemeProvider theme={theme}>
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    </ThemeProvider>
  );
}

export function renderRoute(ui: ReactElement | null, options: Options = {}): RouterRender {
  const queryClient = options.queryClient ?? createTestQueryClient();
  const path = options.path ?? '/';
  const routes: RouteObject[] = options.routes ?? [
    {
      path,
      element: (
        <>
          {ui}
          <LocationProbe />
        </>
      ),
    },
    { path: '*', element: <LocationProbe /> },
  ];
  const router = createMemoryRouter(routes, { initialEntries: [options.route ?? path] });
  const user = userEvent.setup(options.userOptions);
  const result = render(
    <TestProviders queryClient={queryClient}>
      <RouterProvider router={router} />
    </TestProviders>,
  );
  return { ...result, router, queryClient, user };
}
