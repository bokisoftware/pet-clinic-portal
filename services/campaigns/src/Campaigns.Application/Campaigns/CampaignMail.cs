using Campaigns.Application.Mail;
using Campaigns.Application.Tracking;
using Campaigns.Domain.Campaigns;
using Campaigns.Domain.Deliveries;
using Microsoft.Extensions.Options;

namespace Campaigns.Application.Campaigns;

public sealed class CampaignMail(TrackingLinks links, IOptions<CampaignsOptions> options, IOptions<MailOptions> mail)
{
    public const string FallbackClinicName = "Pet Portal";
    public const string TestPrefix = "[Test] ";

    private readonly CampaignsOptions _options = options.Value;

    private readonly MailOptions _mail = mail.Value;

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
            SenderName(campaign.ClinicName),
            FromAddress,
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
        return new OutgoingEmail(SenderName(clinicName), FromAddress, toAddress, toName, subject, rendered.Html, rendered.Text);
    }

    private string FromAddress => _mail.FromAddress.Trim();

    private string SenderName(string? clinicName) =>
        string.IsNullOrWhiteSpace(clinicName) ? _mail.SenderName ?? FallbackClinicName : clinicName;
}
