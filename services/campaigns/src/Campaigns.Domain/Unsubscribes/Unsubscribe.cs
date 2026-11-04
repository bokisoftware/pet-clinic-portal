namespace Campaigns.Domain.Unsubscribes;

public sealed record Unsubscribe(Guid UserId, Guid ClinicId, DateTimeOffset At);
