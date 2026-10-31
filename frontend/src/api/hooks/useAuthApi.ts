import { useMutation } from '@tanstack/react-query'
import { api, unwrap } from '../client'
import type { Me } from '../types'

export type LoginCredentials = { email: string; password: string }
export type LoginInput = LoginCredentials & { clinicSlug?: string; as?: 'vet' | 'admin' }
export type RegisterInput = {
  clinicSlug: string
  email: string
  password: string
  displayName: string
  phone: string
}
export type SignupInput = {
  clinicName: string
  address: string
  timezone: string
  displayName: string
  email: string
  password: string
}
export type ActivateInput = { token: string; password: string }
export type AuthResult = { accessToken: string; user: Me }

export async function loginRequest(body: LoginInput): Promise<AuthResult> {
  return unwrap(await api.POST('/api/v1/auth/login', { body }))
}

export async function registerRequest(body: RegisterInput): Promise<AuthResult> {
  return unwrap(await api.POST('/api/v1/auth/register', { body }))
}

export async function signupRequest(body: SignupInput): Promise<AuthResult> {
  return unwrap(await api.POST('/api/v1/auth/signup', { body }))
}

export async function activateRequest(body: ActivateInput): Promise<AuthResult> {
  return unwrap(await api.POST('/api/v1/auth/activate', { body }))
}

export async function switchRoleRequest(role: 'vet' | 'admin'): Promise<AuthResult> {
  return unwrap(await api.POST('/api/v1/auth/role', { body: { role } }))
}

export async function logoutRequest(): Promise<void> {
  await api.POST('/api/v1/auth/logout')
}

export function useLoginMutation() {
  return useMutation({ mutationFn: loginRequest })
}

export function useRegisterMutation() {
  return useMutation({ mutationFn: registerRequest })
}
