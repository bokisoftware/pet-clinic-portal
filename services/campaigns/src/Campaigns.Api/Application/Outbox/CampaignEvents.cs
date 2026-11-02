using System.Text.Json;
using Campaigns.Api.Application.Events;

namespace Campaigns.Api.Application.Outbox;

public static class CampaignEvents
{
    public static OutboxMessage Message(CampaignMessageData data, DateTimeOffset at)
    {
        ArgumentNullException.ThrowIfNull(data);
        return Create(EventTypes.CampaignMessage, data.DeliveryId.ToString(), at, data);
    }

    public static OutboxMessage Sent(CampaignSentData data, DateTimeOffset at)
    {
        ArgumentNullException.ThrowIfNull(data);
        return Create(EventTypes.CampaignSent, data.CampaignId.ToString(), at, data);
    }

    private static OutboxMessage Create<TData>(string type, string subject, DateTimeOffset at, TData data)
    {
        var cloudEvent = new OutgoingCloudEvent<TData>(Guid.NewGuid(), type, at, subject, data);
        return new OutboxMessage(
            cloudEvent.Id,
            EventTopics.Campaigns,
            subject,
            type,
            JsonSerializer.Serialize(cloudEvent, EventJson.Options),
            at,
            TraceParent.Current());
    }
}
