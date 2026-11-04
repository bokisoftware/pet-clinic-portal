namespace Campaigns.Contracts.Campaigns.Events;

public sealed record CampaignSentData(Guid CampaignId, Guid ClinicId, int Recipients);
