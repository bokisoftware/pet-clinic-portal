import { createElement, type ReactElement } from 'react';
import { render, type RenderResult } from '@testing-library/react';
import { QueryClientProvider } from '@tanstack/react-query';
import { LocalizationProvider } from '@mui/x-date-pickers/LocalizationProvider';
import { AdapterDayjs } from '@mui/x-date-pickers/AdapterDayjs';
import { MemoryRouter } from 'react-router';
import { createQueryClient } from '../api/queryClient';
import type { ReactNode } from 'react';

export type RenderOptions = { route?: string };

type WrapperProps = { children: ReactNode };

export function renderWithProviders(ui: ReactElement, opts: RenderOptions = {}): RenderResult {
  const queryClient = createQueryClient({ queries: { retry: false }, mutations: { retry: false } });
  function Wrapper({ children }: WrapperProps) {
    return createElement(
      QueryClientProvider,
      { client: queryClient },
      createElement(
        LocalizationProvider,
        { dateAdapter: AdapterDayjs },
        createElement(MemoryRouter, { initialEntries: [opts.route ?? '/'] }, children),
      ),
    );
  }
  return render(ui, { wrapper: Wrapper });
}
