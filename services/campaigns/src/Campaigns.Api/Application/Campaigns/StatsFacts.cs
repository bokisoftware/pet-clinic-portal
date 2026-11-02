using Campaigns.Api.Domain;

namespace Campaigns.Api.Application.Campaigns;

public sealed record DeliveryFacts(Guid Id, Guid UserId, DeliveryChannel Channel, DeliveryStatus Status);

public sealed record EventFacts(Guid DeliveryId, DeliveryEventKind Kind, string? Link, DateTimeOffset At);
