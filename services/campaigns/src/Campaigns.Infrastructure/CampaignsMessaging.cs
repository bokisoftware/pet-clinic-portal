using Campaigns.Core.Constants;
using Campaigns.Core.Dtos;
using PetPortal.Messaging.Kafka;

namespace Campaigns.Infrastructure;

public static class CampaignsMessaging
{
    public static MessagingTopology Topology { get; } = new(EventTopics.Consumed, CampaignEvents.Topic, "petportal.campaigns.outbox.relay");
}
