import './DemoWarning.css';
import Typography from '@mui/material/Typography';
import { useAuth } from '../../../auth/useAuth';
import type { Props } from './DemoWarning.types';

export function DemoWarning({ what }: Props) {
  const { user } = useAuth();
  if (!user?.demo) return null;
  return (
    <Typography variant="caption" component="p" className="demo-warning" data-testid="demo-warning">
      Demo: {what}. No real personal data, please.
    </Typography>
  );
}
