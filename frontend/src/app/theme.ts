import { createTheme, type ThemeOptions } from '@mui/material/styles';
import {
  ACCENTS,
  DEFAULT_ACCENT,
  colorVariables,
  colors,
  darkColors,
  darkColorVariables,
  shadows,
  tint,
} from './colors';
import type { AccentId } from './colors.types';

const FONT = "'IBM Plex Sans', system-ui, -apple-system, 'Segoe UI', sans-serif";
const OVERLAY = {
  backgroundColor: 'var(--color-overlay)',
  border: '1px solid var(--color-overlay-border)',
};
const FOCUS_RING = '0 0 0 2px var(--mui-palette-background-paper), 0 0 0 4px var(--mui-palette-primary-main)';

const typography: ThemeOptions['typography'] = {
  fontFamily: FONT,
  fontSize: 14,
  h1: { fontSize: 24, fontWeight: 600, lineHeight: 1.25, letterSpacing: '-0.01em' },
  h2: { fontSize: 20, fontWeight: 600, lineHeight: 1.3, letterSpacing: '-0.005em' },
  h3: { fontSize: 20, fontWeight: 600, lineHeight: 1.3, letterSpacing: '-0.005em' },
  h4: { fontSize: 20, fontWeight: 600, lineHeight: 1.3, letterSpacing: '-0.005em' },
  h5: { fontSize: 16, fontWeight: 600, lineHeight: 1.4 },
  h6: { fontSize: 14, fontWeight: 600, lineHeight: 1.45 },
  subtitle1: { fontSize: 14, fontWeight: 600, lineHeight: 1.45 },
  subtitle2: { fontSize: 13, fontWeight: 600, lineHeight: 1.4 },
  body1: { fontSize: 14, lineHeight: 1.45 },
  body2: { fontSize: 13, lineHeight: 1.4 },
  caption: { fontSize: 12, lineHeight: 1.35 },
  overline: { fontSize: 12, fontWeight: 600, lineHeight: 1.35, letterSpacing: 0, textTransform: 'none' },
  button: { fontSize: 14, fontWeight: 500, textTransform: 'none', letterSpacing: 0 },
};

