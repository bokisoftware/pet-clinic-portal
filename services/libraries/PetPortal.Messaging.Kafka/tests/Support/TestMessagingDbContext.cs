using Microsoft.EntityFrameworkCore;
using PetPortal.Messaging.Abstractions.IntegrationEvents;
using PetPortal.Messaging.Abstractions.Outbox;
using PetPortal.Messaging.Kafka.Persistence;

namespace PetPortal.Messaging.Kafka.Tests.Support;

internal sealed class TestMessagingDbContext(DbContextOptions<TestMessagingDbContext> options) : DbContext(options), IMessagingDbContext
{
    public DbSet<OutboxMessage> OutboxMessages => Set<OutboxMessage>();

    public DbSet<ProcessedEvent> ProcessedEvents => Set<ProcessedEvent>();
}
