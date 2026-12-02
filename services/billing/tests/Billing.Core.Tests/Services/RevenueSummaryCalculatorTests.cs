using Billing.Core.Dtos;
using Billing.Core.Entities;
using Billing.Core.Models;
using Billing.Core.Services;
using PetPortal.Primitives;

namespace Billing.Core.Tests.Services;

public sealed class RevenueSummaryCalculatorTests
{
    private static readonly DateTimeOffset September = new(2026, 9, 10, 9, 0, 0, TimeSpan.Zero);
    private static readonly DateTimeOffset October = new(2026, 10, 5, 9, 0, 0, TimeSpan.Zero);

    private static readonly SummaryPeriod Period = new(new DateOnly(2026, 9, 1), new DateOnly(2026, 10, 31));

    [Fact]
    public void Totals_counts_and_months_are_split_by_currency()
    {
        InvoiceFigures[] invoices =
        [
            new(InvoiceStatus.Paid, "EUR", 4500, September, September, October),
            new(InvoiceStatus.Issued, "EUR", 2500, October, October, null),
            new(InvoiceStatus.Draft, "EUR", 6000, October, null, null),
            new(InvoiceStatus.Void, "EUR", 1000, October, October, null),
            new(InvoiceStatus.Issued, "USD", 3000, October, October, null),
            new(InvoiceStatus.Paid, "EUR", 9999, September.AddYears(-1), September.AddYears(-1), September.AddYears(-1)),
        ];

        var summary = RevenueSummaryCalculator.Calculate(invoices, Period);

        summary.Totals.ShouldBe(
        [
            new CurrencyTotals("EUR", 7000, 4500, 2500),
            new CurrencyTotals("USD", 3000, 0, 3000),
        ]);
        summary.CountsByStatus.ShouldBe(new StatusCounts(1, 2, 1, 1));
        summary.Months.ShouldBe(
        [
            new MonthlyRevenue("2026-09", "EUR", 4500, 0, 1),
            new MonthlyRevenue("2026-09", "USD", 0, 0, 0),
            new MonthlyRevenue("2026-10", "EUR", 2500, 4500, 1),
            new MonthlyRevenue("2026-10", "USD", 3000, 0, 1),
        ]);
    }

    [Fact]
    public void Period_defaults_to_the_last_twelve_months()
    {
        var period = SummaryPeriod.Resolve(null, null, new DateTimeOffset(2026, 10, 31, 23, 0, 0, TimeSpan.Zero));

        period.ShouldBe(new SummaryPeriod(new DateOnly(2025, 11, 1), new DateOnly(2026, 10, 31)));
        period.Contains(new DateOnly(2026, 10, 31)).ShouldBeTrue();
        period.Contains(new DateOnly(2026, 11, 1)).ShouldBeFalse();
        period.EarliestInstant.ShouldBe(new DateTimeOffset(2025, 10, 31, 0, 0, 0, TimeSpan.Zero));
        period.LatestInstant.ShouldBe(new DateTimeOffset(2026, 11, 2, 0, 0, 0, TimeSpan.Zero));
        period.Contains(null).ShouldBeFalse();
    }

    [Fact]
    public void Months_and_period_edges_follow_the_clinic_time_zone()
    {
        var lateOnSeptemberThirtiethInChicago = new DateTimeOffset(2026, 10, 1, 3, 0, 0, TimeSpan.Zero);
        InvoiceFigures[] invoices =
        [
            new(InvoiceStatus.Issued, "USD", 1000, lateOnSeptemberThirtiethInChicago, lateOnSeptemberThirtiethInChicago, null, "America/Chicago"),
            new(InvoiceStatus.Issued, "EUR", 2000, lateOnSeptemberThirtiethInChicago, lateOnSeptemberThirtiethInChicago, null, "Europe/Berlin"),
        ];

        var october = RevenueSummaryCalculator.Calculate(invoices, new SummaryPeriod(new DateOnly(2026, 10, 1), new DateOnly(2026, 10, 31)));

        october.Totals.ShouldBe([new CurrencyTotals("EUR", 2000, 0, 2000)]);
        october.Months.ShouldBe([new MonthlyRevenue("2026-10", "EUR", 2000, 0, 1)]);
    }

    [Fact]
    public void Period_rejects_from_after_to()
    {
        Should.Throw<DomainValidationException>(() =>
            SummaryPeriod.Resolve(new DateOnly(2026, 10, 2), new DateOnly(2026, 10, 1), DateTimeOffset.UtcNow));
    }
}
