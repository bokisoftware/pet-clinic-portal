using System.Text.Json;
using Campaigns.Api.Domain;

namespace Campaigns.Api.Application.Seeding;

public sealed record DemoSeedPlan(IReadOnlyList<DemoSeedClinic> Clinics)
{
    private static readonly JsonSerializerOptions Json = new(JsonSerializerDefaults.Web);

    public static DemoSeedPlan Parse(string json)
    {
        ArgumentNullException.ThrowIfNull(json);
        try
        {
            var plan = JsonSerializer.Deserialize<DemoSeedPlan>(json, Json);
            return plan?.Clinics is null ? throw new FormatException("The demo seed plan has no clinics.") : plan;
        }
        catch (JsonException exception)
        {
            throw new FormatException($"The demo seed plan is not valid JSON: {exception.Message}", exception);
        }
    }
}

public sealed record DemoSeedClinic(Guid ClinicId, Guid CreatedBy, IReadOnlyList<DemoSeedCampaign> Campaigns);

public sealed record DemoSeedCampaign(
    string Name,
    string Subject,
    string Body,
    string? CtaLabel,
    string? CtaUrl,
    AudienceFilter? Audience,
    bool InApp,
    bool Email,
    string State,
    int DaysAgo,
    int DaysAhead,
    DemoSeedEngagement? Engagement)
{
    public const string Sent = "sent";
    public const string Scheduled = "scheduled";
    public const string Draft = "draft";

    public CampaignContent Content() =>
        new(Name, (Audience ?? AudienceFilter.Everyone).Normalized(), InApp, Email, Subject, Body, CtaLabel, CtaUrl);
}

public sealed record DemoSeedEngagement(double EmailOpened, double EmailClicked, double InAppRead, double InAppClicked, int Unsubscribed)
{
    public static DemoSeedEngagement None { get; } = new(0, 0, 0, 0, 0);

    public static int Share(int count, double share) => (int)Math.Floor(count * Math.Clamp(share, 0, 1));
}

public sealed record DemoSeedResult(int Clinics, int Skipped, int Campaigns, int Deliveries, int Emails);
