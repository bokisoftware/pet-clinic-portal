import { act, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { clearSession, setSession } from '../../../auth/store';
import { socket } from '../../../realtime/socket';
import { ownerUser, vetUser } from '../../../test-utils/fixtures';
import { createTestQueryClient } from '../../../test-utils/router.helpers';
import { TestProviders } from '../../../test-utils/router';
import { SocketProvider } from './SocketProvider';

describe('SocketProvider', () => {
  let connect: ReturnType<typeof vi.spyOn>;
  let disconnect: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    connect = vi.spyOn(socket, 'connect').mockReturnValue(socket);
    disconnect = vi.spyOn(socket, 'disconnect').mockReturnValue(socket);
    vi.spyOn(socket, 'active', 'get').mockReturnValue(true);
  });
  afterEach(() => {
    vi.restoreAllMocks();
    clearSession();
  });

  function renderProvider() {
    const queryClient = createTestQueryClient();
    queryClient.setQueryData(['pets'], ['cached']);
    render(
      <TestProviders queryClient={queryClient}>
        <SocketProvider>
          <p>child</p>
        </SocketProvider>
      </TestProviders>,
    );
    return queryClient;
  }

  it('connects a fresh socket for a signed-in user and renders its children', () => {
    setSession('tok', vetUser);
    renderProvider();
    expect(screen.getByText('child')).toBeInTheDocument();
    expect(disconnect).toHaveBeenCalledTimes(1);
    expect(connect).toHaveBeenCalledTimes(1);
  });

  it('disconnects and drops cached data on logout', () => {
    setSession('tok', vetUser);
    const queryClient = renderProvider();
    act(() => clearSession());
    expect(disconnect).toHaveBeenCalledTimes(2);
    expect(queryClient.getQueryData(['pets'])).toBeUndefined();
  });

  it('clears cached data when a different user signs in', () => {
    setSession('tok', vetUser);
    const queryClient = renderProvider();
    expect(queryClient.getQueryData(['pets'])).toEqual(['cached']);
    act(() => setSession('tok2', ownerUser));
    expect(queryClient.getQueryData(['pets'])).toBeUndefined();
    expect(connect).toHaveBeenCalledTimes(2);
  });
});
