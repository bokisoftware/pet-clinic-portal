import { useEffect, useSyncExternalStore } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { refreshSession } from '../api/client'
import {
  loginRequest,
  logoutRequest,
  registerRequest,
  signupRequest,
  type LoginInput,
  type RegisterInput,
  type SignupInput,
} from '../api/hooks/useAuthApi'
import { clearSession, getAuthState, setSession, subscribeAuth } from './store'

let bootstrapped = false

export function useAuthBootstrap(): void {
  useEffect(() => {
    if (bootstrapped) return
    bootstrapped = true
    void refreshSession()
  }, [])
}

export function useAuth() {
  const state = useSyncExternalStore(subscribeAuth, getAuthState, getAuthState)
  const queryClient = useQueryClient()

  async function login(input: LoginInput) {
    const result = await loginRequest(input)
    queryClient.clear()
    setSession(result.accessToken, result.user)
    return result.user
  }

  async function register(input: RegisterInput) {
    const result = await registerRequest(input)
    queryClient.clear()
    setSession(result.accessToken, result.user)
    return result.user
  }

  async function signup(input: SignupInput) {
    const result = await signupRequest(input)
    queryClient.clear()
    setSession(result.accessToken, result.user)
    return result.user
  }

  async function logout() {
    try {
      await logoutRequest()
    } finally {
      clearSession()
      queryClient.clear()
    }
  }

  return { ...state, login, register, signup, logout }
}
