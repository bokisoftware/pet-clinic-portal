using Microsoft.EntityFrameworkCore;
using PetPortal.Messaging.Abstractions.IntegrationEvents;
using PetPortal.Messaging.Abstractions.Outbox;

namespace PetPortal.Messaging.Kafka.Persistence;

public interface IMessagingDbContext
{
    DbSet<OutboxMessage> OutboxMessages { get; }

    DbSet<ProcessedEvent> ProcessedEvents { get; }
}
