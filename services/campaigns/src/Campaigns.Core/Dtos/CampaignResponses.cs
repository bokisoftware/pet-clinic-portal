using Campaigns.Core.Entities;

namespace Campaigns.Core.Dtos;

public sealed record CampaignResponse(
    Guid Id,
    Guid ClinicId,
    string? ClinicName,
    string Name,
    CampaignStatus Status,
    AudienceFilter Audience,
    ChannelsResponse Channels,
    string Subject,
    string Body,
    string? CtaLabel,
    string? CtaUrl,
    DateTimeOffset? ScheduledAt,
    DateTimeOffset? SentAt,
    Guid CreatedBy,
    DateTimeOffset CreatedAt,
    DateTimeOffset UpdatedAt,
    CampaignSummary Summary);

public sealed record CampaignListResponse(IReadOnlyList<CampaignResponse> Items);

public sealed record CampaignSummary(int Recipients, int Delivered, int Opened, int Clicked, PeopleCounts People)
{
    public static CampaignSummary Empty { get; } = new(0, 0, 0, 0, PeopleCounts.Empty);
}

public sealed record ChannelsResponse(bool InApp, bool Email);

public sealed record AudiencePreview(int Count, IReadOnlyList<AudienceSample> Sample);

public sealed record AudienceSample(string DisplayName, string Email);

public sealed record TestSendResult(string? Email, bool InApp);

public sealed record PeopleCounts(int Recipients, int Delivered, int Opened, int Clicked)
{
    public static PeopleCounts Empty { get; } = new(0, 0, 0, 0);
}
