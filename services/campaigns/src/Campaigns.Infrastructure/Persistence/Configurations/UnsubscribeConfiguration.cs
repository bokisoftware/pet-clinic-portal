using Campaigns.Domain.Unsubscribes;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Campaigns.Infrastructure.Persistence.Configurations;

internal sealed class UnsubscribeConfiguration : IEntityTypeConfiguration<Unsubscribe>
{
    public void Configure(EntityTypeBuilder<Unsubscribe> builder)
    {
        builder.ToTable("unsubscribes");
        builder.HasKey(unsubscribe => new { unsubscribe.UserId, unsubscribe.ClinicId });
        builder.HasIndex(unsubscribe => unsubscribe.ClinicId);
    }
}
