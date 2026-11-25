# 0023. Sandboxed public demo

Date: 2026-11-01

## Status

Accepted, with one amendment: the demo is optional and sign-up stays on.

## Context

The public demo must let a stranger use every feature, as a vet and as a pet owner, without seeing
anyone else's changes, without signing up, and without running up an AI bill. The demo runs on one
small machine.

## Decision

- **A pool of sandbox clinics.** `tools/seedgen` generates 10 identical small clinics (a manager
  vet, a second vet, seven owners, 13 pets, a year of history) next to the four larger showcase
  clinics. Each one is seeded so every feature has something to show on the first click: an overdue
  vaccination, a weight anomaly, a recent visit with an unpaid invoice, a likely no-show tomorrow, a
  pending booking request, an unread thread, and a sample referral letter for records import.
  Sandbox dates shift by whole days to today (the big clinics shift by whole weeks to keep their
  weekdays), so "tomorrow" is always tomorrow.
- **Sandboxes go through the normal seed.** Database triggers write their appointments and records
  to the outbox like any other, so billing and insights build their own data for them. Nothing is
  copied between services at runtime.
- **Leasing.** `POST /demo/start` picks the least recently used free sandbox with
  `SELECT … FOR UPDATE SKIP LOCKED`, so two visitors never get the same clinic and nobody waits on a
  lock, and leases it for two hours. Any request slides the lease (checked at most once a minute
  per session). The demo session id travels in the access and refresh tokens; the api refuses a
  token whose lease has ended. Access tokens live 15 minutes in demo mode, shorter than the lease,
  so billing, insights and documents, which only check the token, cannot be reached through an old
  token once a sandbox has a new visitor. With every sandbox leased the visitor sees "the demo is
  busy".
- **One click between roles.** `POST /demo/switch` issues tokens for the sandbox's vet, its pet
  owner or its manager acting as admin within the same demo session. A demo admin token carries the
  sandbox `clinicId` and the `demo` claim, and every admin read and action is scoped to that clinic
  in the api, billing, campaigns, insights and documents: lists hold only it, a request naming
  another clinic gets 404, and platform-wide changes (clinics, administrators, the shared knowledge
  base) are refused. Real admins have no `demo` claim and keep platform-wide access.
- **A released sandbox stays out of the pool** until access tokens from that visit have expired
  (`DEMO_RELEASE_HOLD_MS`, by default the access-token lifetime plus a minute), and its sockets are
  dropped, so an old token cannot reach the next visitor's data.
- **Demo mode** (`DEMO_MODE=true`) adds "Open the demo" to the login and sign-up pages as the
  quickest way in; sign-up and password login stay available. Sandbox users get a random password
  at every seed, so a sandbox is reached only through a lease. A guard blocks password and role
  changes, clinic creation and deactivation, staff deactivation, manager changes, administrator
  changes and knowledge base saves for demo sessions.
- **Abuse and cost.** Cloudflare Turnstile on the start button when keys are set. IPs are never
  stored: the address (`CF-Connecting-IP` behind Cloudflare, IPv6 grouped by /64) is hashed with a
  salt and only limits sessions per hour and AI calls per day. AI calls are budgeted per session,
  per network per day and globally per day (calls and dollars, from `ai_usage`); when a budget is
  spent the request is answered by the fake provider and flagged with `x-ai-fallback`, and the
  banner says so.
- **Reset.** `make demo-reset` empties Mailpit, rebuilds everything the same way `make reset` does
  and serves again; it is the nightly reset at 03:00 UTC that the demo pages describe, and its help
  text gives the cron line. During the day a returned sandbox is handed on as it is; with 10
  sandboxes and least recently used first, that happens only after 10 sessions.

## Consequences

- Sandbox isolation rests on the existing tenancy checks (every query is scoped by the clinic in the
  token); the demo integration tests prove two leased sandboxes cannot read each other.
- Sandboxes are reset only by the nightly full reset, which needs no reset event in billing,
  insights and documents.
- Records import runs in insights on the same OpenRouter key and outside the api's budgets; the PDF's
  pages and the prompt length are capped.
