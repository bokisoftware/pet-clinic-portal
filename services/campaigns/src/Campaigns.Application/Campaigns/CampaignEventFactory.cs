using System.Text.Json;
using Campaigns.Contracts.Campaigns.Events;
using PetPortal.BuildingBlocks.Application.IntegrationEvents;
using PetPortal.BuildingBlocks.Application.Outbox;

namespace Campaigns.Application.Campaigns;

public static class CampaignEventFactory
{
    public static OutboxMessage Message(CampaignMessageData data, DateTimeOffset at)
    {
        ArgumentNullException.ThrowIfNull(data);
        return Create(CampaignEvents.Message, data.DeliveryId.ToString(), at, data);
    }

    public static OutboxMessage Sent(CampaignSentData data, DateTimeOffset at)
    {
        ArgumentNullException.ThrowIfNull(data);
        return Create(CampaignEvents.Sent, data.CampaignId.ToString(), at, data);
    }

    private static OutboxMessage Create<TData>(string type, string subject, DateTimeOffset at, TData data)
    {
        var cloudEvent = new OutgoingCloudEvent<TData>(Guid.NewGuid(), type, at, subject, data, CampaignEvents.Source);
        return new OutboxMessage(
            cloudEvent.Id,
            CampaignEvents.Topic,
            subject,
            type,
            JsonSerializer.Serialize(cloudEvent, EventJson.Options),
            at,
            TraceParent.Current());
    }
}
