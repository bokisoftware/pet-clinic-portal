using Campaigns.Core.Dtos;
using Campaigns.Core.Entities;
using Campaigns.Core.Interfaces;
using Campaigns.Core.Models;
using Microsoft.Extensions.Options;

namespace Campaigns.Core.Services;

public sealed class CampaignStatsService(
    CampaignReader reader,
    ICampaignStatsQueries stats,
    IOptions<CampaignsOptions> options,
    TimeProvider timeProvider)
{
    public async Task<CampaignStats> GetAsync(Caller caller, Guid id, CancellationToken cancellationToken)
    {
        var campaign = await reader.ManagedAsync(caller, id, cancellationToken);
        var deliveries = await stats.DeliveriesAsync(campaign.Id, cancellationToken);
        var events = await stats.EventsAsync(campaign.Id, cancellationToken);
        return CampaignStatsCalculator.Calculate(deliveries, events, campaign.SentAt, timeProvider.GetUtcNow(), options.Value.PublicBaseUrl);
    }
}

public static class CampaignStatsCalculator
{
    public const int MaxDailyPoints = 90;
    public static readonly TimeSpan HourlyWindow = TimeSpan.FromHours(48);

    public static CampaignStats Calculate(
        IReadOnlyCollection<DeliveryFacts> deliveries,
        IReadOnlyCollection<EventFacts> events,
        DateTimeOffset? sentAt,
        DateTimeOffset now,
        string? publicBaseUrl = null)
    {
        var byId = deliveries.ToDictionary(delivery => delivery.Id);
        var known = events.Where(item => byId.ContainsKey(item.DeliveryId)).ToList();
        var email = deliveries.Where(delivery => delivery.Channel == DeliveryChannel.Email).ToList();
        var inApp = deliveries.Where(delivery => delivery.Channel == DeliveryChannel.InApp).ToList();

        var emailStats = new EmailStats(
            Count(email, DeliveryStatus.Sent),
            Count(email, DeliveryStatus.Failed),
            Reached(email, known, DeliveryEventKind.Opened),
            Reached(email, known, DeliveryEventKind.Clicked),
            Reached(email, known, DeliveryEventKind.Unsubscribed));
        var inAppStats = new InAppStats(
            Count(inApp, DeliveryStatus.Sent),
            Reached(inApp, known, DeliveryEventKind.Opened),
            Reached(inApp, known, DeliveryEventKind.Clicked));
        var rates = new StatsRates(
            Ratio(emailStats.Opened, emailStats.Sent),
            Ratio(emailStats.Clicked, emailStats.Sent),
            Ratio(inAppStats.Read, inAppStats.Sent),
            Ratio(inAppStats.Clicked, inAppStats.Sent));
        var links = known
            .Where(item => item.Kind == DeliveryEventKind.Clicked && item.Link is not null)
            .GroupBy(item => SameLink(item.Link!, publicBaseUrl), StringComparer.Ordinal)
            .Select(group => new LinkStats(group.Key, group.Count(), group.Select(item => byId[item.DeliveryId].UserId).Distinct().Count()))
            .OrderByDescending(link => link.Clicks)
            .ThenBy(link => link.Url, StringComparer.Ordinal)
            .ToList();

        return new CampaignStats(
            deliveries.Select(delivery => delivery.UserId).Distinct().Count(),
            PeopleCounting.Of(deliveries, known),
            emailStats,
            inAppStats,
            rates,
            links,
            sentAt is { } start ? Timeline(known, byId, start, now) : []);
    }

    public static string SameLink(string link, string? publicBaseUrl)
    {
        if (publicBaseUrl is null
            || !Uri.TryCreate(publicBaseUrl, UriKind.Absolute, out var origin)
            || !Uri.TryCreate(link, UriKind.Absolute, out var target)
            || !Uri.Compare(origin, target, UriComponents.SchemeAndServer, UriFormat.Unescaped, StringComparison.OrdinalIgnoreCase).Equals(0))
        {
            return link;
        }

        return target.PathAndQuery + target.Fragment;
    }

    public static double Ratio(int part, int whole) => whole == 0 ? 0 : Math.Round((double)part / whole, 4);

