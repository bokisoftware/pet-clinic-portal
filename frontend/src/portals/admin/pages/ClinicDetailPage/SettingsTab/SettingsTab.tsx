import './SettingsTab.css';
import Stack from '@mui/material/Stack';
import clsx from 'clsx';
import type { Clinic } from '../../../../../api/generated/portal';
import { AdminGeneralSection } from './AdminGeneralSection';
import { AdminHoursSection } from './AdminHoursSection';

type Props = { clinic: Clinic; hidden: boolean };

export function SettingsTab({ clinic, hidden }: Props) {
  return (
    <Stack
      className={clsx('settings-tab', hidden && 'hidden')}
      data-testid="settings-tab"
      aria-hidden={hidden}
    >
      <AdminGeneralSection clinic={clinic} />
      <AdminHoursSection clinic={clinic} />
    </Stack>
  );
}
