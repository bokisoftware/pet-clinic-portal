using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Billing.Api.Infrastructure.Persistence.Configurations;

internal sealed class ClinicInvoiceSequenceConfiguration : IEntityTypeConfiguration<ClinicInvoiceSequence>
{
    public void Configure(EntityTypeBuilder<ClinicInvoiceSequence> builder)
    {
        builder.ToTable("clinic_invoice_sequences");
        builder.HasKey(sequence => new { sequence.ClinicId, sequence.Year });
    }
}
