namespace Campaigns.Api.Application.Directory;

public sealed record AudienceResult(string ClinicName, IReadOnlyList<Recipient> Recipients);
