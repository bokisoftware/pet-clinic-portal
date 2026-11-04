using Campaigns.Contracts.Campaigns;
using Campaigns.Domain.Deliveries;

namespace Campaigns.Application.Campaigns;

public static class PeopleCounting
{
    public static PeopleCounts Of(IReadOnlyCollection<DeliveryFacts> deliveries, IReadOnlyCollection<EventFacts> events)
    {
        ArgumentNullException.ThrowIfNull(deliveries);
        ArgumentNullException.ThrowIfNull(events);
        var userOf = deliveries.ToDictionary(delivery => delivery.Id, delivery => delivery.UserId);
        return new PeopleCounts(
            deliveries.Select(delivery => delivery.UserId).Distinct().Count(),
            deliveries.Where(delivery => delivery.Status == DeliveryStatus.Sent).Select(delivery => delivery.UserId).Distinct().Count(),
            Reached(userOf, events, DeliveryEventKind.Opened),
            Reached(userOf, events, DeliveryEventKind.Clicked));
    }

    private static int Reached(Dictionary<Guid, Guid> userOf, IReadOnlyCollection<EventFacts> events, DeliveryEventKind kind) =>
        events
            .Where(item => item.Kind == kind && userOf.ContainsKey(item.DeliveryId))
            .Select(item => userOf[item.DeliveryId])
            .Distinct()
            .Count();
}
