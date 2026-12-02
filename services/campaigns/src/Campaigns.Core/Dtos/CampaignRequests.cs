using System.ComponentModel.DataAnnotations;
using Campaigns.Core.Constants;

namespace Campaigns.Core.Dtos;

public sealed record CreateCampaignRequest(
    Guid? ClinicId,
    [property: MinLength(1), MaxLength(CampaignLimits.Name)] string? Name,
    AudienceFilter? Audience,
    ChannelsBody? Channels,
    [property: MinLength(1), MaxLength(CampaignLimits.Subject)] string? Subject,
    [property: MinLength(1), MaxLength(CampaignLimits.Body)] string? Body,
    [property: MaxLength(CampaignLimits.CtaLabel)] string? CtaLabel,
    [property: MaxLength(CampaignLimits.CtaUrl)] string? CtaUrl);

public sealed record UpdateCampaignRequest(
    [property: MinLength(1), MaxLength(CampaignLimits.Name)] string? Name,
    AudienceFilter? Audience,
    ChannelsBody? Channels,
    [property: MinLength(1), MaxLength(CampaignLimits.Subject)] string? Subject,
    [property: MinLength(1), MaxLength(CampaignLimits.Body)] string? Body,
    [property: MaxLength(CampaignLimits.CtaLabel)] string? CtaLabel,
    [property: MaxLength(CampaignLimits.CtaUrl)] string? CtaUrl);

public sealed record SendCampaignRequest(DateTimeOffset? ScheduledAt);

public sealed record ChannelsBody(bool? InApp, bool? Email);

public sealed record DeliveryClickRequest(string? Link);

public sealed record AudienceFilter
{
    public IReadOnlyList<string>? Species { get; init; }

    public bool? VaccinationDue { get; init; }

    [Range(1, CampaignLimits.NoVisitForMonths)]
    public int? NoVisitForMonths { get; init; }

    public bool? UpcomingAppointment { get; init; }

    [MaxLength(CampaignLimits.ChosenOwners)]
    public IReadOnlyList<Guid>? OwnerUserIds { get; init; }
}
