using Campaigns.Core.Constants;
using Campaigns.Core.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Campaigns.Infrastructure.Data.Config;

internal sealed class DeliveryEventConfiguration : IEntityTypeConfiguration<DeliveryEvent>
{
    private const int MaxKindLength = 16;

    public void Configure(EntityTypeBuilder<DeliveryEvent> builder)
    {
        builder.ToTable("delivery_events");
        builder.HasKey(item => item.Id);
        builder.Property(item => item.Id).UseIdentityByDefaultColumn();
        builder.Property(item => item.Kind)
            .HasConversion(kind => kind.ToName(), name => DomainNames.ParseEventKind(name))
            .HasMaxLength(MaxKindLength);
        builder.Property(item => item.Link).HasMaxLength(DeliveryEvent.MaxLinkLength);
        builder.Property(item => item.UserAgent).HasMaxLength(DeliveryEvent.MaxUserAgentLength);
        builder.HasIndex(item => new { item.DeliveryId, item.Kind });
        builder.HasOne<Delivery>()
            .WithMany()
            .HasForeignKey(item => item.DeliveryId)
            .OnDelete(DeleteBehavior.Cascade);
    }
}
