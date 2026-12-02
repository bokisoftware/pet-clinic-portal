using Campaigns.Core.Entities;

namespace Campaigns.Core.Models;

public sealed record CampaignFacts(Guid CampaignId, IReadOnlyList<DeliveryFacts> Deliveries, IReadOnlyList<EventFacts> Reached);

public sealed record DeliveryFacts(Guid Id, Guid UserId, DeliveryChannel Channel, DeliveryStatus Status);

public sealed record EventFacts(Guid DeliveryId, DeliveryEventKind Kind, string? Link, DateTimeOffset At);
