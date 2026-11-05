using Campaigns.Application.IntegrationEvents;
using Campaigns.Contracts.Campaigns.Events;
using PetPortal.Messaging.Kafka;

namespace Campaigns.Infrastructure.Messaging;

public static class CampaignsMessaging
{
    public static MessagingTopology Topology { get; } = new(EventTopics.Consumed, CampaignEvents.Topic, "petportal.campaigns.outbox.relay");
}
