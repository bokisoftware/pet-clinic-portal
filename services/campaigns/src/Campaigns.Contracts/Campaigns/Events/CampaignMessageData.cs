namespace Campaigns.Contracts.Campaigns.Events;

public sealed record CampaignMessageData(
    Guid DeliveryId,
    Guid CampaignId,
    Guid ClinicId,
    Guid UserId,
    string Title,
    string Body,
    string? Link);
