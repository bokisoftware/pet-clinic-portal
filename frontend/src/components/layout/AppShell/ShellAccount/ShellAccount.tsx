import './ShellAccount.css';
import IconButton from '@mui/material/IconButton';
import Stack from '@mui/material/Stack';
import Tooltip from '@mui/material/Tooltip';
import Typography from '@mui/material/Typography';
import LogoutIcon from '@mui/icons-material/LogoutOutlined';
import AdminIcon from '@mui/icons-material/AdminPanelSettingsOutlined';
import ClinicIcon from '@mui/icons-material/LocalHospitalOutlined';
import type { StaffRole } from '../../../../api/generated';

export type Props = {
  userName: string | undefined;
  otherRole: StaffRole | undefined;
  switching: boolean;
  onSwitch: (role: StaffRole) => void;
  onLogout: () => void;
};

export function ShellAccount({ userName, otherRole, switching, onSwitch, onLogout }: Props) {
  return (
    <Stack direction="row" className="shell-account">
      <Typography className="shell-user" variant="body2" data-testid="shell-user-name" noWrap>
        {userName}
      </Typography>
      {otherRole && (
        <Tooltip title={otherRole === 'admin' ? 'Admin console' : 'Clinic portal'}>
          <span className="shell-switch-wrap">
            <IconButton
              className="shell-switch"
              onClick={() => onSwitch(otherRole)}
              disabled={switching}
              aria-label={
                otherRole === 'admin' ? 'Switch to the admin console' : 'Switch to the clinic portal'
              }
              data-testid="switch-role-button"
            >
              {otherRole === 'admin' ? <AdminIcon fontSize="small" /> : <ClinicIcon fontSize="small" />}
            </IconButton>
          </span>
        </Tooltip>
      )}
      <Tooltip title="Log out">
        <IconButton
          className="shell-logout"
          onClick={onLogout}
          aria-label="Log out"
          data-testid="logout-button"
        >
          <LogoutIcon fontSize="small" />
        </IconButton>
      </Tooltip>
    </Stack>
  );
}
