import './Providers.css';
import '../global.css';
import { QueryClientProvider } from '@tanstack/react-query';
import { StyledEngineProvider, ThemeProvider } from '@mui/material/styles';
import CssBaseline from '@mui/material/CssBaseline';
import { theme } from '../theme';
import { SocketProvider } from './SocketProvider';
import type { Props } from './Providers.types';
import { queryClient } from './Providers.constants';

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
