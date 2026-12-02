using Campaigns.Core.Dtos;
using Campaigns.Core.Entities;
using Campaigns.Core.Interfaces;
using Campaigns.Core.Models;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging;

namespace Campaigns.Core.Services;

public sealed partial class DemoSeeder(
    ICampaignStore store,
    IPortalDirectory directory,
    IMailSender mail,
    CampaignMail composer,
    TrackingLinks links,
    TimeProvider timeProvider,
    ILogger<DemoSeeder> logger)
{
    public static readonly TimeSpan LockRetryDelay = TimeSpan.FromSeconds(1);
    public const int LockAttempts = 30;
    private const int EngagementSpreadMinutes = 6 * 24 * 60;

    public async Task<DemoSeedResult> SeedAsync(DemoSeedPlan plan, CancellationToken cancellationToken)
    {
        await AcquireDispatchLockAsync(cancellationToken);
        try
        {
            var result = new DemoSeedResult(0, 0, 0, 0, 0);
            foreach (var clinic in plan.Clinics)
            {
                if (await store.Campaigns.AnyForClinicAsync(clinic.ClinicId, cancellationToken))
                {
                    result = result with { Skipped = result.Skipped + 1 };
                    continue;
                }

                var seeded = await SeedClinicAsync(clinic, cancellationToken);
                result = result with
                {
                    Clinics = result.Clinics + 1,
                    Campaigns = result.Campaigns + seeded.Campaigns,
                    Deliveries = result.Deliveries + seeded.Deliveries,
                    Emails = result.Emails + seeded.Emails,
                };
            }

            LogSeeded(result.Clinics, result.Skipped, result.Campaigns, result.Emails);
            return result;
        }
        finally
        {
            await store.ReleaseSessionLockAsync(CampaignDispatcher.LockName);
        }
    }

    private async Task AcquireDispatchLockAsync(CancellationToken cancellationToken)
    {
        for (var attempt = 1; ; attempt++)
        {
            if (await store.TryAcquireSessionLockAsync(CampaignDispatcher.LockName, cancellationToken))
            {
                return;
            }

            if (attempt == LockAttempts)
            {
                throw new InvalidOperationException("The campaign dispatcher kept its lock; run the demo seed again.");
            }

            await Task.Delay(LockRetryDelay, timeProvider, cancellationToken);
        }
    }

    private async Task<DemoSeedResult> SeedClinicAsync(DemoSeedClinic clinic, CancellationToken cancellationToken)
    {
        var now = timeProvider.GetUtcNow();
        var deliveries = 0;
        var emails = 0;
        foreach (var plan in clinic.Campaigns)
        {
            switch (plan.State)
            {
                case DemoSeedCampaign.Sent:
                    var sent = await SeedSentAsync(clinic, plan, now, cancellationToken);
                    deliveries += sent.Count;
                    emails += sent.Count(delivery => delivery.Channel == DeliveryChannel.Email && delivery.Status == DeliveryStatus.Sent);
                    break;
                case DemoSeedCampaign.Scheduled:
                    var scheduled = Campaign.Create(clinic.ClinicId, plan.Content(), clinic.CreatedBy, null, now.AddDays(-1));
                    scheduled.Schedule(StartOfHour(now.AddDays(plan.DaysAhead)), now);
                    store.Campaigns.Add(scheduled);
                    break;
                case DemoSeedCampaign.Draft:
                    store.Campaigns.Add(Campaign.Create(clinic.ClinicId, plan.Content(), clinic.CreatedBy, null, now.AddDays(-plan.DaysAgo)));
                    break;
                default:
                    throw new FormatException($"Unknown campaign state '{plan.State}' in the demo seed plan.");
            }
        }

        await store.SaveChangesAsync(cancellationToken);
        return new DemoSeedResult(1, 0, clinic.Campaigns.Count, deliveries, emails);
    }

    private async Task<List<Delivery>> SeedSentAsync(DemoSeedClinic clinic, DemoSeedCampaign plan, DateTimeOffset now, CancellationToken cancellationToken)
    {
        var sentAt = StartOfHour(now.AddDays(-plan.DaysAgo)).AddHours(1);
        var campaign = Campaign.Create(clinic.ClinicId, plan.Content(), clinic.CreatedBy, null, sentAt.AddDays(-2));
        campaign.StartSending(sentAt.AddMinutes(-1));
        var audience = await directory.ResolveAudienceAsync(clinic.ClinicId, campaign.Audience, cancellationToken);
        campaign.RecordClinicName(audience.ClinicName);
        store.Campaigns.Add(campaign);

        var deliveries = new List<Delivery>();
        foreach (var recipient in audience.Recipients.DistinctBy(recipient => recipient.UserId).OrderBy(recipient => recipient.UserId))
        {
            if (campaign.InApp)
            {
                deliveries.Add(Delivery.Create(campaign.Id, recipient.UserId, recipient.Email, recipient.DisplayName, DeliveryChannel.InApp));
            }

            if (campaign.Email)
            {
                deliveries.Add(Delivery.Create(campaign.Id, recipient.UserId, recipient.Email, recipient.DisplayName, DeliveryChannel.Email));
            }
        }

        store.Deliveries.AddRange(deliveries);
        var sender = new DeliverySender(store, mail, composer, new FixedTimeProvider(sentAt));
        foreach (var delivery in deliveries)
        {
            await sender.DeliverAsync(campaign, delivery, cancellationToken);
        }

        var finishedAt = sentAt.AddMinutes(2);
        campaign.MarkSent(finishedAt);
        store.Outbox.Add(CampaignEventFactory.Sent(
            new CampaignSentData(campaign.Id, campaign.ClinicId, deliveries.Select(delivery => delivery.UserId).Distinct().Count()),
            finishedAt));
        Engage(campaign, deliveries, plan.Engagement ?? DemoSeedEngagement.None, sentAt, now);
        return deliveries;
    }

    private void Engage(Campaign campaign, List<Delivery> deliveries, DemoSeedEngagement engagement, DateTimeOffset sentAt, DateTimeOffset now)
    {
        var link = campaign.CtaUrl is { } cta ? links.Absolute(cta) : null;
        var email = deliveries.Where(delivery => delivery.Channel == DeliveryChannel.Email && delivery.Status == DeliveryStatus.Sent).ToList();
        var inApp = deliveries.Where(delivery => delivery.Channel == DeliveryChannel.InApp && delivery.Status == DeliveryStatus.Sent).ToList();
        React(email, engagement.EmailOpened, engagement.EmailClicked, link, sentAt, now, 0);
        React(inApp, engagement.InAppRead, engagement.InAppClicked, link, sentAt, now, 13);

        var unsubscribing = email.AsEnumerable().Reverse().Take(Math.Clamp(engagement.Unsubscribed, 0, email.Count)).ToList();
        for (var index = 0; index < unsubscribing.Count; index++)
        {
            var at = Before(sentAt.AddHours(20 + (index * 7)), now);
            store.Unsubscribes.Add(new Unsubscribe(unsubscribing[index].UserId, campaign.ClinicId, at));
            store.DeliveryEvents.Add(DeliveryEvent.Create(unsubscribing[index].Id, DeliveryEventKind.Unsubscribed, at));
        }
    }

    private void React(List<Delivery> deliveries, double openShare, double clickShare, string? link, DateTimeOffset sentAt, DateTimeOffset now, int lagMinutes)
    {
        var opened = DemoSeedEngagement.Share(deliveries.Count, openShare);
        var clicked = link is null ? 0 : Math.Min(opened, DemoSeedEngagement.Share(deliveries.Count, clickShare));
        for (var index = 0; index < opened; index++)
        {
            var spread = Math.Pow((index + 1.0) / Math.Max(opened, 1), 2) * EngagementSpreadMinutes;
            var at = Before(sentAt.AddMinutes(7 + lagMinutes + Math.Round(spread)), now);
            store.DeliveryEvents.Add(DeliveryEvent.Create(deliveries[index].Id, DeliveryEventKind.Opened, at));
            if (index < clicked)
            {
                store.DeliveryEvents.Add(DeliveryEvent.Create(deliveries[index].Id, DeliveryEventKind.Clicked, Before(at.AddMinutes(3), now), link));
            }
        }
    }

    private static DateTimeOffset Before(DateTimeOffset at, DateTimeOffset now) => at < now ? at : now.AddMinutes(-1);

    private static DateTimeOffset StartOfHour(DateTimeOffset at) => new(at.Year, at.Month, at.Day, at.Hour, 0, 0, TimeSpan.Zero);

    [LoggerMessage(EventId = 4201, Level = LogLevel.Information, Message = "Demo campaigns seeded for {Clinics} clinics ({Skipped} already had campaigns): {Campaigns} campaigns, {Emails} emails")]
    private partial void LogSeeded(int clinics, int skipped, int campaigns, int emails);
}

public static class DemoSeedCommand
{
    public const string Argument = "--seed-demo";

    public static bool IsRequested(IReadOnlyCollection<string> args) => args.Contains(Argument, StringComparer.Ordinal);

    public static string[] HostArguments(IEnumerable<string> args) => args.Where(arg => arg != Argument).ToArray();

    public static async Task<int> RunAsync(IServiceProvider services, TextReader input, TextWriter output, CancellationToken cancellationToken)
    {
        DemoSeedPlan plan;
        try
        {
            plan = DemoSeedPlan.Parse(await input.ReadToEndAsync(cancellationToken));
        }
        catch (FormatException exception)
        {
            await output.WriteLineAsync(exception.Message);
            return 2;
        }

        await using var scope = services.CreateAsyncScope();
        var result = await scope.ServiceProvider.GetRequiredService<DemoSeeder>().SeedAsync(plan, cancellationToken);
        await output.WriteLineAsync(
            $"Seeded {result.Campaigns} campaigns for {result.Clinics} clinics ({result.Skipped} already had campaigns), {result.Emails} emails sent.");
        return 0;
    }
}

public sealed class FixedTimeProvider(DateTimeOffset now) : TimeProvider
{
    public override DateTimeOffset GetUtcNow() => now;
}
