using Billing.Api.Application.Persistence;
using Billing.Api.Domain;
using Microsoft.Extensions.Options;

namespace Billing.Api.Application.Scheduling;

public sealed class InvoiceScheduler(IBillingStore store, IOptions<BillingOptions> options, TimeProvider timeProvider)
{
    private readonly BillingOptions _options = options.Value;

    private TimeSpan AutoIssueDelay => TimeSpan.FromHours(_options.AutoIssueAfterHours);

    public async Task<int> IssueDueDraftsAsync(CancellationToken cancellationToken)
    {
        var endedBefore = timeProvider.GetUtcNow() - AutoIssueDelay;
        return await store.InTransactionAsync(
            async token =>
            {
                var drafts = await store.Invoices.ListDraftsEndedBeforeAsync(endedBefore, _options.SchedulerBatchSize, token);
                foreach (var draft in drafts)
                {
                    Finalise(draft, draft.AppointmentEndsAt + AutoIssueDelay);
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
        var issuedBefore = timeProvider.GetUtcNow() - payDelay;
        return await store.InTransactionAsync(
            async token =>
            {
                var invoices = await store.Invoices.ListIssuedBeforeAsync(issuedBefore, _options.SchedulerBatchSize, token);
                foreach (var invoice in invoices)
                {
                    var paidAt = invoice.IssuedAt!.Value + payDelay;
                    invoice.Pay(PaymentMethods.Demo, $"DEMO-{invoice.Number}", paidAt);
                }

                await store.SaveChangesAsync(token);
                return invoices.Count;
            },
            cancellationToken);
    }

    private static void Finalise(Invoice draft, DateTimeOffset at)
    {
        if (draft.Lines.Count == 0)
        {
            draft.Void(at);
        }
        else
        {
            draft.Issue(at);
        }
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
}
