import { createTheme } from '@mui/material/styles'

// The only place theme values live (section 18.2). CSS variables let component CSS files use
// var(--mui-palette-*) and var(--mui-shape-borderRadius) without importing the theme.
//
// Type: 16px base, body line-height 1.5, headings 1.2, a ~1.25 step scale, no uppercase buttons,
// and secondary text dark enough for 7:1 contrast on white.
export const theme = createTheme({
  cssVariables: true,
  palette: {
    primary: { main: '#2e7d6f' },
    secondary: { main: '#c77d2e' },
    background: { default: '#f4f6f5' },
    text: { primary: '#1b201e', secondary: '#4b5553' },
    divider: 'rgba(27, 32, 30, 0.14)',
  },
  typography: {
    fontFamily: '"Roboto", "Helvetica", "Arial", sans-serif',
    fontSize: 16,
    h1: { fontSize: '2.75rem', lineHeight: 1.15, fontWeight: 700, letterSpacing: '-0.01em' },
    h2: { fontSize: '2.25rem', lineHeight: 1.2, fontWeight: 700, letterSpacing: '-0.01em' },
    h3: { fontSize: '1.875rem', lineHeight: 1.2, fontWeight: 600 },
    h4: { fontSize: '1.625rem', lineHeight: 1.2, fontWeight: 600 },
    h5: { fontSize: '1.3125rem', lineHeight: 1.25, fontWeight: 600 },
    h6: { fontSize: '1.125rem', lineHeight: 1.3, fontWeight: 600 },
    subtitle1: { fontSize: '1.0625rem', lineHeight: 1.4, fontWeight: 500 },
    subtitle2: { fontSize: '1rem', lineHeight: 1.4, fontWeight: 500 },
    body1: { fontSize: '1rem', lineHeight: 1.5 },
    body2: { fontSize: '0.9375rem', lineHeight: 1.5 },
    caption: { fontSize: '0.875rem', lineHeight: 1.4 },
    overline: { fontSize: '0.875rem', lineHeight: 1.4, fontWeight: 600, letterSpacing: '0.06em' },
    button: { fontSize: '0.9375rem', fontWeight: 600, textTransform: 'none', letterSpacing: 0 },
  },
  shape: { borderRadius: 8 },
  components: {
    MuiButton: { defaultProps: { disableElevation: true } },
    MuiChip: { styleOverrides: { label: { fontSize: '0.875rem' } } },
    MuiTableCell: {
      styleOverrides: {
        root: { fontSize: '1rem', padding: '12px 16px' },
        head: { fontWeight: 600 },
        sizeSmall: { padding: '10px 12px' },
      },
    },
    MuiToggleButton: { styleOverrides: { root: { textTransform: 'none', fontWeight: 600 } } },
    MuiInputBase: { styleOverrides: { root: { fontSize: '1rem' } } },
    MuiInputLabel: { styleOverrides: { root: { fontSize: '1rem' } } },
    MuiFormHelperText: { styleOverrides: { root: { fontSize: '0.875rem' } } },
    MuiAlert: { styleOverrides: { message: { fontSize: '1rem' } } },
    MuiTooltip: { styleOverrides: { tooltip: { fontSize: '0.875rem' } } },
  },
})
