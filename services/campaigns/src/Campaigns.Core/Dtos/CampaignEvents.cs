namespace Campaigns.Core.Dtos;

public static class CampaignEvents
{
    public const string Topic = "petportal.campaigns";
    public const string Source = "/petportal/campaigns";
    public const string Message = "petportal.campaign.message.v1";
    public const string Sent = "petportal.campaign.sent.v1";
}

public sealed record CampaignMessageData(
    Guid DeliveryId,
    Guid CampaignId,
    Guid ClinicId,
    Guid UserId,
    string Title,
    string Body,
    string? Link);

public sealed record CampaignSentData(Guid CampaignId, Guid ClinicId, int Recipients);
