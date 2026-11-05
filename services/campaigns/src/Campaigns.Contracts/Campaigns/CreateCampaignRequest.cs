using System.ComponentModel.DataAnnotations;

namespace Campaigns.Contracts.Campaigns;

public sealed record CreateCampaignRequest(
    Guid? ClinicId,
    [property: MinLength(1), MaxLength(CampaignLimits.Name)] string? Name,
    AudienceFilter? Audience,
    ChannelsBody? Channels,
    [property: MinLength(1), MaxLength(CampaignLimits.Subject)] string? Subject,
    [property: MinLength(1), MaxLength(CampaignLimits.Body)] string? Body,
    [property: MaxLength(CampaignLimits.CtaLabel)] string? CtaLabel,
    [property: MaxLength(CampaignLimits.CtaUrl)] string? CtaUrl);
