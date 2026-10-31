import './SettingsSection.css'
import type { ReactNode } from 'react'
import Paper from '@mui/material/Paper'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'

type Props = { id: string; title: string; actions?: ReactNode; children: ReactNode }

export function SettingsSection({ id, title, actions, children }: Props) {
  return (
    <Paper
      variant="outlined"
      component="section"
      className="settings-section"
      id={id}
      data-testid={`section-${id}`}
    >
      <Stack direction="row" className="head">
        <Typography variant="h6" component="h2">
          {title}
        </Typography>
        {actions}
      </Stack>
      <Stack className="body">{children}</Stack>
    </Paper>
  )
}
