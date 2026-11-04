using Billing.Application.Invoices;
using Billing.Domain.BillableRecords;
using Billing.Domain.Invoices;
using Billing.Domain.PriceLists;
using Microsoft.EntityFrameworkCore;
using PetPortal.BuildingBlocks.Application.IntegrationEvents;
using PetPortal.BuildingBlocks.Application.Outbox;
using PetPortal.BuildingBlocks.Infrastructure.Persistence;

namespace Billing.Infrastructure.Persistence;

public sealed class BillingDbContext(DbContextOptions<BillingDbContext> options) : DbContext(options), IMessagingDbContext
{
    public const string ConnectionStringName = "Billing";

    public DbSet<Invoice> Invoices => Set<Invoice>();

    public DbSet<Payment> Payments => Set<Payment>();

    public DbSet<PriceList> PriceLists => Set<PriceList>();

    public DbSet<BillableRecord> BillableRecords => Set<BillableRecord>();

    public DbSet<ProcessedEvent> ProcessedEvents => Set<ProcessedEvent>();

    public DbSet<OutboxMessage> OutboxMessages => Set<OutboxMessage>();

    public DbSet<ClinicInvoiceSequence> ClinicInvoiceSequences => Set<ClinicInvoiceSequence>();

    public override async Task<int> SaveChangesAsync(bool acceptAllChangesOnSuccess, CancellationToken cancellationToken = default)
    {
        var changedInvoices = ChangeTracker.Entries<Invoice>().Select(entry => entry.Entity).ToList();
        OutboxMessages.AddRange(InvoiceEventFactory.DrainMessages(changedInvoices));
        return await base.SaveChangesAsync(acceptAllChangesOnSuccess, cancellationToken);
    }

    public override int SaveChanges(bool acceptAllChangesOnSuccess) =>
        throw new NotSupportedException("Use SaveChangesAsync so invoice events reach the outbox.");

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        ArgumentNullException.ThrowIfNull(modelBuilder);
        modelBuilder.ApplyConfigurationsFromAssembly(typeof(BillingDbContext).Assembly);
        modelBuilder.ApplyConfigurationsFromAssembly(typeof(IMessagingDbContext).Assembly);
    }
}
