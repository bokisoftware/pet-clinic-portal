# 0012. The AI features run on local models in Docker

Date: 2026-10-31

## Status

Accepted. Extends 0006. Amended by ADR 0022: OpenRouter can replace the local models; they
still run in development.

## Context

Every AI feature ran on the offline fake provider. The machine this runs on has an RTX A4000
(16 GB) and the models are already downloaded for another project. Pet owners' questions and
visit notes are health records; they should not leave the machine.

## Decision

Three llama.cpp server containers (`ghcr.io/ggml-org/llama.cpp:server-cuda-b9935`, profile `ai`)
read the models from `MODELS_DIR`:

| Service | Model | Runs on | Used for |
|---|---|---|---|
| `llm` | gpt-oss-20b MXFP4, 32K context, 4 slots | GPU, about 13 GB | chat, tools, JSON answers |
| `embed` | nomic-embed-text v1.5, 768 dimensions | CPU | knowledge retrieval |
| `rerank` | bge-reranker-v2-m3 | GPU, about 1 GB | re-scoring retrieved chunks |

`make up` starts them with the stack, and `make ai-down` stops them to free the GPU. The API talks to them through the
existing `openai-compatible` adapter, which now:

- sends `reasoning_effort` (low by default) so gpt-oss does not spend the answer budget thinking;
- constrains JSON answers with `response_format: json_schema`;
- retries once with twice the token budget when an answer is cut off or empty, then fails;
- sends assistant tool calls back as `tool_calls`, which multi-step analytics needs;
- aborts every call after `AI_TIMEOUT_MS`;
- prefixes embeddings with nomic's `search_query:` / `search_document:`.

Retrieval fetches twelve chunks by vector distance and keeps those the reranker scores at
`AI_RERANK_MIN_SCORE` (-6) or better. If the reranker is down it falls back to a distance cutoff of
`AI_RETRIEVAL_MAX_DISTANCE` (0.4). Both thresholds were measured on the seeded articles with six
owner questions: the right article ranked first for all six after reranking, and unrelated
articles scored -6.6 or lower. Without the reranker, a grapes question sat at the same distance from the
poisons, vomiting and rabbit gut articles.

The model is bad at date arithmetic: it called a 7-day course from two weeks ago current and a
vaccine due in five days overdue. Records therefore reach it with "14 days ago" and "due in 5 days"
already computed (`common/ai/record-facts.ts`), and it is told to use those words.

Tests, CI and the e2e stack keep `AI_PROVIDER=fake`.

## Consequences

- Knowledge vectors are 768 wide (migration 0003). Changing the embedding model means changing
  `EMBEDDING_DIMENSIONS`, a migration, and `make reindex-knowledge`.
- The GPU is shared with anything else on the machine. With the models up, about 2 GB of VRAM is
  left; `make ai-down` before starting another large model.
- Answers take one to four seconds. Triage runs inside the booking request with an eight-second
  deadline and is skipped, not failed, when the model is slow or down. Every other AI feature
  shows a retryable error in place.
