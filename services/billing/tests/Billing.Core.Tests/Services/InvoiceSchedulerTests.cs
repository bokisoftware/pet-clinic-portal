using Billing.Core.Constants;
using Billing.Core.Dtos;
using Billing.Core.Entities;
using Billing.Core.Models;
using Billing.Core.Services;
using Billing.Core.Tests.Support;

namespace Billing.Core.Tests.Services;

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
        harness.Store.OutboxRows.ShouldHaveSingleItem().EventType.ShouldBe(InvoiceEvents.Issued);
    }

    [Fact]
    public async Task Historical_drafts_replayed_today_are_issued_at_their_historical_time()
    {
        var harness = new BillingHarness(new BillingOptions { AutoIssueAfterHours = 48 }, now: VisitStart.AddYears(1));
        var historicalStart = VisitStart.AddYears(-1);
        await harness.ProcessAsync(TestEvents.Appointment("completed", Guid.NewGuid(), historicalStart));

        await harness.Scheduler.RunUntilIdleAsync(CancellationToken.None);
        harness.Store.InvoiceRows[0].Status.ShouldBe(InvoiceStatus.Draft);

        harness.Clock.Advance(TimeSpan.FromMinutes(10));
        await harness.Scheduler.RunUntilIdleAsync(CancellationToken.None);

        var invoice = harness.Store.InvoiceRows[0];
        invoice.IssuedAt.ShouldBe(historicalStart.AddMinutes(30).AddHours(48));
        var message = harness.Store.OutboxRows.ShouldHaveSingleItem();
        message.OccurredAt.ShouldBe(invoice.IssuedAt!.Value);
    }

    [Fact]
    public async Task Drafts_received_in_the_last_grace_minutes_wait_even_when_long_overdue()
    {
        var harness = new BillingHarness(new BillingOptions { AutoIssueGraceMinutes = 10 }, now: VisitStart.AddDays(30));
        await harness.ProcessAsync(TestEvents.Appointment("completed", Guid.NewGuid(), VisitStart));
        harness.Clock.Advance(TimeSpan.FromMinutes(9));
        await harness.ProcessAsync(TestEvents.Vaccination("Rabies", VisitStart.AddMinutes(10)));

        (await harness.Scheduler.IssueDueDraftsAsync(CancellationToken.None)).ShouldBe(0);
        harness.Clock.Advance(TimeSpan.FromMinutes(1));
        (await harness.Scheduler.IssueDueDraftsAsync(CancellationToken.None)).ShouldBe(1);

        harness.Store.InvoiceRows.ShouldHaveSingleItem().Lines.Count.ShouldBe(2);
    }

    [Fact]
    public async Task Recent_auto_issues_are_announced_now_with_the_backdated_issue_time()
    {
        var harness = new BillingHarness(now: VisitEnd.AddDays(3));
        await harness.ProcessAsync(TestEvents.Appointment("completed", Guid.NewGuid(), VisitStart));
        harness.Clock.Advance(TimeSpan.FromMinutes(10));

        await harness.Scheduler.IssueDueDraftsAsync(CancellationToken.None);

        var invoice = harness.Store.InvoiceRows[0];
        invoice.IssuedAt.ShouldBe(VisitEnd.AddHours(24));
        harness.Store.OutboxRows.ShouldHaveSingleItem().OccurredAt.ShouldBe(harness.Clock.GetUtcNow());
    }

    [Fact]
    public async Task Follow_up_drafts_are_issued_no_earlier_than_their_record()
    {
        var harness = new BillingHarness(now: VisitEnd.AddDays(5));
        await harness.ProcessAsync(TestEvents.Appointment("completed", Guid.NewGuid(), VisitStart));
        harness.Store.InvoiceRows[0].Issue(VisitEnd.AddHours(2));
        var lateRecord = TestEvents.Vaccination("Rabies", VisitStart.AddMinutes(20));
        await harness.ProcessAsync(lateRecord);
        harness.Clock.Advance(TimeSpan.FromMinutes(10));

        await harness.Scheduler.IssueDueDraftsAsync(CancellationToken.None);

        var followUp = harness.Store.InvoiceRows.Single(invoice => invoice.IsFollowUp);
        followUp.Status.ShouldBe(InvoiceStatus.Issued);
        followUp.IssuedAt.ShouldBe(VisitEnd.AddHours(24));
    }

    [Fact]
    public async Task Drafts_without_lines_are_voided_instead_of_issued()
    {
        var harness = new BillingHarness(now: VisitEnd.AddDays(2));
        await harness.ProcessAsync(TestEvents.Appointment("completed", Guid.NewGuid(), VisitStart));
        var invoice = harness.Store.InvoiceRows[0];
        invoice.RemoveLine(invoice.Lines[0].Id);
        harness.Clock.Advance(TimeSpan.FromMinutes(10));

        await harness.Scheduler.IssueDueDraftsAsync(CancellationToken.None);

        invoice.Status.ShouldBe(InvoiceStatus.Void);
        harness.Store.OutboxRows.ShouldHaveSingleItem().EventType.ShouldBe(InvoiceEvents.Void);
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

        harness.Clock.Advance(TimeSpan.FromMinutes(10));

        await harness.Scheduler.RunUntilIdleAsync(CancellationToken.None);

        harness.Store.InvoiceRows.ShouldAllBe(invoice => invoice.Status == InvoiceStatus.Paid);
        harness.Store.OutboxRows.Count.ShouldBe(10);
    }

    [Fact]
    public async Task Auto_pay_keeps_invoices_of_the_demo_plan_issued()
    {
        var kept = Guid.NewGuid();
        var harness = new BillingHarness(
            new BillingOptions { AutoPayIssuedOlderThanDays = 1 },
            now: VisitStart.AddDays(20),
            demoPlan: new DemoPaymentPlan([kept]));
        await harness.ProcessAsync(
            TestEvents.Appointment("no_show", kept, VisitStart),
            TestEvents.Appointment("no_show", Guid.NewGuid(), VisitStart.AddDays(1)));

        await harness.Scheduler.RunUntilIdleAsync(CancellationToken.None);

        harness.Store.InvoiceRows.Single(invoice => invoice.AppointmentId == kept).Status.ShouldBe(InvoiceStatus.Issued);
        harness.Store.InvoiceRows.Single(invoice => invoice.AppointmentId != kept).Status.ShouldBe(InvoiceStatus.Paid);
    }

    [Fact]
    public async Task A_full_batch_of_kept_invoices_does_not_stop_the_others_from_being_paid()
    {
        var kept = Enumerable.Range(0, 3).Select(_ => Guid.NewGuid()).ToList();
        var harness = new BillingHarness(
            new BillingOptions { AutoPayIssuedOlderThanDays = 1, SchedulerBatchSize = 2 },
            now: VisitStart.AddDays(30),
            demoPlan: new DemoPaymentPlan(kept));
        for (var index = 0; index < kept.Count; index++)
        {
            await harness.ProcessAsync(TestEvents.Appointment("no_show", kept[index], VisitStart.AddHours(index)));
        }

        await harness.ProcessAsync(TestEvents.Appointment("no_show", Guid.NewGuid(), VisitStart.AddDays(2)));

        await harness.Scheduler.RunUntilIdleAsync(CancellationToken.None);

        harness.Store.InvoiceRows.Count(invoice => invoice.Status == InvoiceStatus.Issued).ShouldBe(3);
        harness.Store.InvoiceRows.Count(invoice => invoice.Status == InvoiceStatus.Paid).ShouldBe(1);
    }
}
