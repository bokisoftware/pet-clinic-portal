import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  campaignsApi,
  ensureOk,
  unwrapCampaigns,
  type AudienceFilter,
  type Campaign,
  type CampaignStatus,
  type CreateCampaignInput,
  type UpdateCampaignInput,
} from '../campaigns';
import { api, unwrap } from '../client';

export const CAMPAIGNS_KEY = ['campaigns'] as const;

const LIVE_STATS_MS = 15_000;

export function useCampaigns(
  filter: { clinicId?: string | undefined; status?: CampaignStatus | undefined },
  enabled = true,
) {
  return useQuery({
    queryKey: [...CAMPAIGNS_KEY, 'list', filter],
    enabled,
    placeholderData: keepPreviousData,
    queryFn: async () =>
      unwrapCampaigns(
        await campaignsApi.GET('/api/campaigns/v1/campaigns', {
          params: {
            query: {
              ...(filter.clinicId ? { clinicId: filter.clinicId } : {}),
              ...(filter.status ? { status: filter.status } : {}),
            },
          },
        }),
      ).items,
  });
}

export function useCampaign(id: string | undefined) {
  return useQuery({
    queryKey: [...CAMPAIGNS_KEY, 'detail', id],
    enabled: id !== undefined,
    queryFn: async () =>
      unwrapCampaigns(
        await campaignsApi.GET('/api/campaigns/v1/campaigns/{id}', { params: { path: { id: id ?? '' } } }),
      ),
  });
}

export function useCampaignStats(id: string | undefined, live: boolean) {
  return useQuery({
    queryKey: [...CAMPAIGNS_KEY, 'stats', id],
    enabled: id !== undefined,
    refetchInterval: live ? LIVE_STATS_MS : false,
    queryFn: async () =>
      unwrapCampaigns(
        await campaignsApi.GET('/api/campaigns/v1/campaigns/{id}/stats', {
          params: { path: { id: id ?? '' } },
        }),
      ),
  });
}

export function useAudiencePreview(id: string | undefined, audienceKey: string, enabled: boolean) {
  return useQuery({
    queryKey: [...CAMPAIGNS_KEY, 'preview', id, audienceKey],
    enabled: enabled && id !== undefined,
    placeholderData: keepPreviousData,
    queryFn: async () =>
      unwrapCampaigns(
        await campaignsApi.POST('/api/campaigns/v1/campaigns/{id}/audience-preview', {
          params: { path: { id: id ?? '' } },
        }),
      ),
  });
}

export function useAudiencePreviewFor(
  clinicId: string,
  audience: AudienceFilter,
  audienceKey: string,
  enabled: boolean,
) {
  return useQuery({
    queryKey: [...CAMPAIGNS_KEY, 'preview', 'new', clinicId, audienceKey],
    enabled: enabled && clinicId !== '',
    placeholderData: keepPreviousData,
    queryFn: async () =>
      unwrapCampaigns(
        await campaignsApi.POST('/api/campaigns/v1/audience-preview', { body: { clinicId, audience } }),
      ),
  });
}

function useCampaignCommand<TVars>(command: (vars: TVars) => Promise<Campaign>) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: command,
    onSuccess: (campaign) => {
      queryClient.setQueryData([...CAMPAIGNS_KEY, 'detail', campaign.id], campaign);
      return queryClient.invalidateQueries({
        queryKey: CAMPAIGNS_KEY,
        predicate: (query) => query.queryKey[1] === 'list' || query.queryKey[1] === 'stats',
      });
    },
  });
}

export function useCreateCampaign() {
  return useCampaignCommand(async (body: CreateCampaignInput) =>
    unwrapCampaigns(await campaignsApi.POST('/api/campaigns/v1/campaigns', { body })),
  );
}

export function useUpdateCampaign() {
  return useCampaignCommand(async ({ id, body }: { id: string; body: UpdateCampaignInput }) =>
    unwrapCampaigns(
      await campaignsApi.PATCH('/api/campaigns/v1/campaigns/{id}', { params: { path: { id } }, body }),
    ),
  );
}

export function useCancelCampaign() {
  return useCampaignCommand(async (id: string) =>
    unwrapCampaigns(
      await campaignsApi.DELETE('/api/campaigns/v1/campaigns/{id}', { params: { path: { id } } }),
    ),
  );
}

export function useSendCampaign() {
  return useCampaignCommand(async ({ id, scheduledAt }: { id: string; scheduledAt: string | null }) =>
    unwrapCampaigns(
      await campaignsApi.POST('/api/campaigns/v1/campaigns/{id}/send', {
        params: { path: { id } },
        body: { scheduledAt },
      }),
    ),
  );
}

export function useTestCampaign() {
  return useMutation({
    mutationFn: async (id: string) =>
      unwrapCampaigns(
        await campaignsApi.POST('/api/campaigns/v1/campaigns/{id}/test', { params: { path: { id } } }),
      ),
  });
}

export function useCampaignDraft() {
  return useMutation({
    mutationFn: async (body: { clinicId: string; goal: string }) =>
      unwrap(await api.POST('/api/v1/campaigns/draft', { body })),
  });
}

export async function recordDeliveryClick(deliveryId: string, link: string): Promise<void> {
  ensureOk(
    await campaignsApi.POST('/api/campaigns/v1/deliveries/{id}/click', {
      params: { path: { id: deliveryId } },
      body: { link },
    }),
  );
}
