using Billing.Core.Entities;
using Billing.Core.Services;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Billing.Infrastructure.Data.Config;

internal sealed class PaymentConfiguration : IEntityTypeConfiguration<Payment>
{
    public void Configure(EntityTypeBuilder<Payment> builder)
    {
        builder.ToTable("payments");
        builder.HasKey(payment => payment.Id);
        builder.Property(payment => payment.Id).ValueGeneratedNever();
        builder.Property(payment => payment.Method).HasMaxLength(Payment.MaxMethodLength);
        builder.Property(payment => payment.Reference).HasMaxLength(Payment.MaxReferenceLength);
        builder.Property(payment => payment.Currency).HasMaxLength(ClinicCurrency.CodeLength).IsFixedLength();
    }
}
