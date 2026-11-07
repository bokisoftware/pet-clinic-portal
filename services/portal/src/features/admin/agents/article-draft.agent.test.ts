import { describe, expect, it } from 'vitest';
import { RecordingProvider } from '../../../../test/fakes/recording-provider.js';
import { UpstreamError } from '../../../common/http/errors.js';
import { ArticleDraftAgent } from './article-draft.agent.js';

function scripted(text: string): RecordingProvider {
  const provider = new RecordingProvider();
  provider.complete = async (request) => {
    provider.requests.push(request);
    return { text, usage: { inputTokens: 1, outputTokens: 1 } };
  };
  return provider;
}

describe('ArticleDraftAgent', () => {
  it('sends the title and species and removes Markdown the model added anyway', async () => {
    const provider = scripted('## Heading\n\n**Brush** daily.\n\n\n\nSee the vet yearly.');
    const body = await new ArticleDraftAgent(provider).run({ title: 'Cat teeth', species: ['cat'] });
    expect(provider.requests[0]!.system).toContain('Species: cat.');
    expect(provider.requests[0]!.messages[0]!.content).toBe('Cat teeth');
    expect(body).toBe('Heading\n\nBrush daily.\n\nSee the vet yearly.');
  });

  it('treats an empty draft as an upstream failure', async () => {
    await expect(
      new ArticleDraftAgent(scripted(' ')).run({ title: 't', species: [] }),
    ).rejects.toBeInstanceOf(UpstreamError);
  });
});
