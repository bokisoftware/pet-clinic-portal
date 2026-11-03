using Campaigns.Api.Application.Campaigns;
using Campaigns.Api.Domain;

namespace Campaigns.Api.Http.Contracts;

public sealed record ChannelsResponse(bool InApp, bool Email);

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
