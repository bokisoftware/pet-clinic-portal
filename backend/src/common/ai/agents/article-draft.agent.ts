import { UpstreamError } from '../../errors.js'
import { interpolate, loadPrompt } from '../prompt.js'
import type { ModelProvider } from '../provider.js'

export type ArticleDraftInput = { title: string; species: string[] }

export class ArticleDraftAgent {
  constructor(private readonly provider: ModelProvider) {}

  async run(input: ArticleDraftInput): Promise<string> {
    const system = interpolate(loadPrompt('article-draft'), {
      species: input.species.length > 0 ? input.species.join(', ') : 'all species',
    })
    const completion = await this.provider.complete({
      system,
      messages: [{ role: 'user', content: input.title }],
      maxTokens: 2000,
    })
    const body = completion.text
      .split(/\n\s*\n/)
      .map((paragraph) =>
        paragraph
          .replace(/^#+\s*/, '')
          .replace(/\*\*/g, '')
          .trim(),
      )
      .filter(Boolean)
      .join('\n\n')
    if (!body) throw new UpstreamError('The model returned an empty draft')
    return body
  }
}
