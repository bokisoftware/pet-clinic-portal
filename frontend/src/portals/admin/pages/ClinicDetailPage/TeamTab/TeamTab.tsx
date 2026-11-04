import './TeamTab.css';
import { useState } from 'react';
import Button from '@mui/material/Button';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import AddIcon from '@mui/icons-material/Add';
import { useSearchParams } from 'react-router';
import type { StaffDetail } from '../../../../../api/generated/portal';
import { ConfirmDialog } from '../../../../../components/ConfirmDialog';
import { DataTable } from '../../../../../components/DataTable';
import type { Column } from '../../../../../components/DataTable/DataTable.types';
import { ErrorState } from '../../../../../components/ErrorState';
import { LoadingState } from '../../../../../components/LoadingState';
import { StaffFormDialog } from '../../../../../components/StaffFormDialog';
import { StatusDot } from '../../../../../components/StatusDot';
import { FilterMenu } from '../../../components/FilterMenu';
import { ManagerDialog } from './ManagerDialog';
import { TeamMemberMenu } from './TeamMemberMenu';
import { useMutation, useQuery } from '@tanstack/react-query';
import {
  createStaffMemberMutation,
  deactivateStaffMemberMutation,
  listClinicTeamOptions,
  updateStaffMemberMutation,
} from '../../../../../api/generated/portal/@tanstack/react-query.gen';
import type { Props, MemberStatusProps } from './TeamTab.types';

const STATUS_OPTIONS = [
  { value: 'active', label: 'Active' },
  { value: 'inactive', label: 'Inactive' },
];

const ROLE_OPTIONS = [
  { value: 'manager', label: 'Manager' },
  { value: 'vet', label: 'Vet' },
];

function MemberStatus({ member }: MemberStatusProps) {
  return (
    <StatusDot
      label={member.isActive ? 'active' : 'inactive'}
      tone={member.isActive ? 'success' : 'neutral'}
      testId="staff-status"
    />
  );
}

export function TeamTab({ clinic }: Props) {
  const team = useQuery(listClinicTeamOptions({ path: { id: clinic.id } }));
  const create = useMutation(createStaffMemberMutation());
  const update = useMutation(updateStaffMemberMutation());
  const deactivate = useMutation(deactivateStaffMemberMutation());
  const [params] = useSearchParams();
  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState<StaffDetail | null>(null);
  const [changingRole, setChangingRole] = useState<StaffDetail | null>(null);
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
      onEdit={() => setEditing(member)}
      onToggleManager={() => setChangingRole(member)}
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
          {member.specialties.join(', ') || '–'}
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
      header: 'Status',
      sortValue: (member) => (member.isActive ? 0 : 1),
      render: (member) => <MemberStatus member={member} />,
    },
    { key: 'actions', header: '', align: 'right', render: menuFor },
  ];

  return (
    <Stack className="team-tab" data-testid="staff-table">
      {team.isPending && <LoadingState label="Loading team" />}
      {team.isError && (
        <ErrorState message="The team could not be loaded." onRetry={() => void team.refetch()} />
      )}
      {team.isSuccess && (
        <DataTable
          rows={rows}
          columns={columns}
          getRowId={(member) => member.id}
          searchText={(member) => `${member.displayName} ${member.email} ${member.specialties.join(' ')}`}
          searchPlaceholder="Search team"
          toolbar={
            <>
              <FilterMenu param="role" label="Role" options={ROLE_OPTIONS} testId="role-filter" />
              <FilterMenu param="status" label="Status" options={STATUS_OPTIONS} testId="status-filter" />
              <Button
                className="add"
                variant="contained"
                startIcon={<AddIcon />}
                disabled={!clinic.isActive}
                onClick={() => setCreating(true)}
                data-testid="create-staff-button"
              >
                Add vet
              </Button>
            </>
          }
          defaultSort={{ key: 'name', direction: 'asc' }}
          emptyMessage={team.data.length === 0 ? 'No vets yet.' : 'No vets match.'}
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
              <MemberStatus member={member} />
            </Stack>
          )}
        />
      )}
      <StaffFormDialog
        open={creating || editing !== null}
        staff={editing ?? undefined}
        onClose={() => {
          setCreating(false);
          setEditing(null);
        }}
        onCreate={async (body) => {
          await create.mutateAsync({ path: { id: clinic.id }, body });
        }}
        onUpdate={async (body) => {
          if (editing) await update.mutateAsync({ path: { id: clinic.id, userId: editing.id }, body });
        }}
      />
      <ManagerDialog
        member={changingRole}
        busy={update.isPending}
        onConfirm={async (member) => {
          await update.mutateAsync({
            path: { id: clinic.id, userId: member.id },
            body: { isManager: !member.isManager },
          });
          setChangingRole(null);
        }}
        onClose={() => setChangingRole(null)}
      />
      <ConfirmDialog
        open={removing !== null}
        title={`Deactivate ${removing?.displayName ?? ''}?`}
        message="Their open appointments are cancelled and they can no longer sign in."
        confirmLabel="Deactivate"
        busy={deactivate.isPending}
        onConfirm={async () => {
          if (!removing) return;
          await deactivate.mutateAsync({ path: { id: clinic.id, userId: removing.id } });
          setRemoving(null);
        }}
        onClose={() => setRemoving(null)}
      />
    </Stack>
  );
}
