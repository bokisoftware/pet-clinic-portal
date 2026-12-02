import './ShellFooter.css';
import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import { describeTodayHours } from '../../../../utils/clinic';
import type { Clinic } from '../../../../api/generated';

export type Props = { clinic: Clinic };

export function ShellFooter({ clinic }: Props) {
  return (
    <Box component="footer" className="shell-footer" data-testid="shell-footer">
      <Typography variant="body2" className="shell-footer-line">
        {clinic.address}
      </Typography>
      <Typography variant="body2" className="shell-footer-line" data-testid="footer-hours">
        {describeTodayHours(clinic)}
      </Typography>
    </Box>
  );
}
