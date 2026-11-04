import { createElement, type ReactElement, type ReactNode } from 'react';
import { render, type RenderResult } from '@testing-library/react';
import { QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router';
import { createQueryClient } from '../api/queryClient';

export function renderWithProviders(ui: ReactElement, opts: { route?: string } = {}): RenderResult {
  const queryClient = createQueryClient({ queries: { retry: false }, mutations: { retry: false } });
  function Wrapper({ children }: { children: ReactNode }) {
    return createElement(
      QueryClientProvider,
      { client: queryClient },
      createElement(MemoryRouter, { initialEntries: [opts.route ?? '/'] }, children),
    );
  }
  return render(ui, { wrapper: Wrapper });
}
