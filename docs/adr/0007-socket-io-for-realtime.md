# 0007. Socket.IO for real-time notifications, push-only

Date: 2026-10-13

## Status

Accepted. Extended by ADR 0024 (read receipts, message events, fan-out across instances).

## Context

Vets should see a booking the moment it is made, and owners should learn about confirmations
and reminders without reloading. The contributors know SignalR; the Node counterpart with the
same shape (rooms ≈ groups, automatic reconnection, WebSocket with long-polling fallback) is
Socket.IO. The inbox itself must keep working without a socket.

## Decision

Socket.IO 4 attached to Fastify's HTTP server (`common/realtime/socket.plugin.ts`). One
namespace, one room per user (`user:{userId}`), JWT access token in the handshake verified by
the same `verifyToken()` the HTTP layer uses. The server emits `notification:new` and
`notification:unread-count`; the client never emits. Every write (mark read, mark all read)
goes through REST, and the client refetches the list and unread count on every `connect`, so
nothing is lost while disconnected.

The service layer talks to a `NotificationPublisher` interface; `SocketIoPublisher` is the
production adapter and `NoopPublisher` serves the jobs CLI and unit tests. Notifications are
persisted first and pushed second; a failed push is logged and never fails the request.

## Consequences

- The gateway routes `/socket.io` to the api (Vite proxies to the dev gateway), so the browser talks
  to one origin and CORS is never configured.
- Several api instances share their sockets through the Socket.IO Postgres adapter, so a push
  from one instance reaches sockets on another (ADR 0024).
- Owner and clinic message threads use the same transport with a `message:new` event
  (ADR 0024).
