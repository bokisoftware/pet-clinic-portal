import { completeText } from '../../../common/ai/agent-call.js';
import type { ModelProvider } from '../../../common/ai/provider.js';

export type ArticleDraftInput = { title: string; species: string[] };

const ARTICLE_DRAFT_MAX_TOKENS = 2000;

export class ArticleDraftAgent {
  constructor(private readonly provider: ModelProvider) {}

  run(input: ArticleDraftInput): Promise<string> {
    return completeText(
      this.provider,
      {
        prompt: new URL('./article-draft.md', import.meta.url),
        vars: { species: input.species.length > 0 ? input.species.join(', ') : 'all species' },
        message: input.title,
        maxTokens: ARTICLE_DRAFT_MAX_TOKENS,
      },
      'article draft',
    );
  }
}
