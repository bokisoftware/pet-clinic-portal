import type { ReactNode } from 'react';
import type { QueryClient } from '@tanstack/react-query';
import type { RenderResult } from '@testing-library/react';
import type userEvent from '@testing-library/user-event';
import type { createMemoryRouter, RouteObject } from 'react-router';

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
