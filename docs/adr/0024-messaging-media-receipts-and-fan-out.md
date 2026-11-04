# 0024. Message photos, read receipts and real-time fan-out

Date: 2026-11-01

## Status

Accepted. Extends ADR 0007 (socket.io for real-time). Changed 2026-11-04: fan-out across instances is on (below).

## Context

Owners send photos of a sore ear or a rash; both sides want to know a message was read. Messages
should reach notifications and telemetry the same way other domain events do. The api runs as one
instance today, but the demo and Kubernetes manifests can run more.

## Decision

- **Photos.** `POST /conversations/{id}/images` accepts JPEG, PNG, WebP or AVIF up to 5 MB, checks
  the magic bytes, then re-encodes with sharp to WebP at most 1600 px on the long edge. Re-encoding
  drops EXIF, so a phone photo never carries its GPS position into the clinic. The image lives in
  `message_attachments` in Postgres, like pet photos (ADR 0011), and is served only through the
  conversation's own access checks, so a nightly reset deletes it with its sandbox.
- **Read receipts.** The existing per-user read markers are enough: a thread returns
  `otherReadAt`, the latest read time of the other side (any vet for the owner, the owner for the
  clinic). Marking a thread read pushes `message:new` to both sides so "Seen" appears live.
- **Events.** A database trigger writes `petportal.message.sent.v1` to the outbox in the same
  transaction as the message, on topic `petportal.messages`, keyed by conversation. It carries ids,
  who wrote it (clinic or owner) and the length, never the text.
- **Fan-out across api instances.** Sockets are held in memory by the instance a browser is
  connected to, so an event raised on instance A would miss a browser on instance B. When more than
  one api instance runs, add the socket.io Postgres adapter (`@socket.io/postgres-adapter`), which
  relays emits between instances with `LISTEN/NOTIFY` on the database every instance already uses.
  Kafka was considered: a `petportal.messages` consumer per instance would work, but every instance
  would need its own consumer group to see every message, and the delivery path would depend on the
  broker for something that must feel instant. Postgres adds no new moving part. Until then the
  deployment runs one api instance.

## Consequences

- Photos add sharp, a native dependency, to the api image.
- Payloads over `NOTIFY` are limited to 8 KB; socket events carry only ids, so they fit.

## Changed (2026-11-04)

Two api instances now run at once on one database: the production build (`make serve`) and the dev
app (`make up`, services `api-dev` and `web-dev`). The socket.io Postgres adapter
(`@socket.io/postgres-adapter`, MIT) is therefore on in the server (`buildApp({ realtimeFanout:
true })` in `src/server.ts`): every emit is relayed to the other instances over `LISTEN/NOTIFY`, and
payloads above Postgres's notification limit go through the `socket_io_attachments` table
(migration 0027). It uses its own pool of two connections. Tests build the app without it, except
`test/integration/realtime-fanout.test.ts`, which connects a browser socket to one instance and
emits from another.
