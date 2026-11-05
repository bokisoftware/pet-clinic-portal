import './AccountPage.css';
import Box from '@mui/material/Box';
import Stack from '@mui/material/Stack';
import { useAuth } from '../../../../auth/useAuth';
import { RegionalSection } from '../../../../components/account/RegionalSection';
import { TutorialSection } from '../../../../components/account/TutorialSection';
import { ErrorState } from '../../../../components/ui/ErrorState';
import { LoadingState } from '../../../../components/ui/LoadingState';
import { PageHeader } from '../../../../components/ui/PageHeader';
import { SaveBar } from '../../../../components/ui/SaveBar';
import { PasswordSection } from '../../../../components/account/PasswordSection';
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
      {profile.isPending && <LoadingState label="Loading account" />}
      {profile.isError && (
        <ErrorState message="Your account could not be loaded." onRetry={() => void profile.refetch()} />
      )}
      {profile.isSuccess && (
        <SaveBar>
          <Stack className="sections">
            <AccountProfileSection profile={profile.data} />
            {user && (
              <RegionalSection preferences={user.preferences} defaultTimeZone={clinicTimeZone ?? 'UTC'} />
            )}
            {!user?.demo && <PasswordSection />}
            <TutorialSection portal="owner" />
          </Stack>
        </SaveBar>
      )}
    </Box>
  );
}
