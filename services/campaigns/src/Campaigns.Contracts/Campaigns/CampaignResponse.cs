namespace Campaigns.Contracts.Campaigns;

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