    private static int Count(List<DeliveryFacts> deliveries, DeliveryStatus status) =>
        deliveries.Count(delivery => delivery.Status == status);

    private static int Reached(List<DeliveryFacts> deliveries, List<EventFacts> events, DeliveryEventKind kind)
    {
        var ids = deliveries.Select(delivery => delivery.Id).ToHashSet();
        return events.Where(item => item.Kind == kind && ids.Contains(item.DeliveryId)).Select(item => item.DeliveryId).Distinct().Count();
    }

    private static List<TimelinePoint> Timeline(
        List<EventFacts> events,
        Dictionary<Guid, DeliveryFacts> deliveries,
        DateTimeOffset sentAt,
        DateTimeOffset now)
    {
        var start = FloorHour(sentAt);
        var hourlyEnd = start + HourlyWindow;
        var dailyEnd = hourlyEnd + TimeSpan.FromDays(MaxDailyPoints);
        var last = events.Select(item => item.At).Append(now).Max();
        if (last > dailyEnd)
        {
            last = dailyEnd - TimeSpan.FromTicks(1);
        }

        var firstOpens = events
            .Where(item => item.Kind == DeliveryEventKind.Opened)
            .GroupBy(item => item.DeliveryId)
            .Select(group => group.MinBy(item => item.At)!)
            .ToList();
        var opened = Tally(firstOpens.Where(item => deliveries[item.DeliveryId].Channel == DeliveryChannel.Email), start, hourlyEnd);
        var read = Tally(firstOpens.Where(item => deliveries[item.DeliveryId].Channel == DeliveryChannel.InApp), start, hourlyEnd);
        var clicked = Tally(events.Where(item => item.Kind == DeliveryEventKind.Clicked), start, hourlyEnd);

        var points = new List<TimelinePoint>();
        for (var at = start; at <= last; at = at < hourlyEnd ? at.AddHours(1) : at.AddDays(1))
        {
            points.Add(new TimelinePoint(at, opened.GetValueOrDefault(at), clicked.GetValueOrDefault(at), read.GetValueOrDefault(at)));
        }

        return points;
    }

    private static Dictionary<DateTimeOffset, int> Tally(IEnumerable<EventFacts> events, DateTimeOffset start, DateTimeOffset hourlyEnd) =>
        events
            .GroupBy(item => Bucket(item.At, start, hourlyEnd))
            .ToDictionary(group => group.Key, group => group.Count());

    private static DateTimeOffset Bucket(DateTimeOffset at, DateTimeOffset start, DateTimeOffset hourlyEnd)
    {
        if (at < start)
        {
            return start;
        }

        if (at < hourlyEnd)
        {
            return FloorHour(at);
        }

        return hourlyEnd.AddDays(Math.Floor((at - hourlyEnd).TotalDays));
    }

    private static DateTimeOffset FloorHour(DateTimeOffset at)
    {
        var utc = at.ToUniversalTime();
        return new DateTimeOffset(utc.Year, utc.Month, utc.Day, utc.Hour, 0, 0, TimeSpan.Zero);
    }
}

public static class PeopleCounting
{
    public static PeopleCounts Of(IReadOnlyCollection<DeliveryFacts> deliveries, IReadOnlyCollection<EventFacts> events)
    {
        var userOf = deliveries.ToDictionary(delivery => delivery.Id, delivery => delivery.UserId);
        return new PeopleCounts(
            deliveries.Select(delivery => delivery.UserId).Distinct().Count(),
            deliveries.Where(delivery => delivery.Status == DeliveryStatus.Sent).Select(delivery => delivery.UserId).Distinct().Count(),
            Reached(userOf, events, DeliveryEventKind.Opened),
            Reached(userOf, events, DeliveryEventKind.Clicked));
    }

    private static int Reached(Dictionary<Guid, Guid> userOf, IReadOnlyCollection<EventFacts> events, DeliveryEventKind kind) =>
        events
            .Where(item => item.Kind == kind && userOf.ContainsKey(item.DeliveryId))
            .Select(item => userOf[item.DeliveryId])
            .Distinct()
            .Count();
}
