using Billing.Api.Application.Outbox;
using Billing.Api.Application.Persistence;
using Billing.Api.Domain;
using Microsoft.Extensions.Options;

namespace Billing.Api.Application.Scheduling;

public sealed class InvoiceScheduler(IBillingStore store, IOptions<BillingOptions> options, TimeProvider timeProvider)
{
    private readonly BillingOptions _options = options.Value;

    private TimeSpan AutoIssueDelay => TimeSpan.FromHours(_options.AutoIssueAfterHours);

    private TimeSpan AutoIssueGrace => TimeSpan.FromMinutes(_options.AutoIssueGraceMinutes);

    public async Task<int> IssueDueDraftsAsync(CancellationToken cancellationToken)
    {
        var now = timeProvider.GetUtcNow();
        return await store.InTransactionAsync(
            async token =>
            {
                var drafts = await store.Invoices.ListDraftsDueAsync(
                    now - AutoIssueDelay,
                    now - AutoIssueGrace,
                    _options.SchedulerBatchSize,
                    token);
                foreach (var draft in drafts)
                {
                    Finalise(draft, IssueTimeOf(draft), now);
                }

                await store.SaveChangesAsync(token);
                return drafts.Count;
            },
            cancellationToken);
    }

    public async Task<int> PayOldIssuedInvoicesAsync(CancellationToken cancellationToken)
    {
        if (_options.AutoPayIssuedOlderThanDays is not { } days)
        {
            return 0;
        }

        var payDelay = TimeSpan.FromDays(days);
        var now = timeProvider.GetUtcNow();
        return await store.InTransactionAsync(
            async token =>
            {
                var invoices = await store.Invoices.ListIssuedBeforeAsync(now - payDelay, _options.SchedulerBatchSize, token);
                foreach (var invoice in invoices)
                {
                    var paidAt = invoice.IssuedAt!.Value + payDelay;
                    invoice.Pay(PaymentMethods.Demo, $"DEMO-{invoice.Number}", paidAt, AnnouncementTime.For(paidAt, now));
                }

                await store.SaveChangesAsync(token);
                return invoices.Count;
            },
            cancellationToken);
    }

    public async Task RunUntilIdleAsync(CancellationToken cancellationToken)
    {
        while (await IssueDueDraftsAsync(cancellationToken) == _options.SchedulerBatchSize)
        {
        }

        while (await PayOldIssuedInvoicesAsync(cancellationToken) == _options.SchedulerBatchSize)
        {
        }
    }

    private DateTimeOffset IssueTimeOf(Invoice draft)
    {
        var dueAt = draft.AppointmentEndsAt + AutoIssueDelay;
        return draft.CreatedAt > dueAt ? draft.CreatedAt : dueAt;
    }

    private static void Finalise(Invoice draft, DateTimeOffset at, DateTimeOffset now)
    {
        var announcedAt = AnnouncementTime.For(at, now);
        if (draft.Lines.Count == 0)
        {
            draft.Void(at, announcedAt);
        }
        else
        {
            draft.Issue(at, announcedAt);
        }
    }
}
