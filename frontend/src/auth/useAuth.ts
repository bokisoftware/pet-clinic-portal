import { useSyncExternalStore } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import {
  activateAccount,
  logIn,
  loginWithLink,
  logOut,
  registerOwner,
  signUpClinic,
  startDemo as requestDemo,
  switchDemoRole,
  switchRole as requestRole,
  type ActivateAccountBody,
  type DemoRole,
  type LogInBody,
  type RegisterOwnerBody,
  type SignUpClinicBody,
  type SwitchRoleBody,
} from '../api/generated';
import { resetAiFallback } from '../lib/aiFallback';
import { endSession, getAuthState, setSession, subscribeAuth } from './store';
import type { LoginLinkSentResponse, Session } from '../api/generated';

export type SessionReply = { data: Session };

export type SessionOrEmailedReply = { data: Session | LoginLinkSentResponse };

export function useAuth() {
  const state = useSyncExternalStore(subscribeAuth, getAuthState, getAuthState);
  const queryClient = useQueryClient();

  function start({ data }: SessionReply) {
    queryClient.clear();
    setSession(data.accessToken, data.user);
    return data.user;
  }

  function startedOrEmailed({ data }: SessionOrEmailedReply) {
    return 'accessToken' in data ? start({ data }) : null;
  }

  async function login(input: LogInBody) {
    return start(await logIn({ body: input }));
  }

  async function register(input: RegisterOwnerBody) {
    return startedOrEmailed(await registerOwner({ body: input }));
  }

  async function signup(input: SignUpClinicBody) {
    return startedOrEmailed(await signUpClinic({ body: input }));
  }

  async function activate(input: ActivateAccountBody) {
    return start(await activateAccount({ body: input }));
  }

  async function loginWithToken(token: string) {
    return start(await loginWithLink({ body: { token } }));
  }

  async function switchRole(role: SwitchRoleBody['role']) {
    return start(await requestRole({ body: { role } }));
  }

  async function startDemo(turnstileToken?: string) {
    resetAiFallback();
    return start(await requestDemo({ body: turnstileToken === undefined ? {} : { turnstileToken } }));
  }

  async function switchDemo(role: DemoRole) {
    return start(await switchDemoRole({ body: { role } }));
  }

  async function logout() {
    await logOut({ keepalive: true }).catch(() => undefined);
    endSession();
    queryClient.clear();
  }

  return {
    ...state,
    login,
    loginWithToken,
    register,
    signup,
    activate,
    switchRole,
    startDemo,
    switchDemo,
    logout,
  };
}
