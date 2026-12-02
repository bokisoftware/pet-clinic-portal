using Campaigns.Api.Controllers;
using Campaigns.Core.Dtos;
using Campaigns.Core.Entities;
using Campaigns.Core.Models;

namespace Campaigns.Api;

public static class ResponseMapping
{
    public static CampaignResponse ToResponse(this CampaignView view)
    {
        var campaign = view.Campaign;
        return new CampaignResponse(
            campaign.Id,
            campaign.ClinicId,
            campaign.ClinicName,
            campaign.Name,
            campaign.Status,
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
        return new CampaignContent(
            request.Name ?? string.Empty,
            request.Audience.ToDomain() ?? Core.Entities.AudienceFilter.Everyone,
            request.Channels?.InApp ?? true,
            request.Channels?.Email ?? true,
            request.Subject ?? string.Empty,
            request.Body ?? string.Empty,
            request.CtaLabel,
            request.CtaUrl);
    }

    public static CampaignPatch ToPatch(this UpdateCampaignRequest request)
    {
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

    public static Core.Dtos.AudienceFilter ToContract(this Core.Entities.AudienceFilter audience)
    {
        return new Core.Dtos.AudienceFilter
        {
            Species = audience.Species,
            VaccinationDue = audience.VaccinationDue,
            NoVisitForMonths = audience.NoVisitForMonths,
            UpcomingAppointment = audience.UpcomingAppointment,
            OwnerUserIds = audience.OwnerUserIds,
        };
    }

    public static Core.Entities.AudienceFilter? ToDomain(this Core.Dtos.AudienceFilter? audience) =>
        audience is null
            ? null
            : new Core.Entities.AudienceFilter
            {
                Species = audience.Species,
                VaccinationDue = audience.VaccinationDue,
                NoVisitForMonths = audience.NoVisitForMonths,
                UpcomingAppointment = audience.UpcomingAppointment,
                OwnerUserIds = audience.OwnerUserIds,
            };

    public static Core.Entities.AudienceFilter ToFilter(this AudiencePreviewQuery query) =>
        new()
        {
            Species = query.Species,
            VaccinationDue = query.VaccinationDue,
            NoVisitForMonths = query.NoVisitForMonths,
            UpcomingAppointment = query.UpcomingAppointment,
            OwnerUserIds = query.OwnerUserIds,
        };
}
