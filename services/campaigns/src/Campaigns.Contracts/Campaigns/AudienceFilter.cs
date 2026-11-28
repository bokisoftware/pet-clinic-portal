using System.ComponentModel.DataAnnotations;

namespace Campaigns.Contracts.Campaigns;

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
