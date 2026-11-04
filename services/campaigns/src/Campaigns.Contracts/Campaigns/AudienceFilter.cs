namespace Campaigns.Contracts.Campaigns;

public sealed record AudienceFilter
{
    public IReadOnlyList<string>? Species { get; init; }

    public bool? VaccinationDue { get; init; }

    public int? NoVisitForMonths { get; init; }

    public bool? UpcomingAppointment { get; init; }
}
