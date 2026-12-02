namespace Campaigns.Api.Routing;

public static class ApiRoutes
{
    public const string Prefix = "/api/campaigns";

    public const string Campaigns = "v1/campaigns";
    public const string Campaign = Campaigns + "/{id:guid}";
    public const string CampaignAudiencePreview = Campaign + "/audience-preview";
    public const string CampaignTest = Campaign + "/test";
    public const string CampaignSend = Campaign + "/send";
    public const string CampaignStats = Campaign + "/stats";
    public const string AudiencePreview = "v1/audience-preview";
    public const string DeliveryClick = "v1/deliveries/{id:guid}/click";
    public const string Tracking = "t";
    public const string TrackedOpen = "o/{token}.gif";
    public const string TrackedClick = "c/{token}";
    public const string Unsubscribe = "u/{token}";
}
