# AI layer

## AI Layer (`common/ai/`)

### provider.ts

```ts
export interface ModelProvider {
  readonly name: 'fake' | 'openai-compatible' | 'openrouter'
  readonly retrievalMaxDistance: number
  readonly rerankMinScore?: number
  complete(request: { system; messages; tools?; json?; maxTokens?; timeoutMs? }): Promise<Completion>
  embed(texts: string[], purpose: 'query' | 'document'): Promise<number[][]>
  rerank?(query: string, documents: string[]): Promise<number[]>
}
```

`Completion` carries `text`, optional `toolCalls`, optional parsed `json`, and `usage`. `create-provider.ts` picks the adapter from `AI_PROVIDER`:

- **openai-compatible**: local models in Docker (`llm`, `embed`, `rerank` containers) or any OpenAI-compatible server. Sends `reasoning_effort`, constrains JSON with `json_schema`, retries a truncated answer once with double the budget, sends assistant `tool_calls` back, aborts after `AI_TIMEOUT_MS`, prefixes embeddings for nomic-embed-text, and re-scores retrieval hits with the reranker.
- **openrouter**: OpenRouter with privacy routing, 768-dimension embeddings and no reranker; usage and cost are recorded per day in `ai_usage`.
- **fake**: deterministic and offline. `embed` returns a vector derived from a hash of the text; `complete` returns scripted output per agent (for example the assistant answers `Scripted answer for: <question>` and suggests booking when the question contains "book"; triage marks reasons with "blood" or "breath" urgent). Used in all tests and in the e2e stacks.

In demo mode `BudgetedProvider` wraps the configured provider and answers from the fake one when a budget is spent.

### Agents

Each agent in `agents/` is a plain class taking `ModelProvider` in its constructor, with a prompt in `prompts/` and a TypeBox schema for its JSON output: assistant, triage, records (structure and summarize), analytics (with `tools/analytics.tools.ts`), reply, quick replies, inbox triage, synopsis, visit prep, home care, record explain, article draft, dashboard insights, briefing and campaign draft. No framework.

### retrieval.ts

`retrieve(provider, sources, { ownerId, petId, question, limit })` embeds the question, searches the knowledge chunks of the pet's clinic and global ones for the pet's species, re-ranks up to 12 candidates when a reranker is configured (otherwise filters by `retrievalMaxDistance`), and loads the pet's 20 most recent records. An embedding or rerank failure falls back instead of failing the request.

### Prompts and chunking
Prompts are Markdown files in `prompts/`, interpolated with a small `{{var}}` helper. Articles are chunked at about 200 tokens on paragraph boundaries in `embeddings.ts`; `make reindex-knowledge` re-embeds every article with the configured model.
