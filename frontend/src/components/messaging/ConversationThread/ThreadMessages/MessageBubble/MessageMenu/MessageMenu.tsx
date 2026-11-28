import './MessageMenu.css';
import Menu from '@mui/material/Menu';
import MenuItem from '@mui/material/MenuItem';
import type { Props } from './MessageMenu.types';

export function MessageMenu({ anchor, canEdit, onClose, onEdit, onDelete }: Props) {
  return (
    <Menu
      anchorEl={anchor}
      open={anchor !== null}
      onClose={onClose}
      slotProps={{ list: { className: 'message-menu' } }}
    >
      {canEdit && (
        <MenuItem
          onClick={() => {
            onClose();
            onEdit();
          }}
          data-testid="edit-message"
        >
          Edit
        </MenuItem>
      )}
      <MenuItem
        onClick={() => {
          onClose();
          onDelete();
        }}
        data-testid="delete-message"
      >
        Delete
      </MenuItem>
    </Menu>
  );
}
