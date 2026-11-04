using Campaigns.Domain.Campaigns;

namespace Campaigns.Domain.Tests.Support;

internal static class TestCampaigns
{
    public static readonly DateTimeOffset Now = new(2026, 11, 2, 9, 0, 0, TimeSpan.Zero);

    public static CampaignContent Content(
        string? ctaLabel = "Book a visit",
        string? ctaUrl = "/portal/north-paws/appointments/new",
        bool inApp = true,
        bool email = true,
        string body = "Our records show a vaccination is due.\n\nBook a visit at https://example.org/vaccines.") =>
        new("Vaccination reminder", AudienceFilter.Everyone, inApp, email, "Time for a vaccination check", body, ctaLabel, ctaUrl);

    public static Campaign Draft(CampaignContent? content = null) =>
        Campaign.Create(Guid.NewGuid(), content ?? Content(), Guid.NewGuid(), null, Now);
}
