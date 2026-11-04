import './Providers.css';
import '../global.css';
import type { ReactNode } from 'react';
import { QueryClientProvider } from '@tanstack/react-query';
import { StyledEngineProvider, ThemeProvider } from '@mui/material/styles';
import CssBaseline from '@mui/material/CssBaseline';
import { createQueryClient } from '../../api/queryClient';
import { theme } from '../theme';
import { SocketProvider } from './SocketProvider';

type Props = { children: ReactNode };

const queryClient = createQueryClient({
  queries: { retry: 1, staleTime: 10_000, refetchOnWindowFocus: false },
});

export function Providers({ children }: Props) {
  return (
    <StyledEngineProvider injectFirst>
      <ThemeProvider theme={theme}>
        <CssBaseline />
        <QueryClientProvider client={queryClient}>
          <SocketProvider>
            <div className="providers">{children}</div>
          </SocketProvider>
        </QueryClientProvider>
      </ThemeProvider>
    </StyledEngineProvider>
  );
}
