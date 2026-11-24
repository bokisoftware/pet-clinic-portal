import { createTheme } from '@mui/material/styles';
import { colorVariables, colors, shadows, tint } from './colors';

const LIST_ROOM = 280;

const SNAP_DELAY_MS = 80;

function snapListToWholeOption() {
  const listbox = document.querySelector('.MuiAutocomplete-popper .MuiAutocomplete-listbox');
  if (!(listbox instanceof HTMLElement)) return;
  const options = Array.from(listbox.querySelectorAll<HTMLElement>('[role="option"]'));
  const cut = options.find(
    (option) =>
      option.offsetTop < listbox.scrollTop && option.offsetTop + option.offsetHeight > listbox.scrollTop,
  );
  if (cut) listbox.scrollTop = cut.offsetTop + cut.offsetHeight;
}

function roomForMenu(target: EventTarget | null) {
  if (!(target instanceof Element)) return;
  const field = target.closest('.MuiFormControl-root, .MuiInputBase-root');
  if (!field) return;
  const below = window.innerHeight - field.getBoundingClientRect().bottom;
  if (below < LIST_ROOM) field.scrollIntoView({ block: 'start' });
}

function roomForList(target: EventTarget | null) {
  if (!(target instanceof Element)) return;
  const field = target.closest('.MuiAutocomplete-root');
  if (!field) return;
  const below = window.innerHeight - field.getBoundingClientRect().bottom;
  if (below < LIST_ROOM) field.scrollIntoView({ block: 'start' });
  window.setTimeout(snapListToWholeOption, SNAP_DELAY_MS);
  window.setTimeout(snapListToWholeOption, SNAP_DELAY_MS * 4);
}

export const theme = createTheme({
  cssVariables: { colorSchemeSelector: 'class' },
  palette: {
    primary: {
      main: colors.teal,
      light: colors.tealLight,
      dark: colors.tealDark,
      contrastText: colors.white,
    },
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
      selected: tint(colors.warmInk, 0.07),
      focus: tint(colors.teal, 0.16),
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
      styleOverrides: {
        ':root': colorVariables,
        body: { backgroundColor: 'var(--mui-palette-background-default)' },
      },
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
          backgroundColor: colors.mist,
        },
        grouped: {
          margin: 0,
          border: 0,
          borderRadius: '8px !important',
          padding: '5px 14px',
          whiteSpace: 'nowrap',
          backgroundColor: 'transparent',
          color: 'var(--mui-palette-text-secondary)',
          '&:hover': { backgroundColor: tint(colors.white, 0.55) },
          '&.Mui-selected, &.Mui-selected:hover': {
            backgroundColor: 'var(--mui-palette-background-paper)',
            color: 'var(--mui-palette-text-primary)',
            boxShadow: shadows.segment,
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
          color: colors.white,
          '&.Mui-checked': {
            transform: 'translateX(18px)',
            color: colors.white,
            '& + .MuiSwitch-track': { backgroundColor: 'var(--mui-palette-primary-main)', opacity: 1 },
          },
          '&.Mui-disabled + .MuiSwitch-track': { opacity: 0.45 },
          '&.Mui-focusVisible .MuiSwitch-thumb': { boxShadow: '0 0 0 4px var(--mui-palette-action-focus)' },
        },
        thumb: { width: 20, height: 20, boxShadow: shadows.thumb },
        track: {
          borderRadius: 13,
          opacity: 1,
          backgroundColor: colors.steel,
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
    MuiSelect: {
      defaultProps: {
        onOpen: (event) => roomForMenu(event.target),
        MenuProps: {
          anchorOrigin: { vertical: 'bottom', horizontal: 'left' },
          transformOrigin: { vertical: 'top', horizontal: 'left' },
          slotProps: { paper: { className: 'select-menu-paper' } },
        },
      },
      styleOverrides: { filled: { paddingTop: 23, paddingBottom: 7 } },
    },
    MuiNativeSelect: {
      styleOverrides: { select: { '&:focus': { backgroundColor: 'transparent' } } },
    },
    MuiMenu: {
      styleOverrides: { paper: { borderRadius: 10, boxShadow: shadows.menu } },
    },
    MuiPopover: {
      styleOverrides: { paper: { borderRadius: 10, boxShadow: shadows.menu } },
    },
    MuiAutocomplete: {
      defaultProps: {
        onOpen: (event) => roomForList(event.target),
        slotProps: {
          popper: {
            modifiers: [
              { name: 'offset', options: { offset: [0, 6] } },
              { name: 'preventOverflow', options: { padding: 8 } },
            ],
          },
        },
      },
      styleOverrides: {
        paper: {
          borderRadius: 10,
          border: '1px solid var(--mui-palette-divider)',
          boxShadow: '0 8px 24px rgba(0, 0, 0, 0.12)',
        },
        inputRoot: {
          '&.MuiFilledInput-root': { paddingTop: 16, paddingBottom: 0, paddingLeft: 8 },
          '&.MuiFilledInput-root .MuiAutocomplete-input': { padding: '7px 4px' },
          '& .MuiAutocomplete-endAdornment': { right: 7 },
        },
        listbox: { maxHeight: 'min(40vh, var(--popper-room, 40vh))' },
        option: { fontSize: 14, minHeight: 36 },
      },
    },
    MuiFormControlLabel: {
      styleOverrides: {
        root: { marginLeft: 0, '& > .MuiSwitch-root': { marginLeft: 0 } },
        labelPlacementStart: { marginRight: 0, '& > .MuiSwitch-root': { marginLeft: 8, marginRight: 0 } },
      },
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
        paper: { borderRadius: 14, boxShadow: shadows.dialog },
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
