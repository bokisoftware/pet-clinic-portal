import { describe, expect, it } from 'vitest';
import { problemBody } from '../test-utils/problems';
import { adminUser, managerUser, ownerUser, vetUser } from '../test-utils/fixtures';
import {
  campaignErrorMessage,
  campaignsBase,
  campaignStatusLabel,
  campaignStatusTone,
  canRunCampaigns,
  firstLine,
  formatRate,
  isEditable,
  linkTarget,
  paragraphs,
  ratio,
} from './campaigns';

describe('campaigns helpers', () => {
  it('labels and colours every status and knows which can still change', () => {
    expect(campaignStatusLabel('scheduled')).toBe('Scheduled');
    expect(campaignStatusTone('sent')).toBe('success');
    expect(campaignStatusTone('draft')).toBe('neutral');
    expect(isEditable({ status: 'draft' })).toBe(true);
    expect(isEditable({ status: 'scheduled' })).toBe(true);
    expect(isEditable({ status: 'sending' })).toBe(false);
    expect(isEditable({ status: 'cancelled' })).toBe(false);
  });

  it('lets admins and clinic managers run campaigns, each from their own portal', () => {
    expect(canRunCampaigns(adminUser)).toBe(true);
    expect(canRunCampaigns(managerUser)).toBe(true);
    expect(canRunCampaigns(vetUser)).toBe(false);
    expect(canRunCampaigns(ownerUser)).toBe(false);
    expect(canRunCampaigns(null)).toBe(false);
    expect(campaignsBase(adminUser)).toBe('/admin/campaigns');
    expect(campaignsBase(managerUser)).toBe('/clinic/campaigns');
  });

  it('formats rates and divides safely', () => {
    expect(formatRate(0.4567)).toBe('46%');
    expect(ratio(1, 4)).toBe(0.25);
    expect(ratio(3, 0)).toBe(0);
  });

  it('takes the first line and the paragraphs of a message', () => {
    expect(firstLine('\n  Hello there  \nSecond line')).toBe('Hello there');
    expect(firstLine('')).toBe('');
    expect(paragraphs('One\r\nstill one\n\n  Two \n \nThree')).toEqual(['One\nstill one', 'Two', 'Three']);
  });

  it('says what went wrong in plain words for each status', () => {
    const problem = (status: number, message = 'detail') => problemBody(status, message);
    expect(campaignErrorMessage(problem(409), 'x')).toMatch(/already gone out/);
    expect(campaignErrorMessage(problem(422), 'x')).toMatch(/No pet owners match/);
    expect(campaignErrorMessage(problem(429), 'x')).toMatch(/demo has sent as many campaigns/);
    expect(campaignErrorMessage(problem(403), 'x')).toMatch(/clinic managers/);
    expect(campaignErrorMessage(problem(404), 'x')).toMatch(/doesn't exist/);
    expect(campaignErrorMessage(problem(502), 'x')).toMatch(/not answering/);
    expect(campaignErrorMessage(problem(400, 'Pick a time in the future.'), 'x')).toBe(
      'Pick a time in the future.',
    );
    expect(campaignErrorMessage(problem(500), 'Fallback')).toBe('Fallback');
    expect(campaignErrorMessage(new Error('boom'), 'Fallback')).toBe('Fallback');
  });

  it('tells app paths from external links', () => {
    const origin = 'https://pets.example';
    expect(linkTarget('/portal/demo-01/appointments/new', origin)).toEqual({
      kind: 'app',
      path: '/portal/demo-01/appointments/new',
    });
    expect(linkTarget('https://pets.example/portal/x/pets?a=1#b', origin)).toEqual({
      kind: 'app',
      path: '/portal/x/pets?a=1#b',
    });
    expect(linkTarget('https://vets.example/news', origin)).toEqual({
      kind: 'external',
      url: 'https://vets.example/news',
    });
    expect(linkTarget('//evil.example/x', origin)).toBeNull();
    expect(linkTarget('javascript:alert(1)', origin)).toBeNull();
    expect(linkTarget('not a link', origin)).toBeNull();
  });
});
