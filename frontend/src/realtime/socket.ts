import { io, type Socket } from 'socket.io-client'
import { refreshSession } from '../api/client'
import { getAccessToken } from '../auth/store'

// socket.io-client singleton (section 12.7). Connected after login, disconnected on logout.
// auth is a function so every (re)connect carries the current access token.

export const socket: Socket = io({
  path: '/socket.io',
  autoConnect: false,
  auth: (cb) => cb({ token: getAccessToken() ?? '' }),
})

let refreshing = false

socket.on('connect_error', (err) => {
  // Expired token: refresh via REST once, then reconnect with the new token.
  if (/unauthori|token/i.test(err.message) && !refreshing && getAccessToken()) {
    refreshing = true
    void refreshSession().then((ok) => {
      refreshing = false
      if (ok) socket.connect()
    })
  }
})

export function connectSocket(): void {
  if (!socket.connected) socket.connect()
}

export function disconnectSocket(): void {
  if (socket.connected || socket.active) socket.disconnect()
}
