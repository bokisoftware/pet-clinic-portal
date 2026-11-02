import { useEffect, useSyncExternalStore } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { refreshSession } from '../api/client';
import {
  activateRequest,
  loginRequest,
  logoutRequest,
  registerRequest,
  signupRequest,
  switchRoleRequest,
  type ActivateInput,
  type AuthResult,
  type LoginInput,
  type RegisterInput,
  type SignupInput,
} from '../api/hooks/useAuthApi';
import { startDemoRequest, switchDemoRequest, type DemoRole } from '../api/hooks/useDemo';
import { resetAiFallback } from '../lib/aiFallback';
import { endSession, getAuthState, setSession, subscribeAuth } from './store';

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

  function start(result: AuthResult) {
    queryClient.clear();
    setSession(result.accessToken, result.user);
    return result.user;
  }

  async function login(input: LoginInput) {
    return start(await loginRequest(input));
  }

  async function register(input: RegisterInput) {
    return start(await registerRequest(input));
  }

  async function signup(input: SignupInput) {
    return start(await signupRequest(input));
  }

  async function activate(input: ActivateInput) {
    return start(await activateRequest(input));
  }

  async function switchRole(role: 'vet' | 'admin') {
    return start(await switchRoleRequest(role));
  }

  async function startDemo(turnstileToken?: string) {
    resetAiFallback();
    return start(await startDemoRequest(turnstileToken));
  }

  async function switchDemo(role: DemoRole) {
    return start(await switchDemoRequest(role));
  }

  async function logout() {
    await logoutRequest().catch(() => undefined);
    endSession();
    queryClient.clear();
  }

  return { ...state, login, register, signup, activate, switchRole, startDemo, switchDemo, logout };
}
