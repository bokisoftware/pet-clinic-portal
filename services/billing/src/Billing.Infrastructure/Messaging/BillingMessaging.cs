using Billing.Application.IntegrationEvents;
using Billing.Contracts.Invoices.Events;
using PetPortal.BuildingBlocks.Infrastructure.Messaging;

namespace Billing.Infrastructure.Messaging;

public static class BillingMessaging
{
    public static MessagingTopology Topology { get; } = new(EventTopics.Consumed, InvoiceEvents.Topic, "petportal.billing.outbox.relay");
}