const components: ThemeOptions['components'] = {
  MuiCssBaseline: {
    styleOverrides: {
      ':root': colorVariables,
      '.dark': darkColorVariables,
      body: { backgroundColor: 'var(--mui-palette-background-default)' },
    },
  },
  MuiAppBar: { defaultProps: { elevation: 0, color: 'inherit' } },
  MuiButtonBase: { defaultProps: { disableRipple: true } },
  MuiButton: {
    defaultProps: { disableElevation: true },
    styleOverrides: {
      root: {
        minHeight: 32,
        padding: '4px 12px',
        borderRadius: 4,
        fontWeight: 500,
        lineHeight: 1.4,
        '&.Mui-focusVisible': { boxShadow: FOCUS_RING },
      },
      sizeSmall: { minHeight: 28, padding: '2px 8px', fontSize: 13 },
      sizeLarge: { minHeight: 40, padding: '8px 16px', fontSize: 14 },
      outlined: {
        borderColor: 'var(--color-steel)',
        color: 'var(--mui-palette-text-primary)',
        backgroundColor: 'var(--mui-palette-background-paper)',
        '&:hover': {
          borderColor: 'var(--color-outline)',
          backgroundColor: 'var(--color-sunken)',
        },
      },
      outlinedError: {
        color: 'var(--mui-palette-error-main)',
        '&:hover': { borderColor: 'var(--mui-palette-error-main)' },
      },
      text: { padding: '4px 8px' },
    },
  },
  MuiIconButton: {
    styleOverrides: { root: { borderRadius: 4, '&.Mui-focusVisible': { boxShadow: FOCUS_RING } } },
  },
  MuiToggleButtonGroup: {
    styleOverrides: {
      root: {
        display: 'inline-flex',
        maxWidth: '100%',
        overflowX: 'auto',
        scrollbarWidth: 'none',
        borderRadius: 4,
        border: '1px solid var(--color-steel)',
        backgroundColor: 'var(--mui-palette-background-paper)',
      },
      grouped: {
        margin: 0,
        border: 0,
        borderRadius: '0 !important',
        padding: '4px 12px',
        whiteSpace: 'nowrap',
        backgroundColor: 'transparent',
        color: 'var(--mui-palette-text-secondary)',
        '&:not(:first-of-type)': { borderLeft: '1px solid var(--color-steel)' },
        '&:hover': { backgroundColor: 'var(--color-sunken)' },
        '&.Mui-selected, &.Mui-selected:hover': {
          backgroundColor: 'var(--color-mist)',
          color: 'var(--mui-palette-text-primary)',
          fontWeight: 600,
        },
      },
    },
  },
  MuiToggleButton: {
    styleOverrides: {
      root: {
        gap: 6,
        border: '1px solid var(--color-steel)',
        borderRadius: 4,
        textTransform: 'none',
        fontSize: 13,
        fontWeight: 500,
        lineHeight: 1.4,
        padding: '4px 10px',
        color: 'var(--mui-palette-text-secondary)',
        backgroundColor: 'var(--mui-palette-background-paper)',
        '&:hover': { backgroundColor: 'var(--color-sunken)' },
        '&.Mui-selected, &.Mui-selected:hover': {
          color: 'var(--mui-palette-primary-main)',
          borderColor: 'var(--mui-palette-primary-main)',
          backgroundColor: 'rgba(var(--mui-palette-primary-mainChannel) / 0.08)',
        },
        '&.Mui-focusVisible': { boxShadow: FOCUS_RING },
      },
    },
  },
  MuiFormControlLabel: { styleOverrides: { root: { marginLeft: 0, marginRight: 16, gap: 4 } } },
  MuiRadio: { styleOverrides: { root: { padding: 4 } } },
  MuiCheckbox: { styleOverrides: { root: { padding: 4 } } },
  MuiSwitch: {
    styleOverrides: {
      root: { width: 36, height: 20, padding: 0, margin: '8px 8px 8px 2px', overflow: 'visible' },
      sizeSmall: {
        width: 30,
        height: 16,
        '& .MuiSwitch-thumb': { width: 12, height: 12 },
        '& .MuiSwitch-switchBase.Mui-checked': { transform: 'translateX(14px)' },
      },
      switchBase: {
        padding: 2,
        color: colors.white,
        '&.Mui-checked': {
          transform: 'translateX(16px)',
          color: colors.white,
          '& + .MuiSwitch-track': { backgroundColor: 'var(--mui-palette-primary-main)', opacity: 1 },
        },
        '&.Mui-disabled + .MuiSwitch-track': { opacity: 0.45 },
        '&.Mui-focusVisible .MuiSwitch-thumb': { boxShadow: FOCUS_RING },
      },
      thumb: { width: 16, height: 16, boxShadow: shadows.thumb },
      track: {
        borderRadius: 10,
        opacity: 1,
        backgroundColor: 'var(--color-outline)',
        transition: 'background-color 120ms',
      },
    },
  },
  MuiTextField: { defaultProps: { variant: 'outlined', size: 'small' } },
  MuiFormControl: { defaultProps: { size: 'small' } },
  MuiOutlinedInput: {
    defaultProps: { notched: false },
    styleOverrides: {
      root: {
        borderRadius: 4,
        fontSize: 14,
        backgroundColor: 'var(--mui-palette-background-paper)',
        '&:hover .MuiOutlinedInput-notchedOutline': { borderColor: 'var(--mui-palette-text-secondary)' },
        '&.Mui-focused .MuiOutlinedInput-notchedOutline': { borderWidth: 2 },
        '&.Mui-disabled': { backgroundColor: 'var(--color-sunken)' },
      },
      notchedOutline: { top: 0, borderColor: 'var(--color-outline)', '& legend': { display: 'none' } },
      input: { padding: '8px 10px', height: 20, '&:-webkit-autofill': { borderRadius: 'inherit' } },
      inputSizeSmall: { padding: '6px 10px', height: 20 },
      multiline: { padding: 0, '& textarea': { padding: '8px 10px' } },
    },
  },
  MuiFilledInput: {
    defaultProps: { disableUnderline: true },
    styleOverrides: {
      root: {
        borderRadius: 4,
        fontSize: 14,
        backgroundColor: 'var(--color-mist)',
        '&:hover': { backgroundColor: 'var(--color-mist)' },
        '&.Mui-focused': { backgroundColor: 'var(--color-mist)', boxShadow: FOCUS_RING },
        '&::before, &::after': { display: 'none' },
      },
      input: { padding: '8px 10px' },
      multiline: { padding: '8px 10px' },
    },
  },
  MuiInputLabel: {
    defaultProps: { shrink: true },
    styleOverrides: {
      root: {
        position: 'static',
        transform: 'none',
        marginBottom: 4,
        fontSize: 13,
        fontWeight: 500,
        lineHeight: 1.4,
        color: 'var(--mui-palette-text-primary)',
        whiteSpace: 'normal',
        '&.Mui-focused': { color: 'var(--mui-palette-text-primary)' },
        '&.Mui-error': { color: 'var(--mui-palette-text-primary)' },
      },
    },
  },
  MuiFormHelperText: { styleOverrides: { root: { fontSize: 12, margin: '4px 0 0' } } },
  MuiSelect: { styleOverrides: { select: { minHeight: 20 } } },
  MuiNativeSelect: {
    styleOverrides: { select: { '&:focus': { backgroundColor: 'transparent' } } },
  },
  MuiMenu: {
    styleOverrides: { paper: { borderRadius: 6, boxShadow: 'var(--shadow-menu)', ...OVERLAY } },
  },
  MuiPopover: {
    styleOverrides: { paper: { borderRadius: 6, boxShadow: 'var(--shadow-menu)', ...OVERLAY } },
  },
  MuiDrawer: { styleOverrides: { paper: { ...OVERLAY, boxShadow: 'var(--shadow-dialog)' } } },
  MuiBackdrop: {
    styleOverrides: { root: { '&:not(.MuiBackdrop-invisible)': { backgroundColor: 'var(--scrim)' } } },
  },
  MuiMenuItem: {
    styleOverrides: { root: { fontSize: 14, minHeight: 32, borderRadius: 3, margin: '0 4px' } },
  },
  MuiChip: {
    styleOverrides: {
      root: { height: 22, fontSize: 12, fontWeight: 500, borderRadius: 3 },
      outlined: { borderColor: 'var(--color-steel)' },
      label: { paddingLeft: 7, paddingRight: 7 },
      filled: { '&.MuiChip-colorDefault': { backgroundColor: 'var(--color-mist)' } },
    },
  },
  MuiPaper: {
    defaultProps: { elevation: 0 },
    styleOverrides: {
      root: { backgroundImage: 'none' },
      rounded: { borderRadius: 6 },
      outlined: { borderColor: 'var(--mui-palette-divider)' },
    },
  },
  MuiCard: {
    defaultProps: { elevation: 0 },
    styleOverrides: { root: { border: '1px solid var(--mui-palette-divider)', borderRadius: 6 } },
  },
  MuiTableCell: {
    styleOverrides: {
      root: { fontSize: 14, padding: '9px 12px', borderBottomColor: 'var(--mui-palette-divider)' },
      head: {
        fontSize: 12,
        fontWeight: 600,
        color: 'var(--mui-palette-text-secondary)',
        backgroundColor: 'var(--color-sunken)',
        whiteSpace: 'nowrap',
        padding: '7px 12px',
      },
      sizeSmall: { padding: '6px 10px' },
    },
  },
  MuiTableRow: { styleOverrides: { root: { '&:last-child td': { borderBottom: 0 } } } },
  MuiTooltip: {
    styleOverrides: {
      tooltip: { fontSize: 12, borderRadius: 3, border: '1px solid var(--color-overlay-border)' },
    },
  },
  MuiAlert: {
    styleOverrides: {
      root: { fontSize: 13, borderRadius: 4, padding: '2px 12px' },
      message: { fontSize: 13 },
    },
  },
  MuiDialog: {
    styleOverrides: {
      paper: { borderRadius: 8, boxShadow: 'var(--shadow-dialog)', ...OVERLAY },
      paperFullScreen: { borderRadius: 0, boxShadow: 'none' },
    },
  },
  MuiDialogTitle: { styleOverrides: { root: { fontSize: 16, fontWeight: 600, padding: '16px 20px 8px' } } },
  MuiDialogContent: { styleOverrides: { root: { padding: '8px 20px 16px' } } },
  MuiDialogActions: { styleOverrides: { root: { padding: '8px 20px 16px' } } },
  MuiTab: {
    styleOverrides: {
      root: {
        textTransform: 'none',
        fontSize: 14,
        fontWeight: 500,
        minHeight: 36,
        minWidth: 0,
        padding: '6px 12px',
      },
    },
  },
  MuiTabs: {
    styleOverrides: { root: { minHeight: 36, borderBottom: '1px solid var(--mui-palette-divider)' } },
  },
  MuiSkeleton: { styleOverrides: { root: { borderRadius: 3 } } },
  MuiLink: { defaultProps: { underline: 'hover' } },
  MuiListItemButton: { styleOverrides: { root: { borderRadius: 4 } } },
  MuiLinearProgress: { styleOverrides: { root: { borderRadius: 0, height: 3 } } },
};

