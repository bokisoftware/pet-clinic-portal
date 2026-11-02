using Campaigns.Api.Application.Mail;
using Campaigns.Api.Domain;
using Microsoft.Extensions.Options;

namespace Campaigns.Api.Application.Tracking;

public sealed class TrackingLinks(IOptions<CampaignsOptions> options)
{
    public const string RoutePrefix = "api/campaigns/t";

    public Uri Home => options.Value.PublicBase;

    public Uri Open(string token) => new(Home, $"{RoutePrefix}/o/{Uri.EscapeDataString(token)}.gif");

    public Uri Click(string token, string link) =>
        new(Home, $"{RoutePrefix}/c/{Uri.EscapeDataString(token)}?u={Uri.EscapeDataString(link)}");

    public Uri Unsubscribe(string token) => new(Home, $"{RoutePrefix}/u/{Uri.EscapeDataString(token)}");

    public string Absolute(string link)
    {
        ArgumentNullException.ThrowIfNull(link);
        return CampaignContent.IsAppPath(link) ? new Uri(Home, link.TrimStart('/')).AbsoluteUri : link;
    }

    public IReadOnlyList<string> LinksOf(Campaign campaign)
    {
        ArgumentNullException.ThrowIfNull(campaign);
        var links = new List<string>();
        if (campaign.CtaUrl is { } cta)
        {
            links.Add(Absolute(cta));
        }

        links.AddRange(EmailTemplate.LinksIn(campaign.Body));
        return links.Distinct(StringComparer.Ordinal).ToList();
    }
}
