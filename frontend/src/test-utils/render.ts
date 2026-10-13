import { createElement, type ReactElement, type ReactNode } from 'react'
import { render, type RenderResult } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter } from 'react-router'

// Shared render helper for component tests: fresh QueryClient (no retries) + MemoryRouter.
export function renderWithProviders(ui: ReactElement, opts: { route?: string } = {}): RenderResult {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  })
  function Wrapper({ children }: { children: ReactNode }) {
    return createElement(
      QueryClientProvider,
      { client: queryClient },
      createElement(MemoryRouter, { initialEntries: [opts.route ?? '/'] }, children),
    )
  }
  return render(ui, { wrapper: Wrapper })
}
