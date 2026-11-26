import './RecordKindIcon.css';
import Box from '@mui/material/Box';
import Tooltip from '@mui/material/Tooltip';
import { RECORD_KIND_LABEL } from '../../../lib/records';
import clsx from 'clsx';
import type { Props } from './RecordKindIcon.types';
import { ICON } from './RecordKindIcon.constants';

export function RecordKindIcon({ kind, className }: Props) {
  const Icon = ICON[kind];
  const icon = <Icon fontSize="small" />;
  return (
    <Tooltip title={RECORD_KIND_LABEL[kind]}>
      <Box
        className={clsx('record-kind-icon', kind, className)}
        role="img"
        aria-label={RECORD_KIND_LABEL[kind]}
      >
        {icon}
      </Box>
    </Tooltip>
  );
}
