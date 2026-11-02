using Campaigns.Api.Application.Mail;
using Campaigns.Api.Application.Tracking;
using Campaigns.Api.Domain;
using Microsoft.Extensions.Options;

namespace Campaigns.Api.Application.Campaigns;

public sealed class CampaignMail(TrackingLinks links, IOptions<CampaignsOptions> options)
{
    public const string FallbackClinicName = "Pet Portal";
    public const string TestPrefix = "[Test] ";

    private readonly CampaignsOptions _options = options.Value;

    public static string TitleFor(Campaign campaign, Delivery delivery)
    {
        ArgumentNullException.ThrowIfNull(campaign);
        ArgumentNullException.ThrowIfNull(delivery);
        return delivery.IsTest ? TestPrefix + campaign.Subject : campaign.Subject;
    }

    public OutgoingEmail Compose(Campaign campaign, Delivery delivery)
    {
        ArgumentNullException.ThrowIfNull(campaign);
        ArgumentNullException.ThrowIfNull(delivery);
        var clinicName = campaign.ClinicName ?? FallbackClinicName;
        var subject = TitleFor(campaign, delivery);
        var unsubscribe = links.Unsubscribe(delivery.Token);
        var content = new EmailContent(
            clinicName,
            subject,
            campaign.Body,
            campaign.CtaLabel,
            campaign.CtaUrl is null ? null : links.Absolute(campaign.CtaUrl),
            links.Open(delivery.Token),
            unsubscribe,
            _options.DemoMode);
        var rendered = EmailTemplate.Render(content, link => links.Click(delivery.Token, link).AbsoluteUri);
        return new OutgoingEmail(
            clinicName,
            _options.FromAddress,
            delivery.Email ?? string.Empty,
            delivery.DisplayName,
            subject,
            rendered.Html,
            rendered.Text,
            unsubscribe);
    }

    public OutgoingEmail Transactional(string? clinicName, string toAddress, string toName, string subject, string body)
    {
        var name = string.IsNullOrWhiteSpace(clinicName) ? FallbackClinicName : clinicName;
        var content = new EmailContent(name, subject, body, "Open Pet Portal", links.Home.AbsoluteUri, null, null, _options.DemoMode);
        var rendered = EmailTemplate.Render(content, link => link);
        return new OutgoingEmail(name, _options.FromAddress, toAddress, toName, subject, rendered.Html, rendered.Text);
    }
}
