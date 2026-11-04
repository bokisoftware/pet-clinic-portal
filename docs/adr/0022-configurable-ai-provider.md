# 0022. Configurable AI provider: local models or OpenRouter

Date: 2026-11-01

## Status

Accepted. Amends ADR 0012 (local models only), which still holds for development.

## Context

A machine without a 16 GB GPU cannot run the local llama.cpp models, so the stack needs a hosted
option for the public demo. Development keeps running the local models; tests keep the fake
provider.

## Decision

- `AI_PROVIDER` is `fake`, `openai-compatible` (local llama.cpp) or `openrouter`. The root `.env`
  holds `AI=openrouter` and `OPENROUTER_API_KEY`; `make` then adds `docker-compose.openrouter.yml`,
  which switches the api, the seed job and insights. The key never goes into git; `.env.example`
  lists the variables.
- OpenRouter chat: `openai/gpt-oss-120b` (the same family as the local gpt-oss-20b), with
  `provider: { data_collection: "deny", zdr: true, sort: "throughput" }` so only providers that
  neither store nor train on prompts are used.
- Embeddings: `openai/text-embedding-3-small` with `dimensions: 768`, the size the vector column
  already has, so no migration is needed; switching provider needs `make reindex-knowledge` (a reset
  re-embeds anyway). No query or document prefixes.
- OpenRouter has no rerank models, so retrieval falls back to vector distance alone with a
  provider-specific threshold (`OPENROUTER_RETRIEVAL_MAX_DISTANCE`, 0.65, measured: the nearest
  correct article sat at 0.62 and the nearest wrong one at 0.66).
- Every chat, embedding and rerank call reports tokens and, from OpenRouter, the cost in dollars;
  the api adds them up per day, provider and kind in `ai_usage`. The AI budgets build on this.

## Consequences

- Retrieval eval on OpenRouter: 16 cases, hit@1 1.000, MRR 1.000.
- Prompts leave the machine when OpenRouter is chosen; the privacy notice says so.
