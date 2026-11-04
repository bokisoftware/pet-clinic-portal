using Campaigns.Domain.Campaigns;

namespace Campaigns.Application.Seeding;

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
