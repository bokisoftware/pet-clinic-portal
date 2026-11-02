using Campaigns.Api.Application.Access;
using Campaigns.Api.Application.Persistence;
using Campaigns.Api.Domain;
using Microsoft.EntityFrameworkCore;

namespace Campaigns.Api.Application.Tracking;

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

        var campaign = await store.Campaigns.AsNoTracking().FirstAsync(candidate => candidate.Id == delivery.CampaignId, cancellationToken);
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

        var campaign = await store.Campaigns.AsNoTracking().FirstAsync(candidate => candidate.Id == delivery.CampaignId, cancellationToken);
        var done = await store.Unsubscribes.AnyAsync(
            unsubscribe => unsubscribe.UserId == delivery.UserId && unsubscribe.ClinicId == campaign.ClinicId,
            cancellationToken);
        return new UnsubscribeInfo(campaign.ClinicName ?? "this clinic", done);
    }

    public async Task<UnsubscribeInfo?> UnsubscribeAsync(string token, CancellationToken cancellationToken)
    {
        var delivery = await FindAsync(token, cancellationToken);
        if (delivery is null)
        {
            return null;
        }

        var campaign = await store.Campaigns.AsNoTracking().FirstAsync(candidate => candidate.Id == delivery.CampaignId, cancellationToken);
        var now = timeProvider.GetUtcNow();
        var exists = await store.Unsubscribes.AnyAsync(
            unsubscribe => unsubscribe.UserId == delivery.UserId && unsubscribe.ClinicId == campaign.ClinicId,
            cancellationToken);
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
        ArgumentNullException.ThrowIfNull(caller);
        var delivery = await store.Deliveries.AsNoTracking()
            .FirstOrDefaultAsync(candidate => candidate.Id == deliveryId && candidate.UserId == caller.UserId, cancellationToken)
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

        return await store.Deliveries.AsNoTracking().FirstOrDefaultAsync(delivery => delivery.Token == token, cancellationToken);
    }
}
