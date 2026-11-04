using Billing.Domain.BillableRecords;
using Billing.Domain.Invoices;
using Billing.Domain.PriceLists;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Billing.Infrastructure.Persistence.Configurations;

internal sealed class InvoiceLineConfiguration : IEntityTypeConfiguration<InvoiceLine>
{
    public void Configure(EntityTypeBuilder<InvoiceLine> builder)
    {
        builder.ToTable("invoice_lines");
        builder.HasKey(line => line.Id);
        builder.Property(line => line.Id).ValueGeneratedNever();
        builder.Property(line => line.Code).HasMaxLength(PriceListRules.MaxCodeLength);
        builder.Property(line => line.Description).HasMaxLength(InvoiceLineSpec.MaxDescriptionLength);
        builder.Property(line => line.SourceKey).HasMaxLength(BillableRecord.MaxSourceKeyLength);
        builder.Ignore(line => line.TotalCents);
    }
}
