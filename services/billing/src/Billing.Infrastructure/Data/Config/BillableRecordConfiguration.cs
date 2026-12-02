using Billing.Core.Entities;
using Billing.Core.Services;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Billing.Infrastructure.Data.Config;

internal sealed class BillableRecordConfiguration : IEntityTypeConfiguration<BillableRecord>
{
    public void Configure(EntityTypeBuilder<BillableRecord> builder)
    {
        builder.ToTable("billable_records");
        builder.HasKey(record => record.Id);
        builder.Property(record => record.Id).ValueGeneratedNever();
        builder.Property(record => record.SourceKey).HasMaxLength(BillableRecord.MaxSourceKeyLength);
        builder.Property(record => record.Code).HasMaxLength(PriceListRules.MaxCodeLength);
        builder.Property(record => record.Description).HasMaxLength(InvoiceLineSpec.MaxDescriptionLength);
        builder.Ignore(record => record.IsAttached);
        builder.HasIndex(record => record.SourceKey).IsUnique();
        builder.HasIndex(record => new { record.PetId, record.OccurredAt });
    }
}
