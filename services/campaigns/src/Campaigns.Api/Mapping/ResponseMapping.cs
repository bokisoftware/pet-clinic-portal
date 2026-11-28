using Campaigns.Application.Campaigns;
using Campaigns.Contracts.Campaigns;
using Campaigns.Domain.Campaigns;

namespace Campaigns.Api.Mapping;

public static class ResponseMapping
{
    public static CampaignResponse ToResponse(this CampaignView view)
    {
        ArgumentNullException.ThrowIfNull(view);
        var campaign = view.Campaign;
        return new CampaignResponse(
            campaign.Id,
            campaign.ClinicId,
            campaign.ClinicName,
            campaign.Name,
            campaign.Status.ToContract(),
            campaign.Audience.ToContract(),
            new ChannelsResponse(campaign.InApp, campaign.Email),
            campaign.Subject,
            campaign.Body,
            campaign.CtaLabel,
            campaign.CtaUrl,
            campaign.ScheduledAt,
            campaign.SentAt,
            campaign.CreatedBy,
            campaign.CreatedAt,
            campaign.UpdatedAt,
            view.Summary);
    }

    public static CampaignContent ToContent(this CreateCampaignRequest request)
    {
        ArgumentNullException.ThrowIfNull(request);
        return new CampaignContent(
            request.Name ?? string.Empty,
            request.Audience.ToDomain() ?? Domain.Campaigns.AudienceFilter.Everyone,
            request.Channels?.InApp ?? true,
            request.Channels?.Email ?? true,
            request.Subject ?? string.Empty,
            request.Body ?? string.Empty,
            request.CtaLabel,
            request.CtaUrl);
    }

    public static CampaignPatch ToPatch(this UpdateCampaignRequest request)
    {
        ArgumentNullException.ThrowIfNull(request);
        return new CampaignPatch(
            request.Name,
            request.Audience.ToDomain(),
            request.Channels?.InApp,
            request.Channels?.Email,
            request.Subject,
            request.Body,
            request.CtaLabel,
            request.CtaUrl);
    }

    public static Contracts.Campaigns.CampaignStatus ToContract(this Domain.Campaigns.CampaignStatus status) => status switch
    {
        Domain.Campaigns.CampaignStatus.Draft => Contracts.Campaigns.CampaignStatus.Draft,
        Domain.Campaigns.CampaignStatus.Scheduled => Contracts.Campaigns.CampaignStatus.Scheduled,
        Domain.Campaigns.CampaignStatus.Sending => Contracts.Campaigns.CampaignStatus.Sending,
        Domain.Campaigns.CampaignStatus.Sent => Contracts.Campaigns.CampaignStatus.Sent,
        Domain.Campaigns.CampaignStatus.Cancelled => Contracts.Campaigns.CampaignStatus.Cancelled,
        _ => throw new ArgumentOutOfRangeException(nameof(status), status, null),
    };

    public static Contracts.Campaigns.AudienceFilter ToContract(this Domain.Campaigns.AudienceFilter audience)
    {
        ArgumentNullException.ThrowIfNull(audience);
        return new Contracts.Campaigns.AudienceFilter
        {
            Species = audience.Species,
            VaccinationDue = audience.VaccinationDue,
            NoVisitForMonths = audience.NoVisitForMonths,
            UpcomingAppointment = audience.UpcomingAppointment,
            OwnerUserIds = audience.OwnerUserIds,
        };
    }

    public static Domain.Campaigns.AudienceFilter? ToDomain(this Contracts.Campaigns.AudienceFilter? audience) =>
        audience is null
            ? null
            : new Domain.Campaigns.AudienceFilter
            {
                Species = audience.Species,
                VaccinationDue = audience.VaccinationDue,
                NoVisitForMonths = audience.NoVisitForMonths,
                UpcomingAppointment = audience.UpcomingAppointment,
            OwnerUserIds = audience.OwnerUserIds,
            };
}
