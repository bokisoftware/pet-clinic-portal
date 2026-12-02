import { useSyncExternalStore } from 'react';
import { useColorScheme } from '@mui/material/styles';
import { currentAccent, subscribeAccent } from '../app/appearance';
import { ACCENTS, colors, darkColors } from '../app/colors';

export type ChartColors = {
  primary: string;
  accent: string;
  muted: string;
  faint: string;
  success: string;
  warning: string;
  error: string;
};

export function useChartColors(): ChartColors {
  const accent = useSyncExternalStore(subscribeAccent, currentAccent, currentAccent);
  const { mode, systemMode } = useColorScheme();
  const dark = (mode === 'system' ? systemMode : mode) === 'dark';
  if (dark)
    return {
      primary: ACCENTS[accent].bright,
      accent: darkColors.apricot,
      muted: darkColors.inkFaint,
      faint: darkColors.steel,
      success: darkColors.green,
      warning: darkColors.amber,
      error: darkColors.red,
    };
  return {
    primary: ACCENTS[accent].main,
    accent: colors.apricot,
    muted: colors.inkFaint,
    faint: colors.steel,
    success: colors.green,
    warning: colors.amber,
    error: colors.red,
  };
}
