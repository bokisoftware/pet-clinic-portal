import './ClinicSettingsPage.css';
import { QueryView } from '../../../../components/ui/QueryView';
import List from '@mui/material/List';
import ListItemButton from '@mui/material/ListItemButton';
import ListItemText from '@mui/material/ListItemText';
import Stack from '@mui/material/Stack';
import { useQueryClient, useMutation, useQuery } from '@tanstack/react-query';
import { updateSessionUser } from '../../../../auth/store';
import { useAuth } from '../../../../auth/useAuth';
import { PageHeader } from '../../../../components/ui/PageHeader';
import { SaveBar } from '../../../../components/ui/SaveBar';
import { GeneralSection } from './GeneralSection';
import { HoursSection } from './HoursSection';
import { PasswordSection } from '../../../../components/account/PasswordSection';
import { AiSettingsSection } from '../../../../components/account/AiSettingsSection';
import { ThemeSection } from '../../../../components/account/ThemeSection';
import { TutorialSection } from '../../../../components/account/TutorialSection';
import { RegionalSection } from '../../../../components/account/RegionalSection';
import { PricesSection } from './PricesSection';
import { LetterheadSection } from './LetterheadSection';
import { TemplatesSection } from './TemplatesSection';
import { ProfileSection } from './ProfileSection';
import { TeamSection } from './TeamSection';
import {
  getClinicOptions,
  getClinicQueryKey,
  listClinicTeamOptions,
  updateClinicMutation,
  updateStaffMemberMutation,
  getLetterheadOptions,
} from '../../../../api/generated/@tanstack/react-query.gen';
import { type UpdateClinicBody } from '../../../../api/generated';
import { SECTIONS } from './ClinicSettingsPage.constants';

export function ClinicSettingsPage() {
  const { user } = useAuth();
  const clinicSlug = user?.clinicSlug ?? '';
  const clinicId = user?.clinicId ?? '';
  const clinic = useQuery({
    ...getClinicOptions({ path: { slug: clinicSlug } }),
    enabled: clinicSlug !== '',
  });
  const team = useQuery({ ...listClinicTeamOptions({ path: { id: clinicId } }), enabled: clinicId !== '' });
  const updateClinic = useMutation(updateClinicMutation());
  const updateStaff = useMutation(updateStaffMemberMutation());
  const queryClient = useQueryClient();
  const isManager = user?.isManager === true;
  const letterhead = useQuery({
    ...getLetterheadOptions({ path: { clinic_id: clinic.data?.id ?? '' } }),
    enabled: clinic.data !== undefined,
  });
  const me = team.data?.find((member) => member.id === user?.id);

  async function saveClinic(patch: UpdateClinicBody) {
    if (!clinic.data) return;
    const updated = await updateClinic.mutateAsync({ path: { id: clinic.data.id }, body: patch });
    queryClient.setQueryData(getClinicQueryKey({ path: { slug: updated.slug } }), updated);
    if (updated.slug !== clinic.data.slug && user) updateSessionUser({ ...user, clinicSlug: updated.slug });
  }

  return (
    <Stack className="clinic-settings-page" data-testid="clinic-settings-page">
      <PageHeader title="Settings" />
      <QueryView query={clinic} loading="Loading settings" error="Settings could not be loaded.">
        {(settingsClinic) =>
          user && (
            <SaveBar>
              <Stack direction="row" className="layout">
                <List component="nav" aria-label="Settings sections" className="anchors" dense>
                  {SECTIONS.filter(([id]) => id !== 'password' || !user.demo).map(([id, label]) => (
                    <ListItemButton key={id} component="a" href={`#${id}`} className="anchor">
                      <ListItemText primary={label} />
                    </ListItemButton>
                  ))}
                </List>
                <Stack className="sections">
                  <GeneralSection clinic={settingsClinic} canEdit={isManager} onSave={saveClinic} />
                  <HoursSection clinic={settingsClinic} canEdit={isManager} onSave={saveClinic} />
                  <TeamSection clinicId={settingsClinic.id} currentUserId={user.id} isManager={isManager} />
                  <PricesSection canEdit={isManager} />
                  {letterhead.data && (
                    <LetterheadSection
                      clinicId={settingsClinic.id}
                      letterhead={letterhead.data}
                      canEdit={isManager}
                    />
                  )}
                  <TemplatesSection clinicId={settingsClinic.id} canEdit={isManager} />
                  {me && (
                    <ProfileSection
                      me={me}
                      onSave={async (body) => {
                        const saved = await updateStaff.mutateAsync({
                          path: { id: settingsClinic.id, userId: me.id },
                          body,
                        });
                        updateSessionUser({ ...user, displayName: saved.displayName });
                      }}
                    />
                  )}
                  <AiSettingsSection />
                  {user && <RegionalSection preferences={user.preferences} />}
                  <ThemeSection />
                  {!user?.demo && <PasswordSection />}
                  <TutorialSection portal="vet" />
                </Stack>
              </Stack>
            </SaveBar>
          )
        }
      </QueryView>
    </Stack>
  );
}
