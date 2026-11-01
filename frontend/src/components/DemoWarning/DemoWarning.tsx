import './DemoWarning.css'
import Alert from '@mui/material/Alert'
import { useAuth } from '../../auth/useAuth'

type Props = { what: string }

export function DemoWarning({ what }: Props) {
  const { user } = useAuth()
  if (!user?.demo) return null
  return (
    <Alert severity="warning" className="demo-warning" data-testid="demo-warning">
      Demo only: {what}. Don't enter real personal or medical information.
    </Alert>
  )
}
