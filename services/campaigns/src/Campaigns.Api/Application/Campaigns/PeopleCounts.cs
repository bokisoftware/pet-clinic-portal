using Campaigns.Api.Domain;

namespace Campaigns.Api.Application.Campaigns;

public sealed record PeopleCounts(int Recipients, int Delivered, int Opened, int Clicked)
{
    public static PeopleCounts Empty { get; } = new(0, 0, 0, 0);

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
