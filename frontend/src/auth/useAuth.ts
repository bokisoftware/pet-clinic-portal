import { useEffect, useSyncExternalStore } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { refreshSession } from '../api/refreshSession';
import {
  activateAccount,
  logIn,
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
} from '../api/generated/portal';
import { resetAiFallback } from '../lib/aiFallback';
import { endSession, getAuthState, setSession, subscribeAuth } from './store';
import type { SessionReply } from './useAuth.types';

let bootstrapped = false;

export function useAuthBootstrap(): void {
  useEffect(() => {
    if (bootstrapped) return;
    bootstrapped = true;
    void refreshSession();
  }, []);
}

export function useAuth() {
  const state = useSyncExternalStore(subscribeAuth, getAuthState, getAuthState);
  const queryClient = useQueryClient();

  function start({ data }: SessionReply) {
    queryClient.clear();
    setSession(data.accessToken, data.user);
    return data.user;
  }

  async function login(input: LogInBody) {
    return start(await logIn({ body: input }));
  }

  async function register(input: RegisterOwnerBody) {
    return start(await registerOwner({ body: input }));
  }

  async function signup(input: SignUpClinicBody) {
    return start(await signUpClinic({ body: input }));
  }

  async function activate(input: ActivateAccountBody) {
    return start(await activateAccount({ body: input }));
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

  return { ...state, login, register, signup, activate, switchRole, startDemo, switchDemo, logout };
}
