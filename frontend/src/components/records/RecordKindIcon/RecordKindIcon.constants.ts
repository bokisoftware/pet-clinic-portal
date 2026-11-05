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
import type { RecordKind } from '../../../api/generated';

export const ICON: Record<RecordKind, SvgIconComponent> = {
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
