import { UpstreamError } from '../../../common/http/errors.js';
import { toPlainText } from '../../../common/ai/plain-text.js';
import { interpolate, loadPrompt } from '../../../common/ai/prompt.js';
import type { ModelProvider } from '../../../common/ai/provider.js';

export type ArticleDraftInput = { title: string; species: string[] };

export class ArticleDraftAgent {
  constructor(private readonly provider: ModelProvider) {}

  async run(input: ArticleDraftInput): Promise<string> {
    const system = interpolate(loadPrompt(new URL('./article-draft.md', import.meta.url)), {
      species: input.species.length > 0 ? input.species.join(', ') : 'all species',
    });
    const completion = await this.provider.complete({
      system,
      messages: [{ role: 'user', content: input.title }],
      maxTokens: 2000,
    });
    const body = toPlainText(completion.text);
    if (!body) throw new UpstreamError('The model returned an empty draft');
    return body;
  }
}
