using Campaigns.Domain.Deliveries;

namespace Campaigns.Application.Campaigns;

public sealed record EventFacts(Guid DeliveryId, DeliveryEventKind Kind, string? Link, DateTimeOffset At);
