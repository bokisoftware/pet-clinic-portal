import { refreshSession as requestRefresh } from './generated/portal/sdk.gen';
import { clearSession, sessionGeneration, setSession } from '../auth/store';

let refreshInFlight: Promise<boolean> | null = null;

async function refresh(): Promise<boolean> {
  const generation = sessionGeneration();
  try {
    const { data, response } = await requestRefresh({ throwOnError: false });
    if (response?.status !== 200 || !data) {
      clearSession();
      return false;
    }
    if (generation !== sessionGeneration()) return false;
    setSession(data.accessToken, data.user);
    return true;
  } catch {
    clearSession();
    return false;
  } finally {
    refreshInFlight = null;
  }
}

export function refreshSession(): Promise<boolean> {
  refreshInFlight ??= refresh();
  return refreshInFlight;
}
