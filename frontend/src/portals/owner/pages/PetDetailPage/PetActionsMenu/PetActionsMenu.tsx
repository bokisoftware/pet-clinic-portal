import './PetActionsMenu.css';
import Menu from '@mui/material/Menu';
import MenuItem from '@mui/material/MenuItem';

export type Props = {
  anchor: HTMLElement | null;
  hasPhoto: boolean;
  onClose: () => void;
  onRemovePhoto: () => void;
};

export function PetActionsMenu({ anchor, hasPhoto, onClose, onRemovePhoto }: Props) {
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
    </Menu>
  );
}
