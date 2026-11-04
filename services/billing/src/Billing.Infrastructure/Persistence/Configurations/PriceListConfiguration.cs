using Billing.Domain.Clinics;
using Billing.Domain.PriceLists;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Billing.Infrastructure.Persistence.Configurations;

internal sealed class PriceListConfiguration : IEntityTypeConfiguration<PriceList>
{
    public void Configure(EntityTypeBuilder<PriceList> builder)
    {
        builder.ToTable("price_lists");
        builder.HasKey(priceList => priceList.Id);
        builder.Property(priceList => priceList.Id).ValueGeneratedNever();
        builder.Property(priceList => priceList.Currency).HasMaxLength(ClinicCurrency.CodeLength).IsFixedLength();
        builder.Property(priceList => priceList.ClinicName).HasMaxLength(ClinicName.MaxLength);
        builder.Property(priceList => priceList.ClinicTimezone).HasMaxLength(ClinicTimeZone.MaxIdLength);
        builder.HasIndex(priceList => priceList.ClinicId).IsUnique();
        builder.OwnsMany(priceList => priceList.Items, items =>
        {
            items.ToTable("price_list_items");
            items.WithOwner().HasForeignKey("PriceListId");
            items.Property<int>("Id");
            items.HasKey("Id");
            items.Property(item => item.Code).HasMaxLength(PriceListRules.MaxCodeLength);
            items.Property(item => item.Name).HasMaxLength(PriceListRules.MaxNameLength);
        });
        builder.Navigation(priceList => priceList.Items).UsePropertyAccessMode(PropertyAccessMode.Field);
    }
}
