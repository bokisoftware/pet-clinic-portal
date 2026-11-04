import { ApiError } from '../api/client';
import type { CampaignResponse, CampaignStatus } from '../api/generated/campaigns';
import type { Me } from '../api/generated/portal';
import type { Tone } from './status';

const STATUS: Record<CampaignStatus, { label: string; tone: Tone }> = {
  draft: { label: 'Draft', tone: 'neutral' },
  scheduled: { label: 'Scheduled', tone: 'warning' },
  sending: { label: 'Sending', tone: 'primary' },
  sent: { label: 'Sent', tone: 'success' },
  cancelled: { label: 'Cancelled', tone: 'neutral' },
};

export const CAMPAIGN_STATUSES: CampaignStatus[] = ['draft', 'scheduled', 'sending', 'sent', 'cancelled'];

export function campaignStatusLabel(status: CampaignStatus): string {
  return STATUS[status].label;
}

export function campaignStatusTone(status: CampaignStatus): Tone {
  return STATUS[status].tone;
}

export function isEditable(campaign: Pick<CampaignResponse, 'status'>): boolean {
  return campaign.status === 'draft' || campaign.status === 'scheduled';
}

export function canRunCampaigns(user: Me | null): boolean {
  return user?.role === 'admin' || (user?.role === 'vet' && user.isManager);
}

export function campaignsBase(user: Me | null): string {
  return user?.role === 'admin' ? '/admin/campaigns' : '/clinic/campaigns';
}

export function formatRate(rate: number): string {
  return `${Math.round(rate * 100)}%`;
}

export function ratio(part: number, whole: number): number {
  return whole > 0 ? part / whole : 0;
}

export function firstLine(text: string): string {
  return (
    text
      .split('\n')
      .map((line) => line.trim())
      .find((line) => line.length > 0) ?? ''
  );
}

export function paragraphs(text: string): string[] {
  return text
    .replace(/\r\n/g, '\n')
    .split(/\n\s*\n/)
    .map((paragraph) => paragraph.trim())
    .filter((paragraph) => paragraph.length > 0);
}

export function campaignErrorMessage(error: unknown, fallback: string): string {
  if (!(error instanceof ApiError)) return fallback;
  switch (error.status) {
    case 400:
      return error.message;
    case 403:
      return 'Only clinic managers and administrators can run campaigns.';
    case 404:
      return 'This campaign was not found. It may have been removed or belong to another clinic.';
    case 409:
      return 'This campaign has already gone out, was cancelled, or changed meanwhile. Reload the page to see where it stands.';
    case 422:
      return 'No pet owners match this audience, so there is nobody to send it to. Widen the audience and try again.';
    case 429:
      return 'This demo has sent as many campaigns as it may. Start a new demo to send more.';
    case 502:
    case 503:
      return 'The mail service is not answering right now. Try again in a minute.';
    default:
      return fallback;
  }
}

export type LinkTarget = { kind: 'app'; path: string } | { kind: 'external'; url: string };

export function linkTarget(link: string, origin: string = window.location.origin): LinkTarget | null {
  if (link.startsWith('/') && !link.startsWith('//')) return { kind: 'app', path: link };
  try {
    const url = new URL(link);
    if (url.origin === origin) return { kind: 'app', path: `${url.pathname}${url.search}${url.hash}` };
    return url.protocol === 'https:' || url.protocol === 'http:' ? { kind: 'external', url: url.href } : null;
  } catch {
    return null;
  }
}
