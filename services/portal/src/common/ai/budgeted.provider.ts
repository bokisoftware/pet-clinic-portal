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
    if (real.rerank)
      this.rerank = async (query, documents) => {
        const provider = await this.pick();
        return provider.rerank ? provider.rerank(query, documents) : documents.map(() => 0);
      };
  }

  get name(): ModelProvider['name'] {
    return this.real.name;
  }

  get retrievalMaxDistance(): number {
    return this.real.retrievalMaxDistance;
  }

  async complete(request: CompleteRequest): Promise<Completion> {
    return (await this.pick()).complete(request);
  }

  async embed(texts: string[], purpose: EmbedPurpose): Promise<number[][]> {
    return (await this.pick()).embed(texts, purpose);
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
