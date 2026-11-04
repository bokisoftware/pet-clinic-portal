import './RecordKindIcon.css';
import type { ReactNode } from 'react';
import Box from '@mui/material/Box';
import MonitorWeightIcon from '@mui/icons-material/MonitorWeightOutlined';
import VaccinesIcon from '@mui/icons-material/VaccinesOutlined';
import MedicationIcon from '@mui/icons-material/MedicationOutlined';
import StethoscopeIcon from '@mui/icons-material/MedicalServicesOutlined';
import NoteIcon from '@mui/icons-material/StickyNote2Outlined';
import ScienceIcon from '@mui/icons-material/ScienceOutlined';
import ImagingIcon from '@mui/icons-material/SettingsOverscanOutlined';
import ProcedureIcon from '@mui/icons-material/HealingOutlined';
import AllergyIcon from '@mui/icons-material/WarningAmberOutlined';
import clsx from 'clsx';
import type { RecordKind } from '../../api/generated/portal';

const ICON: Record<RecordKind, ReactNode> = {
  visit: <StethoscopeIcon fontSize="small" />,
  note: <NoteIcon fontSize="small" />,
  vaccination: <VaccinesIcon fontSize="small" />,
  medication: <MedicationIcon fontSize="small" />,
  lab: <ScienceIcon fontSize="small" />,
  imaging: <ImagingIcon fontSize="small" />,
  procedure: <ProcedureIcon fontSize="small" />,
  weight: <MonitorWeightIcon fontSize="small" />,
  allergy: <AllergyIcon fontSize="small" />,
};

type Props = { kind: RecordKind; className?: string | undefined };

export function RecordKindIcon({ kind, className }: Props) {
  return <Box className={clsx('record-kind-icon', kind, className)}>{ICON[kind]}</Box>;
}
