import { useEffect } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { refreshServerData } from '../api/queryClient';
import { socket } from './socket';

export function useConversationUpdates(): void {
  const queryClient = useQueryClient();
  useEffect(() => {
    const onMessage = () => void refreshServerData(queryClient);
    socket.on('message:new', onMessage);
    return () => {
      socket.off('message:new', onMessage);
    };
  }, [queryClient]);
}
