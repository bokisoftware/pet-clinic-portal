import { useAiFeature } from '../../../../../lib/useAiFeature';
import './PatientActionsMenu.css';
import ListItemIcon from '@mui/material/ListItemIcon';
import ListItemText from '@mui/material/ListItemText';
import Menu from '@mui/material/Menu';
import MenuItem from '@mui/material/MenuItem';
import ArchiveIcon from '@mui/icons-material/Inventory2Outlined';
import LinkIcon from '@mui/icons-material/LinkOutlined';
import MessageIcon from '@mui/icons-material/MailOutlineOutlined';
import UploadFileIcon from '@mui/icons-material/UploadFileOutlined';
import type { Props } from './PatientActionsMenu.types';

export function PatientActionsMenu({
  anchor,
  owner,
  archived,
  onClose,
  onImport,
  onMessage,
  onInvite,
  onArchive,
}: Props) {
  const importOn = useAiFeature('records_import');

  function choose(action: () => void) {
    onClose();
    action();
  }

  return (
    <Menu
      className="patient-actions-menu"
      anchorEl={anchor}
      open={anchor !== null}
      onClose={onClose}
      anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
      transformOrigin={{ vertical: 'top', horizontal: 'right' }}
    >
      {importOn && (
        <MenuItem onClick={() => choose(onImport)} data-testid="import-records-button">
          <ListItemIcon>
            <UploadFileIcon fontSize="small" />
          </ListItemIcon>
          <ListItemText>Import records from PDF</ListItemText>
        </MenuItem>
      )}
      <MenuItem onClick={() => choose(onMessage)} data-testid="message-owner-button">
        <ListItemIcon>
          <MessageIcon fontSize="small" />
        </ListItemIcon>
        <ListItemText>Message {owner.displayName}</ListItemText>
      </MenuItem>
      {!owner.portalActive && (
        <MenuItem onClick={() => choose(onInvite)} data-testid="invite-owner-button">
          <ListItemIcon>
            <LinkIcon fontSize="small" />
          </ListItemIcon>
          <ListItemText>Portal invite for {owner.displayName}</ListItemText>
        </MenuItem>
      )}
      <MenuItem onClick={() => choose(onArchive)} data-testid="archive-patient-button">
        <ListItemIcon>
          <ArchiveIcon fontSize="small" />
        </ListItemIcon>
        <ListItemText>{archived ? 'Restore patient' : 'Archive patient'}</ListItemText>
      </MenuItem>
    </Menu>
  );
}
