import './ShellFooter.css';
import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import { describeTodayHours } from '../../../../lib/clinic';
import type { Props } from './ShellFooter.types';

export function ShellFooter({ clinic }: Props) {
  return (
    <Box component="footer" className="shell-footer" data-testid="shell-footer">
      <Typography variant="body2" className="shell-footer-title">
        {clinic.name}
      </Typography>
      <Typography variant="body2" className="shell-footer-line">
        {clinic.address}
      </Typography>
      <Typography variant="body2" className="shell-footer-line" data-testid="footer-hours">
        {describeTodayHours(clinic)}
      </Typography>
    </Box>
  );
}
