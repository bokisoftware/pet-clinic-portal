using Campaigns.Api.Domain;

namespace Campaigns.Api.Http.Contracts;

public sealed record ChannelsBody(bool? InApp, bool? Email);

public sealed record CreateCampaignRequest(
    Guid? ClinicId,
    string? Name,
    AudienceFilter? Audience,
    ChannelsBody? Channels,
    string? Subject,
    string? Body,
    string? CtaLabel,
    string? CtaUrl);

public sealed record UpdateCampaignRequest(
    string? Name,
    AudienceFilter? Audience,
    ChannelsBody? Channels,
    string? Subject,
    string? Body,
    string? CtaLabel,
    string? CtaUrl);

public sealed record AudiencePreviewRequest(Guid? ClinicId, AudienceFilter? Audience);

public sealed record SendCampaignRequest(DateTimeOffset? ScheduledAt);

public sealed record DeliveryClickRequest(string? Link);
