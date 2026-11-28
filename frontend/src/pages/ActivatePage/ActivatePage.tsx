import './ActivatePage.css';
import { QueryView } from '../../components/ui/QueryView';
import Alert from '@mui/material/Alert';
import Typography from '@mui/material/Typography';
import { useParams, useSearchParams } from 'react-router';
import { SetPasswordForm } from '../../components/auth/SetPasswordForm';
import { useQuery } from '@tanstack/react-query';
import { getClinicOptions } from '../../api/generated/@tanstack/react-query.gen';
import { PublicPage } from '../../components/layout/PublicPage';

export function ActivatePage() {
  const { clinicSlug = '' } = useParams();
  const [params] = useSearchParams();
  const token = params.get('token') ?? '';
  const clinic = useQuery({
    ...getClinicOptions({ path: { slug: clinicSlug } }),
    enabled: clinicSlug !== '',
  });
  return (
    <PublicPage
      className="activate-page"
      testId="activate-page"
      brand={clinic.isSuccess ? clinic.data.name : null}
    >
      <QueryView query={clinic} loading="Loading clinic" error="This clinic could not be loaded.">
        {() => (
          <>
            <Typography className="title" variant="h4" component="h1">
              Set your password
            </Typography>
            {token ? (
              <SetPasswordForm
                token={token}
                submitLabel="Activate"
                failed="Activation failed. Try again."
                errorTestId="activate-error"
                submitTestId="activate-button"
              />
            ) : (
              <Alert severity="error" data-testid="activate-error">
                This invite link is incomplete. Ask the clinic for a new one.
              </Alert>
            )}
          </>
        )}
      </QueryView>
    </PublicPage>
  );
}
