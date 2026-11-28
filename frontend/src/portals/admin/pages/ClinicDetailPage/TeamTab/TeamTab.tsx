import { specialtyLabel } from '../../../../../lib/specialties';
import './TeamTab.css';
import { QueryView } from '../../../../../components/ui/QueryView';
import { useState } from 'react';
import Button from '@mui/material/Button';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import AddIcon from '@mui/icons-material/Add';
import { useSearchParams } from 'react-router';
import type { StaffDetail } from '../../../../../api/generated';
import { ConfirmDialog } from '../../../../../components/ui/ConfirmDialog';
import { DataTable } from '../../../../../components/ui/DataTable';
import type { Column } from '../../../../../components/ui/DataTable/DataTable.types';
import { StaffFormDialog } from '../../../../../components/team/StaffFormDialog';
import { StatusDot } from '../../../../../components/ui/StatusDot';
import { FilterMenu } from '../../../components/FilterMenu';
import { ManagerDialog } from './ManagerDialog';
import { TeamMemberMenu } from './TeamMemberMenu';
import { useMutation, useQuery } from '@tanstack/react-query';
import {
  deactivateStaffMemberMutation,
  reactivateStaffMemberMutation,
  listClinicTeamOptions,
} from '../../../../../api/generated/@tanstack/react-query.gen';
import type { Props } from './TeamTab.types';
import { activeStatus } from '../../../../../lib/status';
import { STATUS_OPTIONS, ROLE_OPTIONS } from './TeamTab.constants';
import { useSheetFor } from '../../../../../lib/useSheet';

export function TeamTab({ clinic }: Props) {
  const team = useQuery(listClinicTeamOptions({ path: { id: clinic.id } }));
  const deactivate = useMutation(deactivateStaffMemberMutation());
  const reactivate = useMutation(reactivateStaffMemberMutation());
  const [params] = useSearchParams();
  const staffSheet = useSheetFor<StaffDetail | 'new'>();
  const changingRole = useSheetFor<StaffDetail>();
  const [removing, setRemoving] = useState<StaffDetail | null>(null);
  const status = params.get('status');
  const role = params.get('role');
  const rows = (team.data ?? []).filter(
    (member) =>
      (!status || (status === 'active') === member.isActive) &&
      (!role || (role === 'manager') === member.isManager),
  );

  const menuFor = (member: StaffDetail) => (
    <TeamMemberMenu
      member={member}
      onEdit={() => staffSheet.show(member)}
      onToggleManager={() => changingRole.show(member)}
      onReactivate={() => reactivate.mutate({ path: { id: clinic.id, userId: member.id } })}
      onDeactivate={() => setRemoving(member)}
    />
  );

  const columns: Column<StaffDetail>[] = [
    {
      key: 'name',
      header: 'Name',
      sortValue: (member) => member.displayName,
      render: (member) => (
        <Typography component="span" variant="body2" className="name" data-testid="staff-name">
          {member.displayName}
        </Typography>
      ),
    },
    {
      key: 'email',
      header: 'Email',
      sortValue: (member) => member.email,
      render: (member) => member.email,
    },
    {
      key: 'specialties',
      header: 'Specialties',
      hideOnNarrow: true,
      render: (member) => (
        <Typography component="span" variant="body2" className="muted">
          {member.specialties.map(specialtyLabel).join(', ') || '–'}
        </Typography>
      ),
    },
    {
      key: 'role',
      header: 'Role',
      sortValue: (member) => (member.isManager ? 0 : 1),
      render: (member) => (
        <Typography component="span" variant="body2" data-testid="staff-role">
          {member.isManager ? 'Manager' : 'Vet'}
        </Typography>
      ),
    },
    {
      key: 'status',
      hideWhenSame: true,
      header: 'Status',
      sortValue: (member) => (member.isActive ? 0 : 1),
      render: (member) => <StatusDot {...activeStatus(member.isActive)} testId="staff-status" />,
    },
    { key: 'actions', header: '', align: 'right', render: menuFor },
  ];

  function closeRemove() {
    setRemoving(null);
    deactivate.reset();
  }

  return (
    <Stack className="team-tab" data-testid="staff-table">
      <QueryView query={team} loading="Loading team" error="The team could not be loaded.">
        {(loadedTeam) => (
          <DataTable
            rows={rows}
            columns={columns}
            getRowId={(member) => member.id}
            searchText={(member) => `${member.displayName} ${member.email} ${member.specialties.join(' ')}`}
            toolbar={
              <>
                <FilterMenu param="role" label="Role" options={ROLE_OPTIONS} testId="role-filter" />
                <FilterMenu param="status" label="Status" options={STATUS_OPTIONS} testId="status-filter" />
                <Button
                  className="add"
                  variant="contained"
                  startIcon={<AddIcon />}
                  disabled={!clinic.isActive}
                  onClick={() => staffSheet.show('new')}
                  data-testid="create-staff-button"
                >
                  Add vet
                </Button>
              </>
            }
            defaultSort={{ key: 'name', direction: 'asc' }}
            emptyMessage={loadedTeam.length === 0 ? 'No vets yet.' : 'No vets match.'}
            testId="team-table"
            rowTestId="staff-item"
            phoneCard={(member) => (
              <Stack className="member-card">
                <Stack direction="row" className="card-head">
                  <Stack className="card-names">
                    <Typography className="card-title" data-testid="staff-name">
                      {member.displayName}
                    </Typography>
                    <Typography variant="body2" className="muted" noWrap>
                      {member.isManager ? 'Manager' : 'Vet'} · {member.email}
                    </Typography>
                  </Stack>
                  {menuFor(member)}
                </Stack>
                <StatusDot {...activeStatus(member.isActive)} testId="staff-status" />
              </Stack>
            )}
          />
        )}
      </QueryView>
      <StaffFormDialog
        key={staffSheet.key}
        open={staffSheet.open}
        clinicId={clinic.id}
        staff={staffSheet.value === 'new' ? undefined : (staffSheet.value ?? undefined)}
        onClose={staffSheet.hide}
      />
      <ManagerDialog
        key={changingRole.key}
        open={changingRole.open}
        clinicId={clinic.id}
        member={changingRole.value}
        onClose={changingRole.hide}
      />
      <ConfirmDialog
        open={removing !== null}
        title={`Deactivate ${removing?.displayName ?? ''}?`}
        message="Their open appointments are cancelled and they can no longer log in."
        confirmLabel="Deactivate"
        busy={deactivate.isPending}
        error={deactivate.error}
        onConfirm={() => {
          if (removing)
            deactivate.mutate({ path: { id: clinic.id, userId: removing.id } }, { onSuccess: closeRemove });
        }}
        onClose={closeRemove}
      />
    </Stack>
  );
}
