# 0006. AI behind a provider interface, no agent framework

Date: 2026-10-13

## Status

Accepted. Extended by ADR 0012 (local models) and ADR 0022 (OpenRouter).

## Context

Four features call a language model (owner assistant, booking triage, visit-note structuring and
summaries, admin analytics). Vendors change, prices change, and tests must be deterministic and
free. Agent frameworks hide the control flow the team wants to read.

## Decision

`common/ai/provider.ts` defines `ModelProvider` (`complete`, `embed`, and an optional `rerank`), and
`common/ai/create-provider.ts` defines `createProvider(config)`. Two adapters live in
`common/ai/providers/`: `openai-compatible` (plain `fetch` against any server
speaking the OpenAI chat/embeddings API) and `fake` (offline, deterministic: hashed bag-of-words
embeddings, scripted completions keyed by the `# agent:` header of the prompt). No vendor SDK is
imported anywhere else. Every agent is a plain class with `run(input)`; prompts are markdown files
interpolated with a `{{var}}` helper.

Retrieval (`common/ai/retrieval.ts`) takes `{ ownerId, petId }` as required parameters and reads
through a `RetrievalSources` interface that the assistant service fulfils with repositories, so the
AI layer never imports the domain layer and there is no unscoped retrieval function.

Tests and the e2e stack run with `AI_PROVIDER=fake`; seeding embeds knowledge chunks with the
configured provider, so dev and test databases have usable vectors without a key.

## Consequences

- Swapping vendors is a new adapter plus config; agents and services do not change.
- The fake provider's scripts are part of the contract: e2e tests assert on them.
- The analytics agent's tool loop is a visible loop capped at five tool calls, not a framework
  callback.
