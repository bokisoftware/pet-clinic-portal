using Campaigns.Api.Application.Access;
using Campaigns.Api.Application.Directory;
using Campaigns.Api.Application.Persistence;
using Campaigns.Api.Domain;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;

namespace Campaigns.Api.Application.Campaigns;

public sealed class CampaignService(
    ICampaignStore store,
    CampaignAccess access,
    IPortalDirectory directory,
    DeliverySender sender,
    DispatchSignal signal,
    IOptions<CampaignsOptions> options,
    TimeProvider timeProvider)
{
    public const int SampleSize = 5;
    public const int ListLimit = 200;

    private static readonly CampaignStatus[] CountedForDemo = [CampaignStatus.Scheduled, CampaignStatus.Sending, CampaignStatus.Sent];

    public async Task<IReadOnlyList<CampaignView>> ListAsync(Caller caller, Guid? clinicId, string? status, CancellationToken cancellationToken)
    {
        CampaignStatus? wanted = null;
        if (status is not null)
        {
            wanted = DomainNames.TryParseCampaignStatus(status, out var parsed)
                ? parsed
                : throw new DomainValidationException("status", "Use draft, scheduled, sending, sent or cancelled.");
        }

        var scope = await access.ListScopeAsync(caller, clinicId, cancellationToken);
        var query = store.Campaigns.AsNoTracking();
        if (scope is { } clinic)
        {
            query = query.Where(campaign => campaign.ClinicId == clinic);
        }

        if (wanted is { } statusFilter)
        {
            query = query.Where(campaign => campaign.Status == statusFilter);
        }

        var campaigns = await query
            .OrderByDescending(campaign => campaign.CreatedAt)
            .ThenByDescending(campaign => campaign.Id)
            .Take(ListLimit)
            .ToListAsync(cancellationToken);
        var summaries = await SummariesAsync([.. campaigns.Select(campaign => campaign.Id)], cancellationToken);
        return campaigns.Select(campaign => new CampaignView(campaign, summaries.GetValueOrDefault(campaign.Id, CampaignSummary.Empty))).ToList();
    }

    public async Task<CampaignView> CreateAsync(Caller caller, Guid? clinicId, CampaignContent content, CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(caller);
        var clinic = await access.ClinicForNewCampaignAsync(caller, clinicId, cancellationToken);
        var campaign = Campaign.Create(clinic, content, caller.UserId, caller.DemoSession, timeProvider.GetUtcNow());
        store.Campaigns.Add(campaign);
        await store.SaveChangesAsync(cancellationToken);
        return new CampaignView(campaign, CampaignSummary.Empty);
    }

    public async Task<CampaignView> GetAsync(Caller caller, Guid id, CancellationToken cancellationToken)
    {
        var campaign = await ManagedAsync(caller, id, cancellationToken);
        return await ViewAsync(campaign, cancellationToken);
    }

    public async Task<CampaignView> UpdateAsync(Caller caller, Guid id, CampaignPatch patch, CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(patch);
        var campaign = await ManagedAsync(caller, id, cancellationToken);
        campaign.Edit(patch.ApplyTo(campaign.Content()), timeProvider.GetUtcNow());
        await store.SaveChangesAsync(cancellationToken);
        return await ViewAsync(campaign, cancellationToken);
    }

    public async Task<CampaignView> CancelAsync(Caller caller, Guid id, CancellationToken cancellationToken)
    {
        var campaign = await ManagedAsync(caller, id, cancellationToken);
        campaign.Cancel(timeProvider.GetUtcNow());
        await store.SaveChangesAsync(cancellationToken);
        return await ViewAsync(campaign, cancellationToken);
    }

    public async Task<AudiencePreview> PreviewAsync(Caller caller, Guid id, CancellationToken cancellationToken)
    {
        var campaign = await ManagedAsync(caller, id, cancellationToken);
        var audience = await ResolveAsync(campaign, cancellationToken);
        await store.SaveChangesAsync(cancellationToken);
        return PreviewOf(audience);
    }

    public async Task<AudiencePreview> PreviewAudienceAsync(Caller caller, Guid? clinicId, AudienceFilter? audience, CancellationToken cancellationToken)
    {
        var clinic = await access.ClinicForNewCampaignAsync(caller, clinicId, cancellationToken);
        var filter = (audience ?? AudienceFilter.Everyone).Normalized();
        return PreviewOf(await directory.ResolveAudienceAsync(clinic, filter, cancellationToken));
    }

    public async Task<TestSendResult> SendTestAsync(Caller caller, Guid id, CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(caller);
        var campaign = await ManagedAsync(caller, id, cancellationToken);
        var contact = await access.ContactAsync(caller.UserId, cancellationToken)
            ?? throw new ResourceNotFoundException("Your account was not found.");
        if (campaign.ClinicName is null)
        {
            await ResolveAsync(campaign, cancellationToken);
        }

        string? emailedTo = null;
        if (campaign.Email && !string.IsNullOrWhiteSpace(contact.Email))
        {
            var email = Delivery.Create(campaign.Id, caller.UserId, contact.Email, contact.DisplayName, DeliveryChannel.Email, isTest: true);
            store.Deliveries.Add(email);
            await sender.DeliverAsync(campaign, email, cancellationToken);
            emailedTo = email.Status == DeliveryStatus.Sent ? email.Email : null;
        }

        if (campaign.InApp)
        {
            var inApp = Delivery.Create(campaign.Id, caller.UserId, contact.Email, contact.DisplayName, DeliveryChannel.InApp, isTest: true);
            store.Deliveries.Add(inApp);
            await sender.DeliverAsync(campaign, inApp, cancellationToken);
        }

        await store.SaveChangesAsync(cancellationToken);
        return new TestSendResult(emailedTo, campaign.InApp);
    }

    public async Task<CampaignView> SendAsync(Caller caller, Guid id, DateTimeOffset? scheduledAt, CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(caller);
        var campaign = await ManagedAsync(caller, id, cancellationToken);
        if (!campaign.IsEditable)
        {
            throw new DomainRuleException($"A {campaign.Status.ToName()} campaign cannot be sent again.");
        }

        await EnsureDemoAllowanceAsync(caller, campaign, cancellationToken);
        var audience = await ResolveAsync(campaign, cancellationToken);
        if (audience.Recipients.Count == 0)
        {
            throw new EmptyAudienceException("No owner matches this audience.");
        }

        var now = timeProvider.GetUtcNow();
        if (scheduledAt is { } at)
        {
            campaign.Schedule(at, now);
        }
        else
        {
            campaign.StartSending(now);
        }

        await store.SaveChangesAsync(cancellationToken);
        if (campaign.Status == CampaignStatus.Sending)
        {
            signal.Notify();
        }

        return await ViewAsync(campaign, cancellationToken);
    }

    public async Task<CampaignStats> StatsAsync(Caller caller, Guid id, CancellationToken cancellationToken)
    {
        var campaign = await ManagedAsync(caller, id, cancellationToken);
        var deliveries = await store.Deliveries.AsNoTracking()
            .Where(delivery => delivery.CampaignId == campaign.Id && !delivery.IsTest)
            .Select(delivery => new DeliveryFacts(delivery.Id, delivery.UserId, delivery.Channel, delivery.Status))
            .ToListAsync(cancellationToken);
        var events = await (
                from item in store.DeliveryEvents.AsNoTracking()
                join delivery in store.Deliveries on item.DeliveryId equals delivery.Id
                where delivery.CampaignId == campaign.Id && !delivery.IsTest
                select new EventFacts(item.DeliveryId, item.Kind, item.Link, item.At))
            .ToListAsync(cancellationToken);
        return CampaignStatsCalculator.Calculate(deliveries, events, campaign.SentAt, timeProvider.GetUtcNow(), options.Value.PublicBaseUrl);
    }

    private static AudiencePreview PreviewOf(AudienceResult audience) =>
        new(
            audience.Recipients.Count,
            audience.Recipients.Take(SampleSize).Select(recipient => new AudienceSample(recipient.DisplayName, recipient.Email)).ToList());

    private async Task EnsureDemoAllowanceAsync(Caller caller, Campaign campaign, CancellationToken cancellationToken)
    {
        if (caller.DemoSession is not { } session)
        {
            return;
        }

        var used = await store.Campaigns.CountAsync(
            other => other.DemoSession == session && other.Id != campaign.Id && CountedForDemo.Contains(other.Status),
            cancellationToken);
        if (used >= options.Value.DemoCampaignLimit)
        {
            throw new DemoLimitReachedException(
                $"A demo session can send {options.Value.DemoCampaignLimit} campaigns. Start a new demo to send more.");
        }
    }

    private async Task<AudienceResult> ResolveAsync(Campaign campaign, CancellationToken cancellationToken)
    {
        var audience = await directory.ResolveAudienceAsync(campaign.ClinicId, campaign.Audience, cancellationToken);
        campaign.RecordClinicName(audience.ClinicName);
        return audience;
    }

    private async Task<Campaign> ManagedAsync(Caller caller, Guid id, CancellationToken cancellationToken)
    {
        var campaign = await store.Campaigns.FirstOrDefaultAsync(candidate => candidate.Id == id, cancellationToken)
            ?? throw new ResourceNotFoundException($"Campaign {id} was not found.");
        await access.EnsureCanManageAsync(caller, campaign, cancellationToken);
        return campaign;
    }

    private async Task<CampaignView> ViewAsync(Campaign campaign, CancellationToken cancellationToken)
    {
        var summaries = await SummariesAsync([campaign.Id], cancellationToken);
        return new CampaignView(campaign, summaries.GetValueOrDefault(campaign.Id, CampaignSummary.Empty));
    }

    private async Task<Dictionary<Guid, CampaignSummary>> SummariesAsync(List<Guid> campaignIds, CancellationToken cancellationToken)
    {
        if (campaignIds.Count == 0)
        {
            return [];
        }

        var deliveries = await store.Deliveries.AsNoTracking()
            .Where(delivery => campaignIds.Contains(delivery.CampaignId) && !delivery.IsTest)
            .Select(delivery => new { delivery.CampaignId, delivery.Id, delivery.UserId, delivery.Channel, delivery.Status })
            .ToListAsync(cancellationToken);
        var reached = await (
                from item in store.DeliveryEvents.AsNoTracking()
                join delivery in store.Deliveries on item.DeliveryId equals delivery.Id
                where campaignIds.Contains(delivery.CampaignId)
                    && !delivery.IsTest
                    && (item.Kind == DeliveryEventKind.Opened || item.Kind == DeliveryEventKind.Clicked)
                select new { delivery.CampaignId, item.DeliveryId, item.Kind })
            .Distinct()
            .ToListAsync(cancellationToken);
        return campaignIds.ToDictionary(
            id => id,
            id =>
            {
                var facts = deliveries
                    .Where(delivery => delivery.CampaignId == id)
                    .Select(delivery => new DeliveryFacts(delivery.Id, delivery.UserId, delivery.Channel, delivery.Status))
                    .ToList();
                var events = reached
                    .Where(item => item.CampaignId == id)
                    .Select(item => new EventFacts(item.DeliveryId, item.Kind, null, DateTimeOffset.MinValue))
                    .ToList();
                var people = PeopleCounts.Of(facts, events);
                return new CampaignSummary(
                    people.Recipients,
                    facts.Count(delivery => delivery.Status == DeliveryStatus.Sent),
                    events.Count(item => item.Kind == DeliveryEventKind.Opened),
                    events.Count(item => item.Kind == DeliveryEventKind.Clicked),
                    people);
            });
    }
}
