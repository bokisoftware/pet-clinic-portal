namespace Campaigns.Api.Application.Events;

public sealed record CampaignSentData(Guid CampaignId, Guid ClinicId, int Recipients);
