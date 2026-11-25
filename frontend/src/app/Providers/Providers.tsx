import './Providers.css';
import '../global.css';
import { QueryClientProvider } from '@tanstack/react-query';
import { StyledEngineProvider, ThemeProvider } from '@mui/material/styles';
import CssBaseline from '@mui/material/CssBaseline';
import { useMemo, useSyncExternalStore } from 'react';
import { currentAccent, subscribeAccent } from '../appearance';
import { createAppTheme } from '../theme';
import { SocketProvider } from './SocketProvider';
import type { Props } from './Providers.types';
import { queryClient } from './Providers.constants';

export function Providers({ children }: Props) {
  const accent = useSyncExternalStore(subscribeAccent, currentAccent, currentAccent);
  const theme = useMemo(() => createAppTheme(accent), [accent]);
  return (
    <StyledEngineProvider injectFirst>
      <ThemeProvider theme={theme} defaultMode="system" disableTransitionOnChange>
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
