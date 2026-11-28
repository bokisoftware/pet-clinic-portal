import './ReactivateStaffButton.css';
import Button from '@mui/material/Button';
import { useMutation } from '@tanstack/react-query';
import { reactivateStaffMemberMutation } from '../../../api/generated/@tanstack/react-query.gen';
import type { Props } from './ReactivateStaffButton.types';

export function ReactivateStaffButton({ clinicId, userId }: Props) {
  const reactivate = useMutation(reactivateStaffMemberMutation());
  return (
    <Button
      className="reactivate-staff-button"
      size="small"
      disabled={reactivate.isPending}
      onClick={() => reactivate.mutate({ path: { id: clinicId, userId } })}
      data-testid="reactivate-staff-button"
    >
      Reactivate
    </Button>
  );
}
