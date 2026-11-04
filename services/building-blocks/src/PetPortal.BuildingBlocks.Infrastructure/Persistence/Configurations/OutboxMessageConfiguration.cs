using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using PetPortal.BuildingBlocks.Application.Outbox;

namespace PetPortal.BuildingBlocks.Infrastructure.Persistence.Configurations;

internal sealed class OutboxMessageConfiguration : IEntityTypeConfiguration<OutboxMessage>
{
    private const int MaxNameLength = 120;

    public void Configure(EntityTypeBuilder<OutboxMessage> builder)
    {
        builder.ToTable("outbox_messages");
        builder.HasKey(message => message.Id);
        builder.Property(message => message.Id).ValueGeneratedNever();
        builder.Property(message => message.Sequence).UseIdentityByDefaultColumn();
        builder.Property(message => message.Topic).HasMaxLength(MaxNameLength);
        builder.Property(message => message.MessageKey).HasMaxLength(MaxNameLength);
        builder.Property(message => message.EventType).HasMaxLength(MaxNameLength);
        builder.Property(message => message.Traceparent).HasMaxLength(OutboxMessage.MaxTraceparentLength);
        builder.Property(message => message.LastError).HasMaxLength(OutboxMessage.MaxErrorLength);
        builder.Ignore(message => message.IsDead);
        builder.HasIndex(message => message.Sequence)
            .HasDatabaseName("ix_outbox_messages_unpublished")
            .HasFilter("published_at IS NULL AND dead_at IS NULL");
    }
}
