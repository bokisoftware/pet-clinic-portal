using Campaigns.Domain.Campaigns;
using Campaigns.Domain.Deliveries;
using Campaigns.Domain.Unsubscribes;
using Microsoft.EntityFrameworkCore;
using PetPortal.BuildingBlocks.Application.IntegrationEvents;
using PetPortal.BuildingBlocks.Application.Outbox;
using PetPortal.BuildingBlocks.Infrastructure.Persistence;

namespace Campaigns.Infrastructure.Persistence;

public sealed class CampaignsDbContext(DbContextOptions<CampaignsDbContext> options) : DbContext(options), IMessagingDbContext
{
    public const string ConnectionStringName = "Campaigns";

    public DbSet<Campaign> Campaigns => Set<Campaign>();

    public DbSet<Delivery> Deliveries => Set<Delivery>();

    public DbSet<DeliveryEvent> DeliveryEvents => Set<DeliveryEvent>();

    public DbSet<Unsubscribe> Unsubscribes => Set<Unsubscribe>();

    public DbSet<OutboxMessage> OutboxMessages => Set<OutboxMessage>();

    public DbSet<ProcessedEvent> ProcessedEvents => Set<ProcessedEvent>();

    public override int SaveChanges(bool acceptAllChangesOnSuccess) =>
        throw new NotSupportedException("Use SaveChangesAsync.");

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        ArgumentNullException.ThrowIfNull(modelBuilder);
        modelBuilder.ApplyConfigurationsFromAssembly(typeof(CampaignsDbContext).Assembly);
        modelBuilder.ApplyConfigurationsFromAssembly(typeof(IMessagingDbContext).Assembly);
    }
}
