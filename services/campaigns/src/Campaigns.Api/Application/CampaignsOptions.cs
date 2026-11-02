namespace Campaigns.Api.Application;

public sealed class CampaignsOptions
{
    public const string SectionName = "Campaigns";
    public const string PublicBaseUrlVariable = "PUBLIC_BASE_URL";
    public const string DemoModeVariable = "DEMO_MODE";

    public string PublicBaseUrl { get; set; } = "http://localhost:8080";

    public string ApiBaseUrl { get; set; } = "http://api:3000";

    public bool DemoMode { get; set; }

    public int DemoCampaignLimit { get; set; } = 5;

    public int DispatchIntervalSeconds { get; set; } = 15;

    public string FromAddress { get; set; } = "no-reply@petportal.local";

    public int TransactionalFreshnessDays { get; set; } = 7;

    public Uri PublicBase => new(PublicBaseUrl.TrimEnd('/') + "/");
}
