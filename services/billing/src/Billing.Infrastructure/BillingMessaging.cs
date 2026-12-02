using Billing.Core.Constants;
using Billing.Core.Dtos;
using PetPortal.Messaging.Kafka;

namespace Billing.Infrastructure;

public static class BillingMessaging
{
    public static MessagingTopology Topology { get; } = new(EventTopics.Consumed, InvoiceEvents.Topic, "petportal.billing.outbox.relay");
}
