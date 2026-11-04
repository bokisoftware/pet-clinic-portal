using System.Text.Json;
using Campaigns.Domain;
using Campaigns.Domain.Campaigns;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.ChangeTracking;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Campaigns.Infrastructure.Persistence.Configurations;

internal sealed class CampaignConfiguration : IEntityTypeConfiguration<Campaign>
{
    private const int MaxStatusLength = 16;

    private static readonly JsonSerializerOptions AudienceJson = new(JsonSerializerDefaults.Web)
    {
        DefaultIgnoreCondition = System.Text.Json.Serialization.JsonIgnoreCondition.WhenWritingNull,
    };

    public void Configure(EntityTypeBuilder<Campaign> builder)
    {
        builder.ToTable("campaigns");
        builder.HasKey(campaign => campaign.Id);
        builder.Property(campaign => campaign.Id).ValueGeneratedNever();
        builder.Property(campaign => campaign.ClinicName).HasMaxLength(Campaign.MaxClinicNameLength);
        builder.Property(campaign => campaign.Name).HasMaxLength(CampaignContent.MaxNameLength);
        builder.Property(campaign => campaign.Subject).HasMaxLength(CampaignContent.MaxSubjectLength);
        builder.Property(campaign => campaign.Body).HasMaxLength(CampaignContent.MaxBodyLength);
        builder.Property(campaign => campaign.CtaLabel).HasMaxLength(CampaignContent.MaxCtaLabelLength);
        builder.Property(campaign => campaign.CtaUrl).HasMaxLength(CampaignContent.MaxCtaUrlLength);
        builder.Property(campaign => campaign.DemoSession).HasMaxLength(Campaign.MaxDemoSessionLength);
        builder.Property(campaign => campaign.InApp).HasColumnName("channel_in_app");
        builder.Property(campaign => campaign.Email).HasColumnName("channel_email");
        builder.Property(campaign => campaign.Status)
            .HasConversion(status => status.ToName(), name => DomainNames.ParseCampaignStatus(name))
            .HasMaxLength(MaxStatusLength);
        builder.Property(campaign => campaign.Audience)
            .HasColumnType("jsonb")
            .HasConversion(
                audience => JsonSerializer.Serialize(audience, AudienceJson),
                json => JsonSerializer.Deserialize<AudienceFilter>(json, AudienceJson) ?? AudienceFilter.Everyone,
                new ValueComparer<AudienceFilter>(
                    (left, right) => left != null && left.SameAs(right),
                    audience => JsonSerializer.Serialize(audience, AudienceJson).GetHashCode(StringComparison.Ordinal),
                    audience => audience));
        builder.Ignore(campaign => campaign.IsEditable);
        builder.Property<uint>("Version").IsRowVersion();
        builder.HasIndex(campaign => new { campaign.ClinicId, campaign.CreatedAt });
        builder.HasIndex(campaign => new { campaign.Status, campaign.ScheduledAt });
        builder.HasIndex(campaign => campaign.DemoSession).HasFilter("demo_session IS NOT NULL");
    }
}
