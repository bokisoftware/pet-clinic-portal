namespace Campaigns.Core.Models;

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

    public int TransactionalFreshnessDays { get; set; } = 7;

    public Uri PublicBase => new(PublicBaseUrl.TrimEnd('/') + "/");

    public static bool IsWebUrl(string? value) =>
        Uri.TryCreate(value, UriKind.Absolute, out var uri) && (uri.Scheme == Uri.UriSchemeHttp || uri.Scheme == Uri.UriSchemeHttps);
}
