import './AccountPage.css';
import Box from '@mui/material/Box';
import Stack from '@mui/material/Stack';
import { useClinicTimeZone } from '../../../../api/hooks/useClinics';
import { useOwnerProfile } from '../../../../api/hooks/useOwnerAccount';
import { useAuth } from '../../../../auth/useAuth';
import { RegionalSection } from '../../../../components/RegionalSection';
import { TutorialSection } from '../../../../components/TutorialSection';
import { ErrorState } from '../../../../components/ErrorState';
import { LoadingState } from '../../../../components/LoadingState';
import { PageHeader } from '../../../../components/PageHeader';
import { SaveBar } from '../../../../components/SaveBar';
import { AccountPasswordSection } from './AccountPasswordSection';
import { AccountProfileSection } from './AccountProfileSection';

export function AccountPage() {
  const profile = useOwnerProfile();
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
            {!user?.demo && <AccountPasswordSection />}
            <TutorialSection portal="owner" />
          </Stack>
        </SaveBar>
      )}
    </Box>
  );
}
