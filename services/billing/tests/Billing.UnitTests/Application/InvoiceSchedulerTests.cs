using Billing.Api.Application.Events;
using Billing.Api.Application.Scheduling;
using Billing.Api.Domain;
using Billing.UnitTests.Support;

namespace Billing.UnitTests.Application;

public sealed class InvoiceSchedulerTests
{
    private static readonly DateTimeOffset VisitStart = new(2026, 10, 17, 8, 0, 0, TimeSpan.Zero);
    private static readonly DateTimeOffset VisitEnd = VisitStart.AddMinutes(30);

    [Fact]
    public async Task Draft_is_not_issued_before_the_appointment_ended_auto_issue_hours_ago()
    {
        var harness = new BillingHarness(now: VisitEnd.AddHours(23).AddMinutes(59));
        await harness.ProcessAsync(TestEvents.Appointment("completed", Guid.NewGuid(), VisitStart));

        (await harness.Scheduler.IssueDueDraftsAsync(CancellationToken.None)).ShouldBe(0);

        harness.Store.InvoiceRows[0].Status.ShouldBe(InvoiceStatus.Draft);
    }

    [Fact]
    public async Task Draft_is_issued_at_ends_at_plus_auto_issue_hours()
    {
        var harness = new BillingHarness(now: VisitEnd.AddHours(23));
        await harness.ProcessAsync(TestEvents.Appointment("completed", Guid.NewGuid(), VisitStart));
        harness.Clock.Advance(TimeSpan.FromHours(1));

        (await harness.Scheduler.IssueDueDraftsAsync(CancellationToken.None)).ShouldBe(1);

        var invoice = harness.Store.InvoiceRows[0];
        invoice.Status.ShouldBe(InvoiceStatus.Issued);
        invoice.IssuedAt.ShouldBe(VisitEnd.AddHours(24));
        harness.Store.OutboxRows.ShouldHaveSingleItem().EventType.ShouldBe(EventTypes.InvoiceIssued);
    }

    [Fact]
    public async Task Historical_drafts_replayed_today_are_issued_at_their_historical_time()
    {
        var harness = new BillingHarness(new BillingOptions { AutoIssueAfterHours = 48 }, now: VisitStart.AddYears(1));
        var historicalStart = VisitStart.AddYears(-1);
        await harness.ProcessAsync(TestEvents.Appointment("completed", Guid.NewGuid(), historicalStart));

        await harness.Scheduler.RunUntilIdleAsync(CancellationToken.None);

        harness.Store.InvoiceRows[0].IssuedAt.ShouldBe(historicalStart.AddMinutes(30).AddHours(48));
    }

    [Fact]
    public async Task Drafts_without_lines_are_voided_instead_of_issued()
    {
        var harness = new BillingHarness(now: VisitEnd.AddDays(2));
        await harness.ProcessAsync(TestEvents.Appointment("completed", Guid.NewGuid(), VisitStart));
        var invoice = harness.Store.InvoiceRows[0];
        invoice.RemoveLine(invoice.Lines[0].Id);

        await harness.Scheduler.IssueDueDraftsAsync(CancellationToken.None);

        invoice.Status.ShouldBe(InvoiceStatus.Void);
        harness.Store.OutboxRows.ShouldHaveSingleItem().EventType.ShouldBe(EventTypes.InvoiceVoid);
    }

    [Fact]
    public async Task Auto_pay_is_off_by_default()
    {
        var harness = new BillingHarness(now: VisitStart.AddYears(1));
        await harness.ProcessAsync(TestEvents.Appointment("no_show", Guid.NewGuid(), VisitStart));

        (await harness.Scheduler.PayOldIssuedInvoicesAsync(CancellationToken.None)).ShouldBe(0);

        harness.Store.InvoiceRows[0].Status.ShouldBe(InvoiceStatus.Issued);
    }

    [Fact]
    public async Task Auto_pay_marks_old_issued_invoices_paid_with_the_demo_method()
    {
        var harness = new BillingHarness(new BillingOptions { AutoPayIssuedOlderThanDays = 14 }, now: VisitStart.AddDays(20));
        var noShow = TestEvents.Appointment("no_show", Guid.NewGuid(), VisitStart);
        await harness.ProcessAsync(noShow, TestEvents.Appointment("no_show", Guid.NewGuid(), VisitStart.AddDays(10)));

        (await harness.Scheduler.PayOldIssuedInvoicesAsync(CancellationToken.None)).ShouldBe(1);

        var paid = harness.Store.InvoiceRows.Single(invoice => invoice.Status == InvoiceStatus.Paid);
        paid.PaidAt.ShouldBe(noShow.Time.AddDays(14));
        paid.Payment!.Method.ShouldBe(PaymentMethods.Demo);
        paid.Payment.Reference.ShouldBe($"DEMO-{paid.Number}");
        harness.Store.InvoiceRows.Count(invoice => invoice.Status == InvoiceStatus.Issued).ShouldBe(1);
    }

    [Fact]
    public async Task Run_until_idle_works_through_more_than_one_batch()
    {
        var harness = new BillingHarness(
            new BillingOptions { SchedulerBatchSize = 2, AutoPayIssuedOlderThanDays = 1 },
            now: VisitStart.AddDays(30));
        for (var day = 0; day < 5; day++)
        {
            await harness.ProcessAsync(TestEvents.Appointment("completed", Guid.NewGuid(), VisitStart.AddDays(day)));
        }

        await harness.Scheduler.RunUntilIdleAsync(CancellationToken.None);

        harness.Store.InvoiceRows.ShouldAllBe(invoice => invoice.Status == InvoiceStatus.Paid);
        harness.Store.OutboxRows.Count.ShouldBe(10);
    }
}
