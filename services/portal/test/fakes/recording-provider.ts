import type { CompleteRequest, Completion } from '../../src/common/ai/provider.js';
import { FakeProvider } from '../../src/common/ai/providers/fake.provider.js';
import { SCRIPTED_ANSWERS } from '../../src/scripted-answers.js';

export class RecordingProvider extends FakeProvider {
  readonly requests: CompleteRequest[] = [];

  constructor() {
    super(SCRIPTED_ANSWERS);
  }

  override async complete(request: CompleteRequest): Promise<Completion> {
    this.requests.push(request);
    return super.complete(request);
  }
}
