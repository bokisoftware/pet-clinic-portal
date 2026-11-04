namespace Campaigns.Contracts.Campaigns;

public sealed record UpdateCampaignRequest(
    string? Name,
    AudienceFilter? Audience,
    ChannelsBody? Channels,
    string? Subject,
    string? Body,
    string? CtaLabel,
    string? CtaUrl);
