using Campaigns.Api.Application.Campaigns;
using Campaigns.Api.Application.Mail;
using Campaigns.Api.Domain;

namespace Campaigns.Api.Http.Contracts;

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
            campaign.Status,
            campaign.Audience,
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
            request.Audience ?? AudienceFilter.Everyone,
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
            request.Audience,
            request.Channels?.InApp,
            request.Channels?.Email,
            request.Subject,
            request.Body,
            request.CtaLabel,
            request.CtaUrl);
    }

    public static MailboxItemResponse ToItem(this MailboxSummary summary)
    {
        ArgumentNullException.ThrowIfNull(summary);
        return new MailboxItemResponse(summary.Id, summary.From, summary.Subject, summary.Snippet, summary.ReceivedAt, summary.Read);
    }

    public static MailboxMessageResponse ToResponse(this MailboxMessage message)
    {
        ArgumentNullException.ThrowIfNull(message);
        return new MailboxMessageResponse(
            message.Id,
            message.From,
            string.Join(", ", message.To),
            message.Subject,
            message.ReceivedAt,
            message.Html,
            message.Text);
    }
}
