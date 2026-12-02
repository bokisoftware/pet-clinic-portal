namespace Campaigns.Core.Entities;

public sealed record Unsubscribe(Guid UserId, Guid ClinicId, DateTimeOffset At);
