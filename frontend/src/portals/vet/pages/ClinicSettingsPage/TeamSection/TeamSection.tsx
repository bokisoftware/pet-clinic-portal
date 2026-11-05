import './TeamSection.css';
import { useState } from 'react';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import Chip from '@mui/material/Chip';
import IconButton from '@mui/material/IconButton';
import Menu from '@mui/material/Menu';
import MenuItem from '@mui/material/MenuItem';
import Stack from '@mui/material/Stack';
import Switch from '@mui/material/Switch';
import Typography from '@mui/material/Typography';
import MoreVertIcon from '@mui/icons-material/MoreVert';
import PersonAddIcon from '@mui/icons-material/PersonAddAlt1Outlined';
import { errorMessage } from '../../../../../api/problems';
import { ConfirmDialog } from '../../../../../components/ConfirmDialog';
import { DataTable } from '../../../../../components/DataTable/DataTable';
import type { Column } from '../../../../../components/DataTable/DataTable.types';
import { ErrorState } from '../../../../../components/ErrorState';
import { LoadingState } from '../../../../../components/LoadingState';
import { SettingsSection } from '../../../../../components/SettingsSection';
import { StaffFormDialog } from '../../../../../components/StaffFormDialog';
import { StatusDot } from '../../../../../components/StatusDot';
import { useMutation, useQuery } from '@tanstack/react-query';
import {
  createStaffMemberMutation,
  deactivateStaffMemberMutation,
  listClinicTeamOptions,
  updateStaffMemberMutation,
} from '../../../../../api/generated/@tanstack/react-query.gen';
import type { Member, Props, MenuTarget } from './TeamSection.types';

export function TeamSection({ clinicId, currentUserId, isManager }: Props) {
  const team = useQuery(listClinicTeamOptions({ path: { id: clinicId } }));
  const create = useMutation(createStaffMemberMutation());
  const update = useMutation(updateStaffMemberMutation());
  const deactivate = useMutation(deactivateStaffMemberMutation());
  const [adding, setAdding] = useState(false);
  const [menu, setMenu] = useState<MenuTarget | null>(null);
  const [leaving, setLeaving] = useState<Member | null>(null);
  const [roleError, setRoleError] = useState<string | null>(null);

  async function setManager(member: Member, value: boolean) {
    setRoleError(null);
    try {
      await update.mutateAsync({ path: { id: clinicId, userId: member.id }, body: { isManager: value } });
    } catch (err) {
      setRoleError(errorMessage(err, 'The role could not be changed. Try again.'));
    }
  }

  const columns: Column<Member>[] = [
    {
      key: 'name',
      header: 'Name',
      sortValue: (m) => m.displayName,
      render: (m) => (
        <Stack className="who">
          <Typography variant="body2" className="name">
            {m.displayName}
            {m.id === currentUserId && (
              <Typography component="span" className="you">
                You
              </Typography>
            )}
          </Typography>
          <Typography variant="caption" className="email">
            {m.email}
          </Typography>
        </Stack>
      ),
    },
    {
      key: 'specialties',
      header: 'Specialties',
      hideOnNarrow: true,
      render: (m) => (
        <Stack direction="row" className="chips">
          {m.specialties.map((s) => (
            <Chip key={s} label={s} size="small" variant="outlined" />
          ))}
        </Stack>
      ),
    },
    {
      key: 'manager',
      header: 'Manager',
      sortValue: (m) => (m.isManager ? 0 : 1),
      render: (m) => (
        <Switch
          checked={m.isManager}
          disabled={!isManager || !m.isActive || update.isPending}
          onChange={(event) => void setManager(m, event.target.checked)}
          slotProps={{ input: { 'aria-label': `${m.displayName} is a manager` } }}
          data-testid="manager-switch"
        />
      ),
    },
    {
      key: 'status',
      header: 'Status',
      sortValue: (m) => (m.isActive ? 0 : 1),
      render: (m) => (
        <StatusDot label={m.isActive ? 'active' : 'inactive'} tone={m.isActive ? 'success' : 'neutral'} />
      ),
    },
    {
      key: 'actions',
      header: '',
      align: 'right',
      render: (m) =>
        isManager && m.isActive && m.id !== currentUserId ? (
          <IconButton
            aria-label={`Actions for ${m.displayName}`}
            onClick={(event) => setMenu({ anchor: event.currentTarget, member: m })}
          >
            <MoreVertIcon fontSize="small" />
          </IconButton>
        ) : null,
    },
  ];

  function closeLeaving() {
    setLeaving(null);
    deactivate.reset();
  }

  return (
    <SettingsSection
      id="team"
      title="Team"
      className="team-section"
      actions={
        isManager && (
          <Button startIcon={<PersonAddIcon />} onClick={() => setAdding(true)} data-testid="add-vet-button">
            Add vet
          </Button>
        )
      }
    >
      {team.isPending && <LoadingState label="Loading the team" />}
      {team.isError && (
        <ErrorState message="The team could not be loaded." onRetry={() => void team.refetch()} />
      )}
      {team.data && (
        <DataTable
          rows={team.data}
          columns={columns}
          getRowId={(m) => m.id}
          defaultSort={{ key: 'name', direction: 'asc' }}
          emptyMessage="No vets yet"
          rowTestId="team-row"
          testId="team-table"
          phoneCard={(m) => (
            <Stack direction="row" className="member-card">
              <Stack className="who">
                <Typography variant="body2" className="name">
                  {m.displayName}
                  {m.id === currentUserId && (
                    <Typography component="span" className="you">
                      You
                    </Typography>
                  )}
                </Typography>
                <Typography variant="caption" className="email">
                  {m.email}
                </Typography>
                <StatusDot
                  label={m.isManager ? 'manager' : m.isActive ? 'active' : 'inactive'}
                  tone={m.isActive ? (m.isManager ? 'primary' : 'success') : 'neutral'}
                />
              </Stack>
              {columns.find((c) => c.key === 'actions')?.render(m)}
            </Stack>
          )}
        />
      )}
      {roleError && (
        <Alert severity="error" onClose={() => setRoleError(null)} data-testid="team-role-error">
          {roleError}
        </Alert>
      )}
      <StaffFormDialog
        open={adding}
        onClose={() => setAdding(false)}
        onCreate={async (body) => {
          await create.mutateAsync({ path: { id: clinicId }, body });
        }}
        onUpdate={async () => undefined}
      />
      <Menu open={menu !== null} anchorEl={menu?.anchor} onClose={() => setMenu(null)}>
        <MenuItem
          onClick={() => {
            setLeaving(menu?.member ?? null);
            setMenu(null);
          }}
        >
          Deactivate
        </MenuItem>
      </Menu>
      <ConfirmDialog
        open={leaving !== null}
        title={`Deactivate ${leaving?.displayName ?? ''}?`}
        message="Their open appointments are cancelled and they can no longer log in."
        confirmLabel="Deactivate"
        busy={deactivate.isPending}
        error={deactivate.error}
        onConfirm={() => {
          if (leaving)
            deactivate.mutate({ path: { id: clinicId, userId: leaving.id } }, { onSuccess: closeLeaving });
        }}
        onClose={closeLeaving}
      />
    </SettingsSection>
  );
}
