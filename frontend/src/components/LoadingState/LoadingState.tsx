import './LoadingState.css'
import CircularProgress from '@mui/material/CircularProgress'
import Typography from '@mui/material/Typography'

type Props = { label?: string }

export function LoadingState({ label = 'Loading' }: Props) {
  return (
    <div className="loading-state" role="status" data-testid="loading-state">
      <CircularProgress size={24} />
      <Typography className="label" variant="body2">
        {label}
      </Typography>
    </div>
  )
}
