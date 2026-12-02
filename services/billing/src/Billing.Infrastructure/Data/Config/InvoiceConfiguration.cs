using Billing.Core.Constants;
using Billing.Core.Entities;
using Billing.Core.Services;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Billing.Infrastructure.Data.Config;

internal sealed class InvoiceConfiguration : IEntityTypeConfiguration<Invoice>
{
    private const int MaxStatusLength = 16;

    public void Configure(EntityTypeBuilder<Invoice> builder)
    {
        builder.ToTable("invoices");
        builder.HasKey(invoice => invoice.Id);
        builder.Property(invoice => invoice.Id).ValueGeneratedNever();
        builder.Property(invoice => invoice.Number).HasMaxLength(InvoiceNumber.MaxLength);
        builder.Property(invoice => invoice.PetName).HasMaxLength(Invoice.MaxPetNameLength);
        builder.Property(invoice => invoice.ClinicName).HasMaxLength(ClinicName.MaxLength);
        builder.Property(invoice => invoice.Currency).HasMaxLength(ClinicCurrency.CodeLength).IsFixedLength();
        builder.Property(invoice => invoice.Status)
            .HasConversion(status => status.ToName(), name => InvoiceStatusNames.Parse(name))
            .HasMaxLength(MaxStatusLength);
        builder.Property<uint>("Version").IsRowVersion();
        builder.Ignore(invoice => invoice.PendingStatusChanges);

        builder.Property(invoice => invoice.ClinicTimezone).HasMaxLength(ClinicTimeZone.MaxIdLength);
        builder.Ignore(invoice => invoice.IsFollowUp);
        builder.HasIndex(invoice => invoice.AppointmentId)
            .IsUnique()
            .HasFilter("follow_up_of_invoice_id IS NULL");
        builder.HasIndex(invoice => invoice.FollowUpOfInvoiceId);
        builder.HasIndex(invoice => new { invoice.ClinicId, invoice.Number }).IsUnique();
        builder.HasIndex(invoice => new { invoice.ClinicId, invoice.Status });
        builder.HasIndex(invoice => invoice.OwnerUserId);
        builder.HasIndex(invoice => new { invoice.PetId, invoice.ServiceDate });
        builder.HasIndex(invoice => new { invoice.Status, invoice.AppointmentEndsAt, invoice.ReceivedAt });

        builder.HasMany(invoice => invoice.Lines)
            .WithOne()
            .HasForeignKey("InvoiceId")
            .IsRequired()
            .OnDelete(DeleteBehavior.Cascade);
        builder.Navigation(invoice => invoice.Lines).UsePropertyAccessMode(PropertyAccessMode.Field);

        builder.HasOne(invoice => invoice.Payment)
            .WithOne()
            .HasForeignKey<Payment>("InvoiceId")
            .IsRequired()
            .OnDelete(DeleteBehavior.Cascade);
    }
}
