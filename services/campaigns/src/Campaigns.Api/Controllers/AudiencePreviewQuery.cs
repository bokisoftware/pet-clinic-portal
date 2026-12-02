using Microsoft.AspNetCore.Mvc;

namespace Campaigns.Api.Controllers;

public sealed class AudiencePreviewQuery
{
    [FromQuery(Name = "clinicId")]
    public Guid? ClinicId { get; init; }

    [FromQuery(Name = "species")]
    public string[]? Species { get; init; }

    [FromQuery(Name = "vaccinationDue")]
    public bool? VaccinationDue { get; init; }

    [FromQuery(Name = "noVisitForMonths")]
    public int? NoVisitForMonths { get; init; }

    [FromQuery(Name = "upcomingAppointment")]
    public bool? UpcomingAppointment { get; init; }

    [FromQuery(Name = "ownerUserIds")]
    public Guid[]? OwnerUserIds { get; init; }
}
