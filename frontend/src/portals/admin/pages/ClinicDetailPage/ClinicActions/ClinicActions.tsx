import './ClinicActions.css';
import { useState } from 'react';
import Button from '@mui/material/Button';
import IconButton from '@mui/material/IconButton';
import Menu from '@mui/material/Menu';
import MenuItem from '@mui/material/MenuItem';
import Stack from '@mui/material/Stack';
import MoreVertIcon from '@mui/icons-material/MoreVert';
import OpenInNewIcon from '@mui/icons-material/OpenInNew';
import { ConfirmDialog } from '../../../../../components/ui/ConfirmDialog';
import { useMutation } from '@tanstack/react-query';
import {
  deactivateClinicMutation,
  reactivateClinicMutation,
} from '../../../../../api/generated/@tanstack/react-query.gen';
import { ownerPath } from '../../../../../app/paths';
import type { Clinic } from '../../../../../api/generated';

export type Props = { clinic: Clinic };

export function ClinicActions({ clinic }: Props) {
  const deactivate = useMutation(deactivateClinicMutation());
  const reactivate = useMutation(reactivateClinicMutation());
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  const [confirming, setConfirming] = useState(false);

  function closeConfirm() {
    setConfirming(false);
    deactivate.reset();
  }

  return (
    <Stack direction="row" className="clinic-actions">
      <Button
        className="open-portal"
        variant="outlined"
        href={ownerPath.login(clinic.slug)}
        target="_blank"
        rel="noopener"
        endIcon={<OpenInNewIcon fontSize="small" />}
        data-testid="open-portal-button"
      >
        Open portal
      </Button>
      {!clinic.isActive && (
        <Button
          variant="contained"
          disabled={reactivate.isPending}
          onClick={() => reactivate.mutate({ path: { id: clinic.id } })}
          data-testid="reactivate-clinic-button"
        >
          Reactivate clinic
        </Button>
      )}
      {clinic.isActive && (
        <>
          <IconButton
            className="more"
            aria-label="More actions"
            onClick={(event) => setAnchor(event.currentTarget)}
            data-testid="clinic-actions-button"
          >
            <MoreVertIcon />
          </IconButton>
          <Menu
            anchorEl={anchor}
            open={anchor !== null}
            onClose={() => setAnchor(null)}
            anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
            transformOrigin={{ vertical: 'top', horizontal: 'right' }}
            slotProps={{ paper: { className: 'clinic-actions-menu' } }}
          >
            <MenuItem
              className="danger"
              onClick={() => {
                setAnchor(null);
                setConfirming(true);
              }}
              data-testid="deactivate-clinic-button"
            >
              Deactivate clinic
            </MenuItem>
          </Menu>
        </>
      )}
      <ConfirmDialog
        open={confirming}
        title={`Deactivate ${clinic.name}?`}
        message="Every account at the clinic is logged out and its open appointments are cancelled."
        confirmLabel="Deactivate clinic"
        busy={deactivate.isPending}
        error={deactivate.error}
        onConfirm={() => deactivate.mutate({ path: { id: clinic.id } }, { onSuccess: closeConfirm })}
        onClose={closeConfirm}
      />
    </Stack>
  );
}
