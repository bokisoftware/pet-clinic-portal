import useMediaQuery from '@mui/material/useMediaQuery';

export const PHONE_QUERY = '(max-width: 719px)';

export function usePhone(): boolean {
  return useMediaQuery(PHONE_QUERY, { noSsr: true });
}
