using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using PetPortal.BuildingBlocks.Application.IntegrationEvents;

namespace PetPortal.BuildingBlocks.Infrastructure.Persistence.Configurations;

internal sealed class ProcessedEventConfiguration : IEntityTypeConfiguration<ProcessedEvent>
{
    private const int MaxEventTypeLength = 120;

    public void Configure(EntityTypeBuilder<ProcessedEvent> builder)
    {
        builder.ToTable("processed_events");
        builder.HasKey(processed => processed.EventId);
        builder.Property(processed => processed.EventId).ValueGeneratedNever();
        builder.Property(processed => processed.EventType).HasMaxLength(MaxEventTypeLength);
    }
}
