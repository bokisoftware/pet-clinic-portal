import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api, unwrap } from '../client'
import { getAccessToken, setSession } from '../../auth/store'

const OWNER_PROFILE_KEY = ['me'] as const

export type OwnerProfileInput = { displayName?: string; phone?: string }
export type OwnerPasswordInput = { currentPassword: string; newPassword: string }

export function useOwnerProfile() {
  return useQuery({
    queryKey: OWNER_PROFILE_KEY,
    queryFn: async () => unwrap(await api.GET('/api/v1/me')),
  })
}

export function useUpdateOwnerProfile() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (body: OwnerProfileInput) => unwrap(await api.PATCH('/api/v1/me', { body })),
    onSuccess: (me) => {
      queryClient.setQueryData(OWNER_PROFILE_KEY, me)
      const token = getAccessToken()
      if (token) setSession(token, me)
    },
  })
}

export function useChangeOwnerPassword() {
  return useMutation({
    mutationFn: async (body: OwnerPasswordInput) => {
      const result = await api.POST('/api/v1/me/password', { body })
      if (!result.response.ok) unwrap({ error: result.error, response: result.response })
    },
  })
}
