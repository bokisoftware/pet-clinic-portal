import './StrengthMeter.css';
import LinearProgress from '@mui/material/LinearProgress';
import Typography from '@mui/material/Typography';
import { MAX_PASSWORD_SCORE } from '../../../../lib/passwordStrength';
import { STRENGTH_LABEL, STRENGTH_TONE } from '../PasswordField';
import type { PasswordVerdict } from '../../../../lib/passwordStrength';

export type Props = { id: string; verdict: PasswordVerdict; testId: string };

export function StrengthMeter({ id, verdict, testId }: Props) {
  return (
    <div className="strength-meter" id={id} data-testid={testId} data-score={verdict.score}>
      <LinearProgress
        variant="determinate"
        value={((verdict.score + 1) / (MAX_PASSWORD_SCORE + 1)) * 100}
        color={STRENGTH_TONE[verdict.score] ?? 'error'}
        className="bar"
        aria-label="Password strength"
      />
      <Typography variant="caption" className="text" role="status">
        <strong>{STRENGTH_LABEL[verdict.score] ?? 'Weak'}.</strong>
        {!verdict.strong && ` ${verdict.advice}`}
      </Typography>
    </div>
  );
}
