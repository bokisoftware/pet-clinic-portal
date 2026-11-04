using Campaigns.Domain;
using Campaigns.Domain.Campaigns;
using Campaigns.Domain.Deliveries;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Campaigns.Infrastructure.Persistence.Configurations;

internal sealed class DeliveryConfiguration : IEntityTypeConfiguration<Delivery>
{
    private const int MaxNameLength = 16;

    public void Configure(EntityTypeBuilder<Delivery> builder)
    {
        builder.ToTable("deliveries");
        builder.HasKey(delivery => delivery.Id);
        builder.Property(delivery => delivery.Id).ValueGeneratedNever();
        builder.Property(delivery => delivery.Email).HasMaxLength(Delivery.MaxEmailLength);
        builder.Property(delivery => delivery.DisplayName).HasMaxLength(Delivery.MaxDisplayNameLength);
        builder.Property(delivery => delivery.Error).HasMaxLength(Delivery.MaxErrorLength);
        builder.Property(delivery => delivery.Token).HasMaxLength(Delivery.TokenLength);
        builder.Property(delivery => delivery.Channel)
            .HasConversion(channel => channel.ToName(), name => DomainNames.ParseChannel(name))
            .HasMaxLength(MaxNameLength);
        builder.Property(delivery => delivery.Status)
            .HasConversion(status => status.ToName(), name => DomainNames.ParseDeliveryStatus(name))
            .HasMaxLength(MaxNameLength);
        builder.HasIndex(delivery => delivery.Token).IsUnique();
        builder.HasIndex(delivery => new { delivery.CampaignId, delivery.Status });
        builder.HasIndex(delivery => delivery.UserId);
        builder.HasOne<Campaign>()
            .WithMany()
            .HasForeignKey(delivery => delivery.CampaignId)
            .OnDelete(DeleteBehavior.Cascade);
    }
}
