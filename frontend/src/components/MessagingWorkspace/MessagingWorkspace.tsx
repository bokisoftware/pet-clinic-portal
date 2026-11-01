import './MessagingWorkspace.css'
import type { ReactNode } from 'react'
import Paper from '@mui/material/Paper'
import Stack from '@mui/material/Stack'
import useMediaQuery from '@mui/material/useMediaQuery'
import clsx from 'clsx'
import { EmptyState } from '../EmptyState'

type Props = {
  toolbar?: ReactNode | undefined
  list: ReactNode
  thread: ReactNode | null
}

const PHONE_QUERY = '(max-width: 719px)'

export function MessagingWorkspace({ toolbar, list, thread }: Props) {
  const phone = useMediaQuery(PHONE_QUERY, { noSsr: true })
  if (phone && thread) return <Stack className="messaging-workspace phone">{thread}</Stack>
  return (
    <Stack className={clsx('messaging-workspace', phone && 'phone')}>
      {toolbar && (
        <Stack direction="row" className="toolbar">
          {toolbar}
        </Stack>
      )}
      <Stack direction="row" className="panes">
        <Paper variant="outlined" className="list-pane">
          {list}
        </Paper>
        {!phone && (
          <Stack className="thread-pane">
            {thread ?? (
              <Paper variant="outlined" className="placeholder">
                <EmptyState message="Choose a conversation" testId="no-conversation-selected" />
              </Paper>
            )}
          </Stack>
        )}
      </Stack>
    </Stack>
  )
}
