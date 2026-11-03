import { useEffect } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { campaignsApi, unwrapCampaigns, type MailboxItem } from '../campaigns';

export const MAILBOX_KEY = ['mailbox'] as const;
export const MAIL_POLL_MS = 30_000;

export function useMailbox(enabled: boolean) {
  return useQuery({
    queryKey: [...MAILBOX_KEY, 'list'],
    enabled,
    retry: false,
    refetchInterval: MAIL_POLL_MS,
    queryFn: async () => unwrapCampaigns(await campaignsApi.GET('/api/campaigns/v1/mailbox')).items,
  });
}

export function useUnreadMail(enabled: boolean): number {
  const mailbox = useMailbox(enabled);
  return mailbox.data?.filter((item) => !item.read).length ?? 0;
}

export function useMailMessage(id: string | undefined) {
  const queryClient = useQueryClient();
  const query = useQuery({
    queryKey: [...MAILBOX_KEY, 'message', id],
    enabled: id !== undefined,
    staleTime: Infinity,
    queryFn: async () =>
      unwrapCampaigns(
        await campaignsApi.GET('/api/campaigns/v1/mailbox/{id}', { params: { path: { id: id ?? '' } } }),
      ),
  });
  const openedId = query.data?.id;
  useEffect(() => {
    if (openedId === undefined) return;
    queryClient.setQueryData<MailboxItem[]>([...MAILBOX_KEY, 'list'], (items) =>
      items?.map((item) => (item.id === openedId ? { ...item, read: true } : item)),
    );
  }, [openedId, queryClient]);
  return query;
}
