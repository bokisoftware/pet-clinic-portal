using Campaigns.Api.Domain;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Campaigns.Api.Infrastructure.Persistence.Configurations;

internal sealed class UnsubscribeConfiguration : IEntityTypeConfiguration<Unsubscribe>
{
    public void Configure(EntityTypeBuilder<Unsubscribe> builder)
    {
        builder.ToTable("unsubscribes");
        builder.HasKey(unsubscribe => new { unsubscribe.UserId, unsubscribe.ClinicId });
        builder.HasIndex(unsubscribe => unsubscribe.ClinicId);
    }
}
