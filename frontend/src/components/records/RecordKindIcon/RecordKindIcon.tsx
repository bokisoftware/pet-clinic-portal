import './RecordKindIcon.css';
import Box from '@mui/material/Box';
import Tooltip from '@mui/material/Tooltip';
import { RECORD_KIND_LABEL } from '../../../utils/records';
import clsx from 'clsx';
import type { RecordKind } from '../../../api/generated';
import MonitorWeightIcon from '@mui/icons-material/MonitorWeightOutlined';
import VaccinesIcon from '@mui/icons-material/VaccinesOutlined';
import MedicationIcon from '@mui/icons-material/MedicationOutlined';
import StethoscopeIcon from '@mui/icons-material/MedicalServicesOutlined';
import NoteIcon from '@mui/icons-material/StickyNote2Outlined';
import ScienceIcon from '@mui/icons-material/ScienceOutlined';
import ImagingIcon from '@mui/icons-material/SettingsOverscanOutlined';
import ProcedureIcon from '@mui/icons-material/HealingOutlined';
import AllergyIcon from '@mui/icons-material/WarningAmberOutlined';
import type { SvgIconComponent } from '@mui/icons-material';

const ICON: Record<RecordKind, SvgIconComponent> = {
  visit: StethoscopeIcon,
  note: NoteIcon,
  vaccination: VaccinesIcon,
  medication: MedicationIcon,
  lab: ScienceIcon,
  imaging: ImagingIcon,
  procedure: ProcedureIcon,
  weight: MonitorWeightIcon,
  allergy: AllergyIcon,
};

export type Props = { kind: RecordKind; className?: string | undefined };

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
