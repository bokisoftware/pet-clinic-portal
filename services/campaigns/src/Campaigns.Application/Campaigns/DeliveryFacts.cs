using Campaigns.Domain.Deliveries;

namespace Campaigns.Application.Campaigns;

public sealed record DeliveryFacts(Guid Id, Guid UserId, DeliveryChannel Channel, DeliveryStatus Status);
