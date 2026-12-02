import './SocketProvider.css';
import { useEffect, useRef } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useAuth } from '../../../auth/useAuth';
import { connectSocket, disconnectSocket } from '../../../realtime/socket';
import type { ReactNode } from 'react';

export type Props = { children: ReactNode };

export function SocketProvider({ children }: Props) {
  const { status, user } = useAuth();
  const userId = user?.id ?? null;
  const queryClient = useQueryClient();
  const previousUserId = useRef<string | null>(null);

  useEffect(() => {
    if (previousUserId.current !== null && previousUserId.current !== userId) queryClient.clear();
    previousUserId.current = userId;
    if (status === 'authenticated') {
      disconnectSocket();
      connectSocket();
    } else if (status === 'anonymous') disconnectSocket();
  }, [status, userId, queryClient]);

  return <div className="socket-provider">{children}</div>;
}
