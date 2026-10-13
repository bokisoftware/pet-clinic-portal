import './Providers.css'
import '../global.css'
import type { ReactNode } from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { StyledEngineProvider, ThemeProvider } from '@mui/material/styles'
import CssBaseline from '@mui/material/CssBaseline'
import { theme } from '../theme'
import { SocketProvider } from './SocketProvider'

type Props = { children: ReactNode }

const queryClient = new QueryClient({
  defaultOptions: { queries: { retry: 1, staleTime: 10_000, refetchOnWindowFocus: false } },
})

// injectFirst: MUI styles go in before ours, so component CSS files override MUI defaults at equal specificity.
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
  )
}
