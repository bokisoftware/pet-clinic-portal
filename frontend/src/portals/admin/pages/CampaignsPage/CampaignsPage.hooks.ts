import { useQuery, keepPreviousData } from '@tanstack/react-query';
import { useSearchParams } from 'react-router';
import type { CampaignResponse, CampaignStatus } from '../../../../api/generated';
import {
  listAllClinicsOptions,
  listCampaignsOptions,
} from '../../../../api/generated/@tanstack/react-query.gen';
import { useAuth } from '../../../../auth/useAuth';
import { CAMPAIGN_STATUSES, campaignsBase, isEditable } from '../../../../utils/campaigns';
import { toShortId, toUuid } from '../../../../utils/ids';

import { shownClinic, useDemoClinic } from '../../scope';
export function useCampaignList() {
  const { user } = useAuth();
  const admin = user?.role === 'admin';
  const base = campaignsBase(user);
  const [params] = useSearchParams();
  const clinics = useQuery({ ...listAllClinicsOptions(), enabled: admin });
  const clinicParam = params.get('clinic');
  const statusParam = params.get('status');
  const status: CampaignStatus | undefined = CAMPAIGN_STATUSES.find((candidate) => candidate === statusParam);
  const demoClinic = useDemoClinic();
  const realClinics = (clinics.data ?? []).filter(shownClinic(demoClinic));
  const realIds = new Set(realClinics.map((clinic) => clinic.id));
  const clinicId = admin && clinicParam ? toUuid(clinicParam) : undefined;
  const campaigns = useQuery({
    ...listCampaignsOptions({ query: { ...(clinicId ? { clinicId } : {}), ...(status ? { status } : {}) } }),
    enabled: !admin || clinics.isSuccess,
    placeholderData: keepPreviousData,
    select: (page) => page.items,
  });

  return {
    admin,
    campaigns,
    rows: (campaigns.data ?? []).filter((campaign) => !admin || realIds.has(campaign.clinicId)),
    realClinics,
    demoClinic,
    loading: campaigns.isPending || (admin && clinics.isPending),
    failed: campaigns.isError || clinics.isError,
    filtered: Boolean(status || clinicId),
    href: (campaign: CampaignResponse) =>
      isEditable(campaign) ? `${base}/${toShortId(campaign.id)}/edit` : `${base}/${toShortId(campaign.id)}`,
    newHref: clinicParam ? `${base}/new?clinic=${clinicParam}` : `${base}/new`,
  };
}
