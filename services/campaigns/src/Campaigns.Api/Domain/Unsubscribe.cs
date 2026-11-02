namespace Campaigns.Api.Domain;

public sealed record Unsubscribe(Guid UserId, Guid ClinicId, DateTimeOffset At);
