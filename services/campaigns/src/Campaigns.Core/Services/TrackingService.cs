using Campaigns.Core.Entities;
using Campaigns.Core.Interfaces;
using Campaigns.Core.Models;
using Microsoft.Extensions.Options;
using PetPortal.Primitives;

namespace Campaigns.Core.Services;

public sealed class TrackingService(ICampaignStore store, TrackingLinks links, TimeProvider timeProvider)
{
    public const int MaxTokenLength = 64;

    public async Task RecordOpenAsync(string token, string? userAgent, CancellationToken cancellationToken)
    {
        var delivery = await FindAsync(token, cancellationToken);
        if (delivery is not { Channel: DeliveryChannel.Email })
        {
            return;
        }

        store.DeliveryEvents.Add(DeliveryEvent.Create(delivery.Id, DeliveryEventKind.Opened, timeProvider.GetUtcNow(), userAgent: userAgent));
        await store.SaveChangesAsync(cancellationToken);
    }

    public async Task<Uri> RecordClickAsync(string token, string? link, string? userAgent, CancellationToken cancellationToken)
    {
        var delivery = await FindAsync(token, cancellationToken);
        if (delivery is null || string.IsNullOrEmpty(link))
        {
            return links.Home;
        }

        var campaign = await CampaignOfAsync(delivery, cancellationToken);
        if (!links.LinksOf(campaign).Contains(link, StringComparer.Ordinal))
        {
            return links.Home;
        }

        store.DeliveryEvents.Add(DeliveryEvent.Create(delivery.Id, DeliveryEventKind.Clicked, timeProvider.GetUtcNow(), link, userAgent));
        await store.SaveChangesAsync(cancellationToken);
        return new Uri(link);
    }

    public async Task<UnsubscribeInfo?> FindUnsubscribeAsync(string token, CancellationToken cancellationToken)
    {
        var delivery = await FindAsync(token, cancellationToken);
        if (delivery is null)
        {
            return null;
        }

        var campaign = await CampaignOfAsync(delivery, cancellationToken);
        var done = await store.Unsubscribes.ExistsAsync(delivery.UserId, campaign.ClinicId, cancellationToken);
        return new UnsubscribeInfo(campaign.ClinicName ?? "this clinic", done);
    }

    public async Task<UnsubscribeInfo?> UnsubscribeAsync(string token, CancellationToken cancellationToken)
    {
        var delivery = await FindAsync(token, cancellationToken);
        if (delivery is null)
        {
            return null;
        }

        var campaign = await CampaignOfAsync(delivery, cancellationToken);
        var now = timeProvider.GetUtcNow();
        var exists = await store.Unsubscribes.ExistsAsync(delivery.UserId, campaign.ClinicId, cancellationToken);
        if (!exists)
        {
            store.Unsubscribes.Add(new Unsubscribe(delivery.UserId, campaign.ClinicId, now));
            store.DeliveryEvents.Add(DeliveryEvent.Create(delivery.Id, DeliveryEventKind.Unsubscribed, now));
            await store.SaveChangesAsync(cancellationToken);
        }

        return new UnsubscribeInfo(campaign.ClinicName ?? "this clinic", true);
    }

    public async Task RecordInAppClickAsync(Caller caller, Guid deliveryId, string? link, CancellationToken cancellationToken)
    {
        var delivery = await store.Deliveries.FindForUserAsync(deliveryId, caller.UserId, cancellationToken)
            ?? throw new ResourceNotFoundException($"Delivery {deliveryId} was not found.");
        if (link is { Length: > DeliveryEvent.MaxLinkLength })
        {
            throw new DomainValidationException("link", $"Use at most {DeliveryEvent.MaxLinkLength} characters.");
        }

        store.DeliveryEvents.Add(DeliveryEvent.Create(delivery.Id, DeliveryEventKind.Clicked, timeProvider.GetUtcNow(), link));
        await store.SaveChangesAsync(cancellationToken);
    }

    private async Task<Delivery?> FindAsync(string token, CancellationToken cancellationToken)
    {
        if (string.IsNullOrEmpty(token) || token.Length > MaxTokenLength)
        {
            return null;
        }

        return await store.Deliveries.FindByTokenAsync(token, cancellationToken);
    }

    private async Task<Campaign> CampaignOfAsync(Delivery delivery, CancellationToken cancellationToken) =>
        await store.Campaigns.FindAsync(delivery.CampaignId, cancellationToken)
            ?? throw new InvalidOperationException($"Campaign {delivery.CampaignId} of delivery {delivery.Id} does not exist.");
}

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
        return CampaignContent.IsAppPath(link) ? new Uri(Home, link.TrimStart('/')).AbsoluteUri : link;
    }

    public IReadOnlyList<string> LinksOf(Campaign campaign)
    {
        var links = new List<string>();
        if (campaign.CtaUrl is { } cta)
        {
            links.Add(Absolute(cta));
        }

        links.AddRange(EmailTemplate.LinksIn(campaign.Body));
        return links.Distinct(StringComparer.Ordinal).ToList();
    }
}
