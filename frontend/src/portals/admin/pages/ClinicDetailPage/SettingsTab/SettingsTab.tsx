import './SettingsTab.css'
import Stack from '@mui/material/Stack'
import clsx from 'clsx'
import type { Clinic } from '../../../../../api/types'
import { GeneralSection } from './GeneralSection'
import { HoursSection } from './HoursSection'

type Props = { clinic: Clinic; hidden: boolean }

export function SettingsTab({ clinic, hidden }: Props) {
  return (
    <Stack
      className={clsx('settings-tab', hidden && 'hidden')}
      data-testid="settings-tab"
      aria-hidden={hidden}
    >
      <GeneralSection clinic={clinic} />
      <HoursSection clinic={clinic} />
    </Stack>
  )
}
