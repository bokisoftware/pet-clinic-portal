import './PetActionsMenu.css';
import Divider from '@mui/material/Divider';
import Menu from '@mui/material/Menu';
import MenuItem from '@mui/material/MenuItem';
import Typography from '@mui/material/Typography';
import type { Props } from './PetActionsMenu.types';

export function PetActionsMenu({ anchor, hasPhoto, onClose, onRemovePhoto, onArchive }: Props) {
  return (
    <Menu
      className="pet-actions-menu"
      anchorEl={anchor}
      open={anchor !== null}
      onClose={onClose}
      anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
      transformOrigin={{ vertical: 'top', horizontal: 'right' }}
    >
      {hasPhoto && (
        <MenuItem onClick={onRemovePhoto} data-testid="remove-photo-button">
          Remove photo
        </MenuItem>
      )}
      {hasPhoto && <Divider />}
      <MenuItem
        onClick={() => {
          onClose();
          onArchive();
        }}
        data-testid="archive-pet-button"
      >
        <Typography variant="inherit" className="archive">
          Archive pet
        </Typography>
      </MenuItem>
    </Menu>
  );
}
