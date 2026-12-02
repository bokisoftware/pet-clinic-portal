using Billing.Core.Services;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Billing.Infrastructure.Data.Config;

internal sealed class ClinicInvoiceSequenceConfiguration : IEntityTypeConfiguration<ClinicInvoiceSequence>
{
    public void Configure(EntityTypeBuilder<ClinicInvoiceSequence> builder)
    {
        builder.ToTable("clinic_invoice_sequences");
        builder.HasKey(sequence => new { sequence.ClinicId, sequence.Year });
        builder.Property(sequence => sequence.Prefix).HasMaxLength(ClinicPrefix.MaxInitials);
    }
}
