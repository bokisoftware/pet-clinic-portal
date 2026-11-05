import './DemoWarning.css';
import Alert from '@mui/material/Alert';
import { useAuth } from '../../../auth/useAuth';
import type { Props } from './DemoWarning.types';

export function DemoWarning({ what }: Props) {
  const { user } = useAuth();
  if (!user?.demo) return null;
  return (
    <Alert severity="warning" className="demo-warning" data-testid="demo-warning">
      Demo: {what}. No real personal data, please.
    </Alert>
  );
}
