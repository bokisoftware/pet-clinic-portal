using Microsoft.EntityFrameworkCore;
using PetPortal.BuildingBlocks.Application.IntegrationEvents;
using PetPortal.BuildingBlocks.Application.Outbox;

namespace PetPortal.BuildingBlocks.Infrastructure.Persistence;

public interface IMessagingDbContext
{
    DbSet<OutboxMessage> OutboxMessages { get; }

    DbSet<ProcessedEvent> ProcessedEvents { get; }
}
