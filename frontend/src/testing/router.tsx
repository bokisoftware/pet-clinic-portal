import type { ReactElement } from 'react';
import { render } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClientProvider } from '@tanstack/react-query';
import { ThemeProvider } from '@mui/material/styles';
import { AdapterDayjs } from '@mui/x-date-pickers/AdapterDayjs';
import { LocalizationProvider } from '@mui/x-date-pickers/LocalizationProvider';
import { createMemoryRouter, RouterProvider, useLocation, type RouteObject } from 'react-router';
import { theme } from '../app/theme';
import type { ReactNode } from 'react';
import type { QueryClient } from '@tanstack/react-query';
import type { RenderResult } from '@testing-library/react';
import { createQueryClient } from '../api/queryClient';

export function createTestQueryClient(): QueryClient {
  return createQueryClient({ queries: { retry: false, gcTime: Infinity }, mutations: { retry: false } });
}

export type RouterRender = RenderResult & {
  router: ReturnType<typeof createMemoryRouter>;
  queryClient: QueryClient;
  user: ReturnType<typeof userEvent.setup>;
};

export type Options = {
  route?: string;
  path?: string;
  routes?: RouteObject[];
  queryClient?: QueryClient;
  userOptions?: Parameters<typeof userEvent.setup>[0];
};

export type TestProvidersProps = { queryClient: QueryClient; children: ReactNode };

export function LocationProbe() {
  const location = useLocation();
  return <div data-testid="location">{`${location.pathname}${location.search}`}</div>;
}

export function TestProviders({ queryClient, children }: TestProvidersProps) {
  return (
    <ThemeProvider theme={theme}>
      <LocalizationProvider dateAdapter={AdapterDayjs}>
        <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
      </LocalizationProvider>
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
