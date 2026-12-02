import { HttpResponse } from 'msw';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { clearSession, getAuthState, setSession } from '../auth/store';
import { vetUser } from '../testing/fixtures';
import { server } from '../testing/msw';
import { connectSocket, disconnectSocket, socket } from './socket';
import { handleRefreshSession } from '../api/generated/msw.gen';

export type SocketWithAuth = { auth: (cb: (data: object) => void) => void };

function failConnect(message: string) {
  for (const listener of socket.listeners('connect_error')) listener(new Error(message));
}

describe('socket', () => {
  beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
  afterEach(() => {
    server.resetHandlers();
    vi.restoreAllMocks();
    socket.connected = false;
    clearSession();
  });
  afterAll(() => server.close());

  it('does not connect on import and authenticates with the current access token', () => {
    expect(socket.connected).toBe(false);
    setSession('tok-9', vetUser);
    const auth = (socket as unknown as SocketWithAuth).auth;
    const seen: object[] = [];
    auth((data) => seen.push(data));
    clearSession();
    auth((data) => seen.push(data));
    expect(seen).toEqual([{ token: 'tok-9' }, { token: '' }]);
  });

  it('connects only when not already connected', () => {
    const connect = vi.spyOn(socket, 'connect').mockReturnValue(socket);
    connectSocket();
    expect(connect).toHaveBeenCalledTimes(1);
    socket.connected = true;
    connectSocket();
    expect(connect).toHaveBeenCalledTimes(1);
  });

  it('disconnects only a connected or reconnecting socket', () => {
    const disconnect = vi.spyOn(socket, 'disconnect').mockReturnValue(socket);
    const active = vi.spyOn(socket, 'active', 'get').mockReturnValue(false);
    disconnectSocket();
    expect(disconnect).not.toHaveBeenCalled();
    active.mockReturnValue(true);
    disconnectSocket();
    expect(disconnect).toHaveBeenCalledTimes(1);
    active.mockReturnValue(false);
    socket.connected = true;
    disconnectSocket();
    expect(disconnect).toHaveBeenCalledTimes(2);
  });

  it('refreshes an expired token once and reconnects', async () => {
    const connect = vi.spyOn(socket, 'connect').mockReturnValue(socket);
    let refreshes = 0;
    server.use(
      handleRefreshSession(() => {
        refreshes += 1;
        return HttpResponse.json({ accessToken: 'renewed', user: vetUser });
      }),
    );
    setSession('expired', vetUser);
    failConnect('Unauthorized');
    failConnect('invalid token');
    await vi.waitFor(() => expect(connect).toHaveBeenCalledTimes(1));
    expect(refreshes).toBe(1);
    expect(getAuthState().accessToken).toBe('renewed');
  });

  it('stays disconnected when the refresh fails', async () => {
    const connect = vi.spyOn(socket, 'connect').mockReturnValue(socket);
    let refreshes = 0;
    server.use(
      handleRefreshSession(() => {
        refreshes += 1;
        return HttpResponse.json({}, { status: 401 });
      }),
    );
    setSession('expired', vetUser);
    failConnect('token expired');
    await vi.waitFor(() => expect(getAuthState().status).toBe('anonymous'));
    expect(refreshes).toBe(1);
    expect(connect).not.toHaveBeenCalled();
  });

  it('ignores unrelated errors and errors while signed out', () => {
    let refreshes = 0;
    server.use(
      handleRefreshSession(() => {
        refreshes += 1;
        return HttpResponse.json({}, { status: 401 });
      }),
    );
    setSession('tok', vetUser);
    failConnect('xhr poll error');
    clearSession();
    failConnect('Unauthorized');
    expect(refreshes).toBe(0);
  });
});
