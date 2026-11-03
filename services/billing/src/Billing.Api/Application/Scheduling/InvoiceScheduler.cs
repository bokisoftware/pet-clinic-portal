using Billing.Api.Application.Outbox;
using Billing.Api.Application.Persistence;
using Billing.Api.Domain;
using Microsoft.Extensions.Options;

namespace Billing.Api.Application.Scheduling;

public sealed class InvoiceScheduler(
    IBillingStore store,
    IOptions<BillingOptions> options,
    DemoPaymentPlan demoPlan,
    TimeProvider timeProvider)
{
    private readonly BillingOptions _options = options.Value;

    private readonly Guid[] _keptUnpaid = [.. demoPlan.UnpaidAppointmentIds];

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
                    var finalisedAt = draft.AutoIssueTime(AutoIssueDelay);
                    draft.Finalise(finalisedAt, AnnouncementTime.For(finalisedAt, now));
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
                var invoices = await store.Invoices.ListIssuedBeforeAsync(
                    now - payDelay,
                    _keptUnpaid,
                    _options.SchedulerBatchSize,
                    token);
                foreach (var invoice in invoices)
                {
                    var paidAt = invoice.IssuedAt!.Value + payDelay;
                    invoice.Pay(PaymentMethods.Demo, PaymentReference.ForDemo(invoice.Number), paidAt, AnnouncementTime.For(paidAt, now));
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
}
