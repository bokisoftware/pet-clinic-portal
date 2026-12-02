import Typography from '@mui/material/Typography';
import { ReactivateStaffButton } from '../../../../../components/team/ReactivateStaffButton';
import { specialtyLabel } from '../../../../../utils/specialties';
import './TeamSection.css';
import { QueryView } from '../../../../../components/ui/QueryView';
import { useState } from 'react';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import IconButton from '@mui/material/IconButton';
import Menu from '@mui/material/Menu';
import MenuItem from '@mui/material/MenuItem';
import Stack from '@mui/material/Stack';
import Switch from '@mui/material/Switch';
import MoreVertIcon from '@mui/icons-material/MoreVert';
import PersonAddIcon from '@mui/icons-material/PersonAddAlt1Outlined';
import { errorMessage } from '../../../../../api/problems';
import { ConfirmDialog } from '../../../../../components/ui/ConfirmDialog';
import { DataTable } from '../../../../../components/ui/DataTable/DataTable';
import type { Column } from '../../../../../components/ui/DataTable/DataTable';
import { SettingsSection } from '../../../../../components/ui/SettingsSection';
import { StaffFormDialog } from '../../../../../components/team/StaffFormDialog';
import { StatusDot } from '../../../../../components/ui/StatusDot';
import { useMutation, useQuery } from '@tanstack/react-query';
import {
  deactivateStaffMemberMutation,
  listClinicTeamOptions,
  updateStaffMemberMutation,
} from '../../../../../api/generated/@tanstack/react-query.gen';
import { MemberName } from './MemberName';
import { useSheet } from '../../../../../hooks/useSheet';
import type { StaffDetail } from '../../../../../api/generated';
import type { Tone } from '../../../../../utils/status';

function memberLabel(member: StaffDetail): string {
  if (member.isManager) return 'manager';
  return member.isActive ? 'active' : 'inactive';
}

function memberTone(member: StaffDetail): Tone {
  if (!member.isActive) return 'neutral';
  return member.isManager ? 'primary' : 'success';
}

export type Member = StaffDetail & { isManager: boolean };

export type Props = { clinicId: string; currentUserId: string; isManager: boolean };

export type MenuTarget = { anchor: HTMLElement; member: Member };

export function TeamSection({ clinicId, currentUserId, isManager }: Props) {
  const team = useQuery(listClinicTeamOptions({ path: { id: clinicId } }));
  const update = useMutation(updateStaffMemberMutation());
  const deactivate = useMutation(deactivateStaffMemberMutation());
  const adding = useSheet();
  const [menu, setMenu] = useState<MenuTarget | null>(null);
  const [leaving, setLeaving] = useState<Member | null>(null);

  function setManager(member: Member, value: boolean) {
    update.mutate({ path: { id: clinicId, userId: member.id }, body: { isManager: value } });
  }

  function actionsFor(member: Member) {
    if (!isManager || member.id === currentUserId) return null;
    if (!member.isActive) return <ReactivateStaffButton clinicId={clinicId} userId={member.id} />;
    return (
      <IconButton
        aria-label={`Actions for ${member.displayName}`}
        onClick={(event) => setMenu({ anchor: event.currentTarget, member })}
      >
        <MoreVertIcon fontSize="small" />
      </IconButton>
    );
  }

  const columns: Column<Member>[] = [
    {
      key: 'name',
      header: 'Name',
      sortValue: (member) => member.displayName,
      render: (member) => (
        <Stack className="who">
          <MemberName member={member} isYou={member.id === currentUserId} />
        </Stack>
      ),
    },
    {
      key: 'specialties',
      header: 'Specialties',
      hideOnNarrow: true,
      render: (member) => (
        <Typography variant="body2" component="span">
          {member.specialties.map(specialtyLabel).join(', ')}
        </Typography>
      ),
    },
    {
      key: 'manager',
      header: 'Manager',
      sortValue: (member) => (member.isManager ? 0 : 1),
      render: (member) => (
        <Switch
          checked={member.isManager}
          disabled={!isManager || !member.isActive || update.isPending}
          onChange={(event) => setManager(member, event.target.checked)}
          slotProps={{ input: { 'aria-label': `${member.displayName} is a manager` } }}
          data-testid="manager-switch"
        />
      ),
    },
    {
      key: 'status',
      hideWhenSame: true,
      header: 'Status',
      sortValue: (member) => (member.isActive ? 0 : 1),
      render: (member) => (
        <StatusDot
          label={member.isActive ? 'active' : 'inactive'}
          tone={member.isActive ? 'success' : 'neutral'}
        />
      ),
    },
    {
      key: 'actions',
      header: '',
      align: 'right',
      render: actionsFor,
    },
  ];

  function closeLeaving() {
    setLeaving(null);
    deactivate.reset();
  }

  return (
    <SettingsSection
      id="team"
      hideTitle
      title="Team"
      className="team-section"
      actions={
        isManager && (
          <Button startIcon={<PersonAddIcon />} onClick={adding.show} data-testid="add-vet-button">
            Add vet
          </Button>
        )
      }
    >
      <QueryView query={team} loading="Loading the team" error="The team could not be loaded.">
        {(loadedTeam) => (
          <DataTable
            rows={loadedTeam}
            columns={columns}
            getRowId={(member) => member.id}
            defaultSort={{ key: 'name', direction: 'asc' }}
            emptyMessage="No vets yet"
            rowTestId="team-row"
            testId="team-table"
            phoneCard={(member) => (
              <Stack direction="row" className="member-card">
                <Stack className="who">
                  <MemberName member={member} isYou={member.id === currentUserId} />
                  <StatusDot label={memberLabel(member)} tone={memberTone(member)} />
                </Stack>
                {actionsFor(member)}
              </Stack>
            )}
          />
        )}
      </QueryView>
      {update.isError && (
        <Alert severity="error" onClose={update.reset} data-testid="team-role-error">
          {errorMessage(update.error, 'The role could not be changed. Try again.')}
        </Alert>
      )}
      <StaffFormDialog key={adding.key} open={adding.open} clinicId={clinicId} onClose={adding.hide} />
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
