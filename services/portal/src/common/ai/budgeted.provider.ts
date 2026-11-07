import type { RequestContext } from '../http/request-context.js';
import type { CompleteRequest, Completion, EmbedPurpose, ModelProvider } from './provider.js';

export interface AiBudget {
  allow(context: RequestContext | undefined): Promise<boolean>;
  spend(context: RequestContext | undefined): Promise<void>;
}

export class BudgetedProvider implements ModelProvider {
  readonly rerank?: (query: string, documents: string[]) => Promise<number[]>;
  readonly rerankMinScore?: number;

  constructor(
    private readonly real: ModelProvider,
    private readonly fallback: ModelProvider,
    private readonly budget: AiBudget,
    private readonly context: () => RequestContext | undefined,
  ) {
    if (real.rerankMinScore !== undefined) this.rerankMinScore = real.rerankMinScore;
    const rerank = real.rerank?.bind(real);
    if (rerank) this.rerank = rerank;
  }

  get name(): ModelProvider['name'] {
    return this.real.name;
  }

  get retrievalMaxDistance(): number {
    return this.real.retrievalMaxDistance;
  }

  async complete(request: CompleteRequest): Promise<Completion> {
    const provider = await this.pick();
    const completion = await provider.complete(request);
    return provider === this.fallback ? { ...completion, fallback: true } : completion;
  }

  embed(texts: string[], purpose: EmbedPurpose): Promise<number[][]> {
    return this.real.embed(texts, purpose);
  }

  private async pick(): Promise<ModelProvider> {
    const context = this.context();
    if (!(await this.budget.allow(context))) {
      if (context) context.aiFallback = true;
      return this.fallback;
    }
    await this.budget.spend(context);
    return this.real;
  }
}