function lightPalette(accent: AccentId) {
  const tone = ACCENTS[accent];
  return {
    primary: { main: tone.main, light: tone.light, dark: tone.dark, contrastText: colors.white },
    secondary: {
      main: colors.apricot,
      light: colors.apricotLight,
      dark: colors.apricotDark,
      contrastText: colors.white,
    },
    success: { main: colors.green },
    warning: { main: colors.amber },
    error: { main: colors.red },
    info: { main: colors.blue },
    background: { default: colors.canvas, paper: colors.white },
    text: { primary: colors.ink, secondary: colors.inkMuted, disabled: colors.inkFaint },
    divider: colors.hairline,
    action: {
      hover: tint(colors.warmInk, 0.04),
      selected: tint(colors.warmInk, 0.08),
      focus: tint(tone.main, 0.16),
    },
  };
}

function darkPalette(accent: AccentId) {
  const tone = ACCENTS[accent];
  return {
    primary: { main: tone.bright, light: tone.bright, dark: tone.bright, contrastText: darkColors.onAccent },
    secondary: {
      main: darkColors.apricot,
      light: darkColors.apricot,
      dark: darkColors.apricot,
      contrastText: darkColors.onAccent,
    },
    success: { main: darkColors.green },
    warning: { main: darkColors.amber },
    error: { main: darkColors.red },
    info: { main: darkColors.blue },
    background: { default: darkColors.canvas, paper: darkColors.paper },
    text: { primary: darkColors.ink, secondary: darkColors.inkMuted, disabled: darkColors.inkFaint },
    divider: darkColors.hairline,
    action: {
      hover: tint(colors.white, 0.06),
      selected: tint(colors.white, 0.1),
      focus: tint(tone.bright, 0.28),
    },
  };
}

export function createAppTheme(accent: AccentId = DEFAULT_ACCENT) {
  return createTheme({
    cssVariables: { colorSchemeSelector: 'class' },
    colorSchemes: { light: { palette: lightPalette(accent) }, dark: { palette: darkPalette(accent) } },
    shape: { borderRadius: 4 },
    typography,
    components,
  });
}

export const theme = createAppTheme();
