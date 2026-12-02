import './TeamMemberMenu.css';
import { useState } from 'react';
import Divider from '@mui/material/Divider';
import IconButton from '@mui/material/IconButton';
import Menu from '@mui/material/Menu';
import MenuItem from '@mui/material/MenuItem';
import MoreVertIcon from '@mui/icons-material/MoreVert';
import { ReactivateStaffButton } from '../../../../../../components/team/ReactivateStaffButton';
import type { StaffDetail } from '../../../../../../api/generated';

export type Props = {
  member: StaffDetail;
  onEdit: () => void;
  onToggleManager: () => void;
  onDeactivate: () => void;
  clinicId: string;
};

export function TeamMemberMenu({ clinicId, member, onEdit, onToggleManager, onDeactivate }: Props) {
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  if (!member.isActive) return <ReactivateStaffButton clinicId={clinicId} userId={member.id} />;

  function run(action: () => void) {
    setAnchor(null);
    action();
  }

  return (
    <>
      <IconButton
        className="team-member-menu"
        size="small"
        aria-label={`Actions for ${member.displayName}`}
        onClick={(event) => setAnchor(event.currentTarget)}
        data-testid="staff-actions-button"
      >
        <MoreVertIcon fontSize="small" />
      </IconButton>
      <Menu
        anchorEl={anchor}
        open={anchor !== null}
        onClose={() => setAnchor(null)}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
        transformOrigin={{ vertical: 'top', horizontal: 'right' }}
        slotProps={{ paper: { className: 'team-member-menu-paper' } }}
      >
        <MenuItem onClick={() => run(onEdit)} data-testid="edit-staff-button">
          Edit
        </MenuItem>
        <MenuItem onClick={() => run(onToggleManager)} data-testid="toggle-manager-button">
          {member.isManager ? 'Remove as manager' : 'Make manager'}
        </MenuItem>
        <Divider />
        <MenuItem className="danger" onClick={() => run(onDeactivate)} data-testid="deactivate-staff-button">
          Deactivate
        </MenuItem>
      </Menu>
    </>
  );
}
