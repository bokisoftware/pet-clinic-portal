import { createTheme } from '@mui/material/styles';

export const theme = createTheme({
  cssVariables: { colorSchemeSelector: 'class' },
  palette: {
    primary: { main: '#1f6b62', light: '#4e9a90', dark: '#154f49', contrastText: '#ffffff' },
    secondary: { main: '#c7742a', light: '#e3a46a', dark: '#9a5617', contrastText: '#ffffff' },
    success: { main: '#2f8f5b' },
    warning: { main: '#c98a1a' },
    error: { main: '#c0392b' },
    info: { main: '#2f6fb0' },
    background: { default: '#f4f5f7', paper: '#ffffff' },
    text: { primary: '#17171a', secondary: '#55534e', disabled: '#a8a49c' },
    divider: '#e1e2e6',
    action: {
      hover: 'rgba(28, 27, 25, 0.04)',
      selected: 'rgba(28, 27, 25, 0.07)',
      focus: 'rgba(31, 107, 98, 0.16)',
    },
  },
  shape: { borderRadius: 8 },
  typography: {
    fontFamily: "'Figtree Variable', 'Figtree', system-ui, -apple-system, 'Segoe UI', sans-serif",
    fontSize: 15,
    h1: { fontSize: 26, fontWeight: 600, lineHeight: 1.25, letterSpacing: '-0.01em' },
    h2: { fontSize: 24, fontWeight: 600, lineHeight: 1.25, letterSpacing: '-0.01em' },
    h3: { fontSize: 22, fontWeight: 600, lineHeight: 1.3, letterSpacing: '-0.01em' },
    h4: { fontSize: 22, fontWeight: 600, lineHeight: 1.3, letterSpacing: '-0.01em' },
    h5: { fontSize: 18, fontWeight: 600, lineHeight: 1.35 },
    h6: { fontSize: 16, fontWeight: 600, lineHeight: 1.4 },
    subtitle1: { fontSize: 15, fontWeight: 600, lineHeight: 1.45 },
    subtitle2: { fontSize: 14, fontWeight: 600, lineHeight: 1.45 },
    body1: { fontSize: 15, lineHeight: 1.55 },
    body2: { fontSize: 14, lineHeight: 1.5 },
    caption: { fontSize: 13, lineHeight: 1.4 },
    overline: { fontSize: 13, fontWeight: 500, lineHeight: 1.4, letterSpacing: 0, textTransform: 'none' },
    button: { fontSize: 14, fontWeight: 500, textTransform: 'none', letterSpacing: 0 },
  },
  components: {
    MuiCssBaseline: {
      styleOverrides: { body: { backgroundColor: '#f4f5f7' } },
    },
    MuiAppBar: { defaultProps: { elevation: 0, color: 'inherit' } },
    MuiButton: {
      defaultProps: { disableElevation: true },
      styleOverrides: {
        root: { minHeight: 36, padding: '6px 14px', borderRadius: 8, fontWeight: 500, lineHeight: 1.4 },
        sizeSmall: { minHeight: 30, padding: '3px 10px', fontSize: 13 },
        outlined: {
          borderColor: 'var(--mui-palette-divider)',
          color: 'var(--mui-palette-text-primary)',
          backgroundColor: 'var(--mui-palette-background-paper)',
          '&:hover': {
            borderColor: 'var(--mui-palette-text-secondary)',
            backgroundColor: 'var(--mui-palette-background-paper)',
          },
        },
        outlinedError: {
          color: 'var(--mui-palette-error-main)',
          '&:hover': { borderColor: 'var(--mui-palette-error-main)' },
        },
        text: { padding: '6px 10px' },
      },
    },
    MuiIconButton: { styleOverrides: { root: { borderRadius: 8 } } },
    MuiToggleButtonGroup: {
      styleOverrides: {
        root: {
          display: 'inline-flex',
          gap: 2,
          maxWidth: '100%',
          padding: 3,
          overflowX: 'auto',
          scrollbarWidth: 'none',
          borderRadius: 11,
          backgroundColor: '#e9ebee',
        },
        grouped: {
          margin: 0,
          border: 0,
          borderRadius: '8px !important',
          padding: '5px 14px',
          whiteSpace: 'nowrap',
          backgroundColor: 'transparent',
          color: 'var(--mui-palette-text-secondary)',
          '&:hover': { backgroundColor: 'rgba(255, 255, 255, 0.55)' },
          '&.Mui-selected, &.Mui-selected:hover': {
            backgroundColor: '#ffffff',
            color: 'var(--mui-palette-text-primary)',
            fontWeight: 600,
            boxShadow: '0 1px 2px rgba(16, 24, 40, 0.12), 0 0 0 1px rgba(16, 24, 40, 0.04)',
          },
        },
      },
    },
    MuiToggleButton: {
      defaultProps: { disableRipple: true },
      styleOverrides: {
        root: {
          gap: 6,
          border: '1px solid var(--mui-palette-divider)',
          borderRadius: 999,
          textTransform: 'none',
          fontSize: 13.5,
          fontWeight: 500,
          lineHeight: 1.4,
          padding: '4px 12px',
          color: 'var(--mui-palette-text-secondary)',
          backgroundColor: 'var(--mui-palette-background-paper)',
          transition: 'background-color 120ms, color 120ms, box-shadow 120ms, border-color 120ms',
          '&:hover': { backgroundColor: 'var(--mui-palette-action-hover)' },
          '&.Mui-selected, &.Mui-selected:hover': {
            color: 'var(--mui-palette-primary-dark)',
            borderColor: 'rgba(var(--mui-palette-primary-mainChannel) / 0.45)',
            backgroundColor: 'rgba(var(--mui-palette-primary-mainChannel) / 0.1)',
          },
          '&.Mui-focusVisible': { boxShadow: '0 0 0 3px var(--mui-palette-action-focus)' },
        },
      },
    },
    MuiSwitch: {
      defaultProps: { disableRipple: true },
      styleOverrides: {
        root: { width: 44, height: 26, padding: 0, margin: 8, overflow: 'visible' },
        sizeSmall: {
          width: 36,
          height: 22,
          '& .MuiSwitch-thumb': { width: 16, height: 16 },
          '& .MuiSwitch-switchBase.Mui-checked': { transform: 'translateX(14px)' },
        },
        switchBase: {
          padding: 3,
          color: '#ffffff',
          '&.Mui-checked': {
            transform: 'translateX(18px)',
            color: '#ffffff',
            '& + .MuiSwitch-track': { backgroundColor: 'var(--mui-palette-primary-main)', opacity: 1 },
          },
          '&.Mui-disabled + .MuiSwitch-track': { opacity: 0.45 },
          '&.Mui-focusVisible .MuiSwitch-thumb': { boxShadow: '0 0 0 4px var(--mui-palette-action-focus)' },
        },
        thumb: { width: 20, height: 20, boxShadow: '0 1px 3px rgba(16, 24, 40, 0.3)' },
        track: {
          borderRadius: 13,
          opacity: 1,
          backgroundColor: '#c9cdd3',
          transition: 'background-color 150ms',
        },
      },
    },
    MuiTextField: { defaultProps: { variant: 'filled' } },
    MuiFilledInput: {
      defaultProps: { disableUnderline: true },
      styleOverrides: {
        root: {
          borderRadius: 8,
          fontSize: 15,
          backgroundColor: 'var(--mui-palette-action-hover)',
          '&:hover': { backgroundColor: 'var(--mui-palette-action-selected)' },
          '&.Mui-focused': {
            backgroundColor: 'var(--mui-palette-action-hover)',
            boxShadow: '0 0 0 2px var(--mui-palette-action-focus)',
          },
          '&.Mui-error': { boxShadow: '0 0 0 1px var(--mui-palette-error-main)' },
          '&::before, &::after': { display: 'none' },
        },
        input: {
          padding: '23px 12px 7px',
          '&:-webkit-autofill': { borderRadius: 'inherit' },
          '&.MuiInputBase-inputMultiline': { padding: 0 },
        },
        multiline: { padding: '23px 12px 7px' },
        hiddenLabel: {
          '&:not(.MuiInputBase-multiline) .MuiInputBase-input': { padding: '9px 12px' },
          '&.MuiInputBase-multiline': { padding: '9px 12px' },
        },
      },
    },
    MuiOutlinedInput: {
      styleOverrides: {
        root: { borderRadius: 8, fontSize: 15, backgroundColor: 'var(--mui-palette-background-paper)' },
        notchedOutline: { borderColor: 'var(--mui-palette-divider)' },
      },
    },
    MuiInputLabel: {
      styleOverrides: {
        root: { fontSize: 15 },
        filled: {
          transform: 'translate(12px, 15px) scale(1)',
          '&.MuiInputLabel-shrink': { transform: 'translate(12px, 6px) scale(0.8)' },
        },
      },
    },
    MuiFormHelperText: { styleOverrides: { root: { fontSize: 13, marginLeft: 2 } } },
    MuiSelect: { styleOverrides: { filled: { paddingTop: 23, paddingBottom: 7 } } },
    MuiNativeSelect: {
      styleOverrides: { select: { '&:focus': { backgroundColor: 'transparent' } } },
    },
    MuiMenu: {
      styleOverrides: { paper: { borderRadius: 10, boxShadow: '0 8px 24px rgba(0, 0, 0, 0.12)' } },
    },
    MuiPopover: {
      styleOverrides: { paper: { borderRadius: 10, boxShadow: '0 8px 24px rgba(0, 0, 0, 0.12)' } },
    },
    MuiMenuItem: {
      styleOverrides: { root: { fontSize: 14, minHeight: 36, borderRadius: 6, margin: '0 6px' } },
    },
    MuiChip: {
      styleOverrides: {
        root: { height: 26, fontSize: 13, fontWeight: 500, borderRadius: 7 },
        outlined: { borderColor: 'var(--mui-palette-divider)' },
        label: { paddingLeft: 9, paddingRight: 9 },
        filled: { '&.MuiChip-colorDefault': { backgroundColor: 'var(--mui-palette-action-selected)' } },
      },
    },
    MuiPaper: {
      defaultProps: { elevation: 0 },
      styleOverrides: {
        root: { backgroundImage: 'none' },
        rounded: { borderRadius: 12 },
        outlined: { borderColor: 'var(--mui-palette-divider)' },
      },
    },
    MuiCard: {
      defaultProps: { elevation: 0 },
      styleOverrides: { root: { border: '1px solid var(--mui-palette-divider)', borderRadius: 12 } },
    },
    MuiTableCell: {
      styleOverrides: {
        root: { fontSize: 14, padding: '11px 14px', borderBottomColor: 'var(--mui-palette-divider)' },
        head: {
          fontSize: 13,
          fontWeight: 500,
          color: 'var(--mui-palette-text-secondary)',
          backgroundColor: 'transparent',
          whiteSpace: 'nowrap',
        },
        sizeSmall: { padding: '9px 12px' },
      },
    },
    MuiTableRow: { styleOverrides: { root: { '&:last-child td': { borderBottom: 0 } } } },
    MuiTooltip: { styleOverrides: { tooltip: { fontSize: 12.5, borderRadius: 6 } } },
    MuiAlert: {
      styleOverrides: {
        root: { fontSize: 14, borderRadius: 10, padding: '4px 14px' },
        message: { fontSize: 14 },
      },
    },
    MuiDialog: {
      styleOverrides: {
        paper: { borderRadius: 14, boxShadow: '0 16px 48px rgba(0, 0, 0, 0.18)' },
        paperFullScreen: { borderRadius: 0, boxShadow: 'none' },
      },
    },
    MuiDialogTitle: { styleOverrides: { root: { fontSize: 18, fontWeight: 600 } } },
    MuiTab: {
      styleOverrides: { root: { textTransform: 'none', fontSize: 14, fontWeight: 500, minHeight: 40 } },
    },
    MuiTabs: { styleOverrides: { root: { minHeight: 40 } } },
    MuiSkeleton: { styleOverrides: { root: { borderRadius: 6 } } },
    MuiLink: { defaultProps: { underline: 'hover' } },
    MuiListItemButton: { styleOverrides: { root: { borderRadius: 8 } } },
  },
});
