import { createTheme } from '@mui/material/styles'

// The only place theme values live (section 18.2). CSS variables let component CSS files use
// var(--mui-palette-*) and var(--mui-shape-borderRadius) without importing the theme.
export const theme = createTheme({
  cssVariables: true,
  palette: {
    primary: { main: '#2e7d6f' },
    secondary: { main: '#c77d2e' },
    background: { default: '#f6f7f6' },
  },
  typography: {
    fontFamily: '"Roboto", "Helvetica", "Arial", sans-serif',
  },
  shape: { borderRadius: 8 },
})
