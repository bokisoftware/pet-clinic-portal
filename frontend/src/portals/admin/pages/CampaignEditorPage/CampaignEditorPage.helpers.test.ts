import { describe, expect, it } from 'vitest';
import { draftCampaign } from '../../../../test-utils/campaign-fixtures';
import {
  audienceInput,
  audienceKey,
  audienceOf,
  changed,
  createInput,
  defaultScheduleInput,
  emptyValues,
  fieldErrorsFrom,
  localInput,
  scheduleBounds,
  scheduleError,
  updateInput,
  validate,
  valuesOf,
} from './CampaignEditorPage.helpers';

describe('campaign form', () => {
  it('reads a campaign into the form and writes the audience back in the server order', () => {
    const values = valuesOf({
      ...draftCampaign,
      audience: {
        species: ['cat', 'dog'],
        vaccinationDue: true,
        noVisitForMonths: 12,
        upcomingAppointment: false,
      },
      ctaLabel: null,
      ctaUrl: null,
    });
    expect(values).toMatchObject({
      species: ['dog', 'cat'],
      vaccinationDue: 'yes',
      noVisitForMonths: '12',
      upcomingAppointment: 'no',
      ctaLabel: '',
      ctaUrl: '',
    });
    expect(audienceOf(values)).toEqual({
      species: ['dog', 'cat'],
      vaccinationDue: true,
      noVisitForMonths: 12,
      upcomingAppointment: false,
    });
    expect(audienceOf(emptyValues('c'))).toEqual({});
    expect(valuesOf({ ...draftCampaign, audience: {} })).toMatchObject({
      species: [],
      vaccinationDue: 'any',
      noVisitForMonths: '',
      upcomingAppointment: 'any',
    });
  });

  it('compares audiences regardless of order and empty values', () => {
    expect(audienceKey({ species: ['cat', 'dog'] })).toBe(audienceKey({ species: ['dog', 'cat'] }));
    expect(audienceKey({ species: null })).toBe(audienceKey({}));
    expect(audienceKey({ vaccinationDue: false })).not.toBe(audienceKey({}));
  });

  it('builds the create, update and audience-only bodies', () => {
    const values = { ...valuesOf(draftCampaign), name: ' Reminder ', ctaLabel: ' ', ctaUrl: '' };
    expect(createInput(values, true)).toMatchObject({
      clinicId: draftCampaign.clinicId,
      name: 'Reminder',
      ctaLabel: null,
      ctaUrl: null,
      channels: { inApp: true, email: true },
    });
    expect(createInput(values, false).clinicId).toBeNull();
    expect(updateInput(values)).toMatchObject({ name: 'Reminder', ctaLabel: '', ctaUrl: '' });
    expect(audienceInput({ species: ['dog'] })).toEqual({
      name: null,
      audience: { species: ['dog'] },
      channels: null,
      subject: null,
      body: null,
      ctaLabel: null,
      ctaUrl: null,
    });
  });

  it('notices changes to the text, the channels and the audience but not to surrounding spaces', () => {
    const saved = valuesOf(draftCampaign);
    expect(changed({ ...saved, name: `${saved.name} ` }, saved)).toBe(false);
    expect(changed({ ...saved, email: false }, saved)).toBe(true);
    expect(changed({ ...saved, species: ['cat'] }, saved)).toBe(true);
    expect(changed({ ...saved, subject: 'Other' }, saved)).toBe(true);
  });

  it('asks for the required fields, a channel and a complete button', () => {
    expect(validate(emptyValues(''), true)).toEqual({
      clinicId: 'Required',
      name: 'Required',
      subject: 'Required',
      body: 'Required',
    });
    expect(validate({ ...valuesOf(draftCampaign), name: 'x'.repeat(121) }, false)).toEqual({
      name: 'At most 120 characters',
    });
    const values = valuesOf(draftCampaign);
    expect(validate({ ...values, inApp: false, email: false }, false)).toEqual({
      channels: 'Choose in-app, email or both.',
    });
    expect(validate({ ...values, ctaUrl: '' }, false)).toEqual({ ctaUrl: 'A button needs a link.' });
    expect(validate({ ...values, ctaLabel: '' }, false)).toEqual({ ctaLabel: 'A button needs a label.' });
    expect(validate(values, false)).toEqual({});
  });

  it('maps server field errors onto the form', () => {
    expect(
      fieldErrorsFrom([
        { path: 'audience.noVisitForMonths', message: 'Use 1 to 120.' },
        { path: 'scheduledAt', message: 'Pick a time in the future.' },
        { path: 'unknown', message: 'x' },
        { path: 'name', message: 'Required.' },
        { path: 'name', message: 'Second.' },
      ]),
    ).toEqual({ audience: 'Use 1 to 120.', scheduledAt: 'Pick a time in the future.', name: 'Required.' });
  });

  it('keeps a schedule in the future and within 90 days', () => {
    const now = new Date(2026, 5, 15, 10, 30);
    expect(localInput(now)).toBe('2026-06-15T10:30');
    expect(scheduleBounds(now)).toEqual({ min: '2026-06-15T10:30', max: '2026-09-13T10:30' });
    expect(defaultScheduleInput(now)).toBe('2026-06-16T09:00');
    expect(scheduleError('', now)).toBe('Pick a date and time.');
    expect(scheduleError('2026-06-15T10:00', now)).toBe('Pick a time in the future.');
    expect(scheduleError('2026-12-01T10:00', now)).toBe('Pick a time within 90 days.');
    expect(scheduleError('2026-06-20T09:00', now)).toBeNull();
  });
});
