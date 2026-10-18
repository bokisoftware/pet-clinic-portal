import { createTheme } from '@mui/material/styles'

// The only place theme values live (section 18.2). CSS variables let component CSS files use
// var(--mui-palette-*) and var(--mui-shape-borderRadius) without importing the theme.
//
// Colour: a deep-sea teal primary with its complement, a warm apricot, as the accent; warm
// off-white canvas, white surfaces, hairline borders instead of shadows (ADR 0011).
// Type: 16px base, body line-height 1.5, headings 1.2, a ~1.25 step scale, no uppercase buttons,
// and secondary text dark enough for 7:1 contrast on white (ADR 0010).
export const theme = createTheme({
  cssVariables: true,
  palette: {
    primary: { main: '#236b63', light: '#4e9a90', dark: '#154f49', contrastText: '#ffffff' },
    secondary: { main: '#e08a3c', light: '#f0b27a', dark: '#b86a1f', contrastText: '#1f2a28' },
    success: { main: '#2f8f5b' },
    warning: { main: '#d98f0b' },
    error: { main: '#c9453f' },
    info: { main: '#2f6fb0' },
    background: { default: '#f6f4ef', paper: '#ffffff' },
    text: { primary: '#1f2a28', secondary: '#55625f' },
    divider: 'rgba(31, 42, 40, 0.12)',
    action: { hover: 'rgba(35, 107, 99, 0.06)', selected: 'rgba(35, 107, 99, 0.12)' },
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
  shape: { borderRadius: 10 },
  components: {
    MuiCssBaseline: {
      styleOverrides: { body: { backgroundColor: '#f6f4ef' } },
    },
    MuiAppBar: {
      defaultProps: { elevation: 0 },
      styleOverrides: { colorPrimary: { backgroundColor: '#154f49' } },
    },
    MuiPaper: {
      defaultProps: { elevation: 0 },
      styleOverrides: {
        root: { backgroundImage: 'none' },
        outlined: { borderColor: 'rgba(31, 42, 40, 0.12)' },
      },
    },
    MuiCard: {
      defaultProps: { elevation: 0 },
      styleOverrides: { root: { border: '1px solid rgba(31, 42, 40, 0.12)', borderRadius: 12 } },
    },
    MuiDialog: {
      styleOverrides: { paper: { borderRadius: 14, boxShadow: '0 24px 64px rgba(21, 79, 73, 0.22)' } },
    },
    MuiMenu: {
      styleOverrides: {
        paper: {
          border: '1px solid rgba(31, 42, 40, 0.12)',
          boxShadow: '0 12px 32px rgba(21, 79, 73, 0.16)',
        },
      },
    },
    MuiButton: {
      defaultProps: { disableElevation: true },
      styleOverrides: {
        root: { borderRadius: 8, paddingInline: 16, minHeight: 40 },
        sizeSmall: { minHeight: 34, paddingInline: 12 },
        outlined: { borderWidth: 1.5, '&:hover': { borderWidth: 1.5 } },
      },
    },
    MuiIconButton: { styleOverrides: { root: { borderRadius: 8 } } },
    MuiToggleButtonGroup: {
      styleOverrides: { root: { backgroundColor: '#ffffff' } },
    },
    MuiToggleButton: {
      styleOverrides: {
        root: {
          textTransform: 'none',
          fontWeight: 600,
          paddingInline: 14,
          color: '#55625f',
          '&.Mui-selected': {
            color: '#154f49',
            backgroundColor: 'rgba(35, 107, 99, 0.12)',
            '&:hover': { backgroundColor: 'rgba(35, 107, 99, 0.18)' },
          },
        },
      },
    },
    MuiChip: {
      styleOverrides: {
        root: {
          fontWeight: 500,
          '&.MuiChip-filled.MuiChip-colorDefault': { backgroundColor: 'rgba(31, 42, 40, 0.08)' },
        },
        label: { fontSize: '0.875rem' },
      },
    },
    MuiTableCell: {
      styleOverrides: {
        root: { fontSize: '1rem', padding: '12px 16px', borderBottomColor: 'rgba(31, 42, 40, 0.1)' },
        head: { fontWeight: 600, color: '#55625f', backgroundColor: 'rgba(31, 42, 40, 0.03)' },
        sizeSmall: { padding: '10px 12px' },
      },
    },
    MuiTableRow: {
      styleOverrides: { root: { '&:last-child td': { borderBottom: 0 } } },
    },
    MuiOutlinedInput: {
      styleOverrides: {
        root: { backgroundColor: '#ffffff', borderRadius: 8 },
        notchedOutline: { borderColor: 'rgba(31, 42, 40, 0.24)' },
      },
    },
    MuiInputBase: { styleOverrides: { root: { fontSize: '1rem' } } },
    MuiInputLabel: { styleOverrides: { root: { fontSize: '1rem' } } },
    MuiFormHelperText: { styleOverrides: { root: { fontSize: '0.875rem' } } },
    MuiAlert: {
      styleOverrides: { root: { borderRadius: 10 }, message: { fontSize: '1rem' } },
    },
    MuiTooltip: { styleOverrides: { tooltip: { fontSize: '0.875rem' } } },
    MuiLink: { defaultProps: { underline: 'hover' } },
  },
})
