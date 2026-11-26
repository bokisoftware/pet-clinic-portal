import './AccountPage.css';
import { QueryView } from '../../../../components/ui/QueryView';
import Box from '@mui/material/Box';
import { useAuth } from '../../../../auth/useAuth';
import { RegionalSection } from '../../../../components/account/RegionalSection';
import { TutorialSection } from '../../../../components/account/TutorialSection';
import { SettingsTabs } from '../../../../components/ui/SettingsTabs';
import { PageHeader } from '../../../../components/ui/PageHeader';
import { SaveBar } from '../../../../components/ui/SaveBar';
import { PasswordSection } from '../../../../components/account/PasswordSection';
import { AiSettingsSection } from '../../../../components/account/AiSettingsSection';
import { ThemeSection } from '../../../../components/account/ThemeSection';
import { AccountProfileSection } from './AccountProfileSection';
import { useClinicTimeZone } from '../../../../lib/useClinicTimeZone';
import { useQuery } from '@tanstack/react-query';
import { getMeOptions } from '../../../../api/generated/@tanstack/react-query.gen';

export function AccountPage() {
  const profile = useQuery(getMeOptions());
  const { user } = useAuth();
  const clinicTimeZone = useClinicTimeZone();
  return (
    <Box component="section" className="account-page" data-testid="account-page">
      <PageHeader title="Account" />
      <QueryView query={profile} loading="Loading account" error="Your account could not be loaded.">
        {(loadedProfile) => (
          <SaveBar>
            <SettingsTabs
              label="Account"
              tabs={[
                {
                  value: 'profile',
                  label: 'Profile',
                  testId: 'settings-tab-profile',
                  content: (
                    <>
                      <AccountProfileSection profile={loadedProfile} />
                      {user && (
                        <RegionalSection
                          preferences={user.preferences}
                          defaultTimeZone={clinicTimeZone ?? 'UTC'}
                        />
                      )}
                      {!user?.demo && <PasswordSection />}
                    </>
                  ),
                },
                {
                  value: 'appearance',
                  label: 'Appearance',
                  testId: 'settings-tab-appearance',
                  content: <ThemeSection />,
                },
                {
                  value: 'ai',
                  label: 'AI features',
                  testId: 'settings-tab-ai',
                  content: <AiSettingsSection />,
                },
                ...(user?.demo
                  ? []
                  : [
                      {
                        value: 'guide',
                        label: 'Guide',
                        testId: 'settings-tab-guide',
                        content: <TutorialSection portal="owner" />,
                      },
                    ]),
              ]}
            />
          </SaveBar>
        )}
      </QueryView>
    </Box>
  );
}
