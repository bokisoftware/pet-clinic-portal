using Campaigns.Api.Application.Outbox;
using Campaigns.Api.Application.Persistence;
using Campaigns.Api.Domain;
using Microsoft.EntityFrameworkCore;

namespace Campaigns.Api.Infrastructure.Persistence;

public sealed class CampaignsDbContext(DbContextOptions<CampaignsDbContext> options) : DbContext(options), ICampaignStore
{
    public DbSet<Campaign> Campaigns => Set<Campaign>();

    public DbSet<Delivery> Deliveries => Set<Delivery>();

    public DbSet<DeliveryEvent> DeliveryEvents => Set<DeliveryEvent>();

    public DbSet<Unsubscribe> Unsubscribes => Set<Unsubscribe>();

    public DbSet<OutboxMessage> OutboxMessages => Set<OutboxMessage>();

    public DbSet<ProcessedEvent> ProcessedEvents => Set<ProcessedEvent>();

    public async Task<TResult> InTransactionAsync<TResult>(Func<CancellationToken, Task<TResult>> work, CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(work);
        if (Database.CurrentTransaction is not null)
        {
            return await work(cancellationToken);
        }

        await using var transaction = await Database.BeginTransactionAsync(cancellationToken);
        try
        {
            var result = await work(cancellationToken);
            await transaction.CommitAsync(cancellationToken);
            return result;
        }
        catch
        {
            ChangeTracker.Clear();
            throw;
        }
    }

    public async Task<bool> TryAcquireSessionLockAsync(string name, CancellationToken cancellationToken)
    {
        await Database.OpenConnectionAsync(cancellationToken);
        var locked = await Database
            .SqlQuery<bool>($"SELECT pg_try_advisory_lock(hashtext({name})) AS \"Value\"")
            .SingleAsync(cancellationToken);
        if (!locked)
        {
            await Database.CloseConnectionAsync();
        }

        return locked;
    }

    public async Task ReleaseSessionLockAsync(string name)
    {
        await Database.SqlQuery<bool>($"SELECT pg_advisory_unlock(hashtext({name})) AS \"Value\"").SingleAsync();
        await Database.CloseConnectionAsync();
    }

    public override int SaveChanges(bool acceptAllChangesOnSuccess) =>
        throw new NotSupportedException("Use SaveChangesAsync.");

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        ArgumentNullException.ThrowIfNull(modelBuilder);
        modelBuilder.ApplyConfigurationsFromAssembly(typeof(CampaignsDbContext).Assembly);
    }
}
