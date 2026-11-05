import './RecordKindIcon.css';
import Box from '@mui/material/Box';
import clsx from 'clsx';
import type { Props } from './RecordKindIcon.types';
import { ICON } from './RecordKindIcon.constants';

export function RecordKindIcon({ kind, className }: Props) {
  const Icon = ICON[kind];
  const icon = <Icon fontSize="small" />;
  return <Box className={clsx('record-kind-icon', kind, className)}>{icon}</Box>;
}
