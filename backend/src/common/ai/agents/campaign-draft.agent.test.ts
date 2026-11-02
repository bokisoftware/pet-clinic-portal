import { describe, expect, it } from 'vitest';
import { UpstreamError } from '../../errors.js';
import { FakeProvider } from '../providers/fake.provider.js';
import {
  CampaignDraftAgent,
  cleanDraft,
  MAX_BODY_CHARS,
  MAX_NAME_CHARS,
  type CampaignDraftInput,
} from './campaign-draft.agent.js';

const paths = [
  { label: 'Book a visit', path: '/portal/north-paws/appointments/new' },
  { label: 'Pets', path: '/portal/north-paws/pets' },
  { label: 'Invoices', path: '/portal/north-paws/invoices' },
];

const input: CampaignDraftInput = {
  clinicName: 'North Paws Veterinary Clinic',
  goal: 'remind owners whose vaccination is due',
  paths,
};

function scripted(json: unknown): FakeProvider {
  const provider = new FakeProvider();
  provider.complete = async () => ({
    text: JSON.stringify(json),
    json,
    usage: { inputTokens: 1, outputTokens: 1 },
  });
  return provider;
}

describe('CampaignDraftAgent', () => {
  it('gives the model the clinic, the goal and the paths, and returns the scripted vaccination draft', async () => {
    const provider = new FakeProvider();
    const draft = await new CampaignDraftAgent(provider).run(input);
    const request = provider.requests[0]!;
    expect(request.system).toContain('# agent: campaign-draft');
    expect(request.system).toContain('North Paws Veterinary Clinic');
    expect(request.messages[0]!.content).toContain('/portal/north-paws/invoices');
    expect(draft).toEqual({
      name: 'Vaccination reminder',
      subject: 'Time for a vaccination check',
      body: expect.stringContaining('\n\n'),
      ctaLabel: 'Book a visit',
      ctaPath: '/portal/north-paws/appointments/new',
    });
  });

  it('answers other goals with the pets page', async () => {
    const draft = await new CampaignDraftAgent(new FakeProvider()).run({
      ...input,
      goal: 'summer newsletter',
    });
    expect(draft.ctaPath).toBe('/portal/north-paws/pets');
    expect(draft.name).toBe('Clinic news');
  });

  it('cleans Markdown, caps lengths, keeps paragraphs and falls back to the first path', () => {
    const draft = cleanDraft(
      {
        name: `# ${'n'.repeat(200)}`,
        subject: '**Vaccines**   are\ndue',
        body: `- First   paragraph\n\n\n\nSecond\nparagraph${'x'.repeat(3000)}`,
        ctaLabel: ' Book now ',
        ctaPath: 'https://evil.example/phish',
      },
      paths,
    );
    expect(draft.name).toHaveLength(MAX_NAME_CHARS);
    expect(draft.subject).toBe('Vaccines are due');
    expect(draft.body.startsWith('First paragraph\n\nSecond paragraph')).toBe(true);
    expect(draft.body.length).toBeLessThanOrEqual(MAX_BODY_CHARS);
    expect(draft.ctaLabel).toBe('Book now');
    expect(draft.ctaPath).toBe('/portal/north-paws/appointments/new');
    expect(
      cleanDraft(
        { name: 'a', subject: 'b', body: 'c', ctaLabel: 'd', ctaPath: ' /portal/north-paws/invoices ' },
        paths,
      ).ctaPath,
    ).toBe('/portal/north-paws/invoices');
  });

  it('rejects an unexpected shape and an empty draft as upstream failures', async () => {
    await expect(new CampaignDraftAgent(scripted({ name: 'x' })).run(input)).rejects.toBeInstanceOf(
      UpstreamError,
    );
    await expect(
      new CampaignDraftAgent(
        scripted({ name: ' ', subject: 's', body: 'b', ctaLabel: 'c', ctaPath: paths[0]!.path }),
      ).run(input),
    ).rejects.toBeInstanceOf(UpstreamError);
  });

  it('reads a JSON answer from the text when the provider gives no structured output', async () => {
    const provider = new FakeProvider();
    const json = { name: 'N', subject: 'S', body: 'B', ctaLabel: 'C', ctaPath: paths[1]!.path };
    provider.complete = async () => ({
      text: JSON.stringify(json),
      usage: { inputTokens: 1, outputTokens: 1 },
    });
    expect((await new CampaignDraftAgent(provider).run(input)).ctaPath).toBe(paths[1]!.path);
  });
});
