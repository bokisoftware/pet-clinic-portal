import './ClinicSettingsPage.css';
import { QueryView } from '../../../../components/ui/QueryView';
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
import { type UpdateClinicBody, type UpdateStaffMemberBody } from '../../../../api/generated';
import { SettingsTabs } from '../../../../components/ui/SettingsTabs';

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

  async function saveProfile(id: string, userId: string, body: UpdateStaffMemberBody) {
    const saved = await updateStaff.mutateAsync({ path: { id, userId }, body });
    if (user) updateSessionUser({ ...user, displayName: saved.displayName });
  }

  return (
    <Stack className="clinic-settings-page" data-testid="clinic-settings-page">
      <PageHeader title="Settings" />
      <QueryView query={clinic} loading="Loading settings" error="Settings could not be loaded.">
        {(settingsClinic) =>
          user && (
            <SaveBar>
              <SettingsTabs
                label="Settings"
                tabs={[
                  {
                    value: 'clinic',
                    label: 'Clinic',
                    testId: 'settings-tab-clinic',
                    content: (
                      <>
                        <GeneralSection clinic={settingsClinic} canEdit={isManager} onSave={saveClinic} />
                        <HoursSection clinic={settingsClinic} canEdit={isManager} onSave={saveClinic} />
                      </>
                    ),
                  },
                  {
                    value: 'team',
                    label: 'Team',
                    testId: 'settings-tab-team',
                    content: (
                      <TeamSection
                        clinicId={settingsClinic.id}
                        currentUserId={user.id}
                        isManager={isManager}
                      />
                    ),
                  },
                  {
                    value: 'documents',
                    label: 'Prices and documents',
                    testId: 'settings-tab-documents',
                    content: (
                      <>
                        <PricesSection canEdit={isManager} />
                        {letterhead.data && (
                          <LetterheadSection
                            clinicId={settingsClinic.id}
                            letterhead={letterhead.data}
                            canEdit={isManager}
                          />
                        )}
                        <TemplatesSection clinicId={settingsClinic.id} canEdit={isManager} />
                      </>
                    ),
                  },
                  {
                    value: 'ai',
                    label: 'AI features',
                    testId: 'settings-tab-ai',
                    content: <AiSettingsSection />,
                  },
                  {
                    value: 'appearance',
                    label: 'Appearance',
                    testId: 'settings-tab-appearance',
                    content: <ThemeSection />,
                  },
                  {
                    value: 'account',
                    label: 'Account',
                    testId: 'settings-tab-account',
                    content: (
                      <>
                        {me && (
                          <ProfileSection
                            me={me}
                            onSave={(body) => saveProfile(settingsClinic.id, me.id, body)}
                          />
                        )}
                        <RegionalSection preferences={user.preferences} />
                        {!user.demo && <PasswordSection />}
                      </>
                    ),
                  },
                  ...(user.demo
                    ? []
                    : [
                        {
                          value: 'guide',
                          label: 'Guide',
                          testId: 'settings-tab-guide',
                          content: <TutorialSection portal="vet" />,
                        },
                      ]),
                ]}
              />
            </SaveBar>
          )
        }
      </QueryView>
    </Stack>
  );
}
