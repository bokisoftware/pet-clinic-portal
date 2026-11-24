import useMediaQuery from '@mui/material/useMediaQuery';

export const PHONE_QUERY = '(max-width: 719px), (max-height: 499px) and (max-width: 1099px)';

export function usePhone(): boolean {
  return useMediaQuery(PHONE_QUERY, { noSsr: true });
}
