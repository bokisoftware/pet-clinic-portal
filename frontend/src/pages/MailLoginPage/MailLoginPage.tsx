import './MailLoginPage.css';
import { useState } from 'react';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import FormControlLabel from '@mui/material/FormControlLabel';
import Stack from '@mui/material/Stack';
import Switch from '@mui/material/Switch';
import Typography from '@mui/material/Typography';
import { Navigate, useNavigate, useSearchParams } from 'react-router';
import { ApiError } from '../../api/client';
import type { LoginCredentials } from '../../api/hooks/useAuthApi';
import { useClinic } from '../../api/hooks/useClinics';
import { useAuth } from '../../auth/useAuth';
import { LoadingState } from '../../components/LoadingState';
import { LoginForm } from '../../components/LoginForm';
import { PublicPage } from '../../components/PublicPage';
import { ownerDemoAccounts, STAFF_DEMO_ACCOUNTS } from '../../lib/demoAccounts';
import { ClinicStep } from './ClinicStep';

function clinicProblem(error: unknown): string {
  return error instanceof ApiError && error.status === 404
    ? 'No clinic has this address. Check the link your clinic gave you.'
    : 'The clinic could not be looked up. Try again.';
}

export function MailLoginPage() {
  const { status, login } = useAuth();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const slug = params.get('clinic') ?? undefined;
  const [owner, setOwner] = useState(slug !== undefined);
  const clinic = useClinic(owner ? slug : undefined);

  if (status === 'authenticated') return <Navigate to="/mail" replace />;

  function chooseClinic(next: string | undefined) {
    setParams(next === undefined ? {} : { clinic: next }, { replace: true });
  }

  function switchOwner(on: boolean) {
    setOwner(on);
    if (!on) chooseClinic(undefined);
  }

  async function onSubmit(values: LoginCredentials) {
    await login(owner && clinic.data ? { ...values, clinicSlug: clinic.data.slug } : values);
    void navigate('/mail', { replace: true });
  }

  function ownerStep() {
    if (slug === undefined || clinic.isError) {
      return (
        <ClinicStep
          key={slug ?? ''}
          initial={slug ?? ''}
          error={clinic.isError ? clinicProblem(clinic.error) : null}
          onClinic={chooseClinic}
        />
      );
    }
    if (!clinic.data) return <LoadingState label="Finding your clinic" />;
    return (
      <>
        <Stack direction="row" className="clinic">
          <Typography className="name" data-testid="mail-clinic-name">
            {clinic.data.name}
          </Typography>
          <Button size="small" onClick={() => chooseClinic(undefined)} data-testid="mail-change-clinic">
            Change
          </Button>
        </Stack>
        {!clinic.data.isActive && (
          <Alert severity="warning" data-testid="clinic-inactive">
            This clinic is no longer active.
          </Alert>
        )}
        <LoginForm
          onSubmit={onSubmit}
          disabled={!clinic.data.isActive}
          demoAccounts={ownerDemoAccounts(clinic.data.slug)}
        />
      </>
    );
  }

  return (
    <PublicPage className="mail-login-page" testId="mail-login-page">
      <Typography className="title" variant="h4" component="h1">
        Mail
      </Typography>
      {status === 'loading' ? (
        <LoadingState label="Checking your session" />
      ) : (
        <>
          <FormControlLabel
            className="owner-switch"
            control={
              <Switch
                checked={owner}
                onChange={(event) => switchOwner(event.target.checked)}
                data-testid="mail-owner-switch"
              />
            }
            label="I’m a pet owner"
          />
          {owner ? ownerStep() : <LoginForm onSubmit={onSubmit} demoAccounts={STAFF_DEMO_ACCOUNTS} />}
        </>
      )}
      <Typography variant="body2" className="hint">
        {owner
          ? 'Pet owners log in with the clinic they signed up with.'
          : 'Clinic staff log in with their work email.'}
      </Typography>
    </PublicPage>
  );
}
