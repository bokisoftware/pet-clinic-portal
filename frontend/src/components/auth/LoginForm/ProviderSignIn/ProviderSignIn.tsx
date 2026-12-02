import './ProviderSignIn.css';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import { useQuery } from '@tanstack/react-query';
import { useSearchParams } from 'react-router';
import { listSignInProvidersOptions } from '../../../../api/generated/@tanstack/react-query.gen';

const SIGN_IN_PROBLEMS: Record<string, string> = {
  'no-account': 'No account uses that email here. Log in with your password, or ask the clinic to add you.',
  unverified: 'Google or Microsoft has not confirmed the email of that account.',
  failed: 'Signing in did not work. Try again, or log in with your password.',
};

export type Props = { clinicSlug?: string | undefined; disabled?: boolean };

export function ProviderSignIn({ clinicSlug, disabled = false }: Props) {
  const [params] = useSearchParams();
  const providers = useQuery({ ...listSignInProvidersOptions(), staleTime: Infinity });
  const problem = SIGN_IN_PROBLEMS[params.get('signin') ?? ''];
  const query = clinicSlug ? `?clinic=${encodeURIComponent(clinicSlug)}` : '';
  if (!problem && (providers.data ?? []).length === 0) return null;
  return (
    <div className="provider-sign-in" data-testid="provider-sign-in">
      {problem && (
        <Alert severity="error" data-testid="sign-in-problem">
          {problem}
        </Alert>
      )}
      {(providers.data ?? []).map((provider) => (
        <Button
          key={provider.id}
          fullWidth
          variant="outlined"
          disabled={disabled}
          href={`/api/v1/auth/sign-in/${provider.id}${query}`}
          data-testid={`sign-in-${provider.id}`}
        >
          Continue with {provider.label}
        </Button>
      ))}
    </div>
  );
}
