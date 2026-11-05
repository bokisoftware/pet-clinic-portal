import type { SvgIconProps } from '@mui/material/SvgIcon';

export type Props = Omit<SvgIconProps, 'children'> & { species: string };
