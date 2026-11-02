namespace Campaigns.Api.Application.Access;

public sealed record Caller(Guid UserId, CallerRole Role, Guid? ClinicId, string? DemoSession = null);
