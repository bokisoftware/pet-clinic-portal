import { describe, expect, it } from 'vitest';
import { RecordingProvider } from '../../../../test/fakes/recording-provider.js';
import { UpstreamError } from '../../../common/http/errors.js';
import {
  CampaignDraftAgent,
  cleanAudience,
  cleanDraft,
  MAX_BODY_CHARS,
  MAX_NAME_CHARS,
  type CampaignDraftInput,
} from './campaign-draft.agent.js';

const paths = [
  { label: 'Book appointment', path: '/portal/north-paws/appointments/new' },
  { label: 'Pets', path: '/portal/north-paws/pets' },
  { label: 'Invoices', path: '/portal/north-paws/invoices' },
];

const options = { species: ['dog', 'cat', 'rabbit'] as const, noVisitForMonths: [3, 6, 12, 24] };

const input: CampaignDraftInput<'dog' | 'cat' | 'rabbit'> = {
  clinicName: 'North Paws Veterinary Clinic',
  goal: 'remind owners whose vaccination is due',
  paths,
  audience: options,
};

function scripted(json: unknown): RecordingProvider {
  const provider = new RecordingProvider();
  provider.complete = async () => ({
    text: JSON.stringify(json),
    json,
    usage: { inputTokens: 1, outputTokens: 1 },
  });
  return provider;
}

describe('CampaignDraftAgent', () => {
  it('gives the model the clinic, the goal and the paths, and returns the scripted vaccination draft', async () => {
    const provider = new RecordingProvider();
    const draft = await new CampaignDraftAgent(provider).run(input);
    const request = provider.requests[0]!;
    expect(request.system).toContain('# agent: campaign-draft');
    expect(request.system).toContain('North Paws Veterinary Clinic');
    expect(request.messages[0]!.content).toContain('/portal/north-paws/invoices');
    expect(JSON.parse(request.messages[0]!.content as string)).toMatchObject({
      audience: { species: ['dog', 'cat', 'rabbit'], noVisitForMonths: [3, 6, 12, 24] },
    });
    expect(request.system).toContain('vaccinationDue');
    expect(draft).toEqual({
      name: 'Vaccination reminder',
      subject: 'Time for a vaccination check',
      body: expect.stringContaining('\n\n'),
      ctaLabel: 'Book appointment',
      ctaPath: '/portal/north-paws/appointments/new',
      audience: { vaccinationDue: true },
    });
  });

  it('answers other goals with the pets page', async () => {
    const draft = await new CampaignDraftAgent(new RecordingProvider()).run({
      ...input,
      goal: 'summer newsletter',
    });
    expect(draft.ctaPath).toBe('/portal/north-paws/pets');
    expect(draft.name).toBe('Summer newsletter');
    expect(draft.audience).toEqual({});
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
      options,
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
        options,
      ).ctaPath,
    ).toBe('/portal/north-paws/invoices');
  });

  it('keeps only the audience fields and values the clinic allows, and never fails on the rest', () => {
    expect(
      cleanAudience(
        {
          species: [' Cats ', 'dog', 'dragon', 7, 'dog'],
          vaccinationDue: true,
          noVisitForMonths: 12,
          upcomingAppointment: false,
          clinicId: 'x',
        },
        options,
      ),
    ).toEqual({ species: ['dog'], vaccinationDue: true, noVisitForMonths: 12, upcomingAppointment: false });
    expect(cleanAudience({ species: ['cat', 'rabbit'] }, options)).toEqual({ species: ['cat', 'rabbit'] });
    expect(
      cleanAudience(
        { species: ['dragon'], vaccinationDue: 'yes', noVisitForMonths: 7, upcomingAppointment: null },
        options,
      ),
    ).toEqual({});
    expect(cleanAudience({ species: 'dog', noVisitForMonths: '12' }, options)).toEqual({});
    expect(cleanAudience(['dog'], options)).toEqual({});
    expect(cleanAudience(null, options)).toEqual({});
    expect(cleanAudience(undefined, options)).toEqual({});
  });

  it('drafts with an audience the model got wrong instead of failing', async () => {
    const draft = await new CampaignDraftAgent(
      scripted({
        name: 'N',
        subject: 'S',
        body: 'B',
        ctaLabel: 'C',
        ctaPath: paths[0]!.path,
        audience: { species: ['cat', 'unicorn'], vaccinationDue: 'maybe', noVisitForMonths: 6 },
      }),
    ).run(input);
    expect(draft.audience).toEqual({ species: ['cat'], noVisitForMonths: 6 });
    const bare = await new CampaignDraftAgent(
      scripted({
        name: 'N',
        subject: 'S',
        body: 'B',
        ctaLabel: 'C',
        ctaPath: paths[0]!.path,
        audience: 'all',
      }),
    ).run(input);
    expect(bare.audience).toEqual({});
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
    const provider = new RecordingProvider();
    const json = { name: 'N', subject: 'S', body: 'B', ctaLabel: 'C', ctaPath: paths[1]!.path };
    provider.complete = async () => ({
      text: JSON.stringify(json),
      usage: { inputTokens: 1, outputTokens: 1 },
    });
    expect((await new CampaignDraftAgent(provider).run(input)).ctaPath).toBe(paths[1]!.path);
  });
});
