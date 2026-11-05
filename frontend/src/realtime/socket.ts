import { io, type Socket } from 'socket.io-client';
import { refreshSession } from '../api/refreshSession';
import { getAccessToken } from '../auth/store';

export const socket: Socket = io({
  path: '/socket.io',
  autoConnect: false,
  auth: (cb) => cb({ token: getAccessToken() ?? '' }),
});

let refreshing = false;

socket.on('connect_error', (err) => {
  if (/unauthori|token/i.test(err.message) && !refreshing && getAccessToken()) {
    refreshing = true;
    void refreshSession().then((ok) => {
      refreshing = false;
      if (ok) socket.connect();
    });
  }
});

export function connectSocket(): void {
  if (!socket.connected) socket.connect();
}

export function disconnectSocket(): void {
  if (socket.connected || socket.active) socket.disconnect();
}
