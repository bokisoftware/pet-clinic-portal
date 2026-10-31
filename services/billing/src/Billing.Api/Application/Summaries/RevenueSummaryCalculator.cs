using System.Globalization;
using Billing.Api.Domain;

namespace Billing.Api.Application.Summaries;

public static class RevenueSummaryCalculator
{
    public static RevenueSummary Calculate(IReadOnlyCollection<InvoiceFigures> invoices, SummaryPeriod period)
    {
        ArgumentNullException.ThrowIfNull(invoices);
        ArgumentNullException.ThrowIfNull(period);
        var issuedInPeriod = invoices
            .Where(invoice => invoice.Status is InvoiceStatus.Issued or InvoiceStatus.Paid && period.Contains(invoice.LocalDate(invoice.IssuedAt)))
            .ToList();
        var paidInPeriod = invoices
            .Where(invoice => invoice.Status == InvoiceStatus.Paid && period.Contains(invoice.LocalDate(invoice.PaidAt)))
            .ToList();
        var datedInPeriod = invoices
            .Where(invoice => period.Contains(invoice.LocalDate(invoice.IssuedAt ?? invoice.CreatedAt)))
            .ToList();

        var currencies = issuedInPeriod.Concat(paidInPeriod).Concat(datedInPeriod)
            .Select(invoice => invoice.Currency)
            .Distinct(StringComparer.Ordinal)
            .Order(StringComparer.Ordinal)
            .ToList();

        var totals = currencies
            .Select(currency => new CurrencyTotals(
                currency,
                issuedInPeriod.Where(invoice => invoice.Currency == currency).Sum(invoice => invoice.TotalCents),
                paidInPeriod.Where(invoice => invoice.Currency == currency).Sum(invoice => invoice.TotalCents),
                issuedInPeriod
                    .Where(invoice => invoice.Currency == currency && invoice.Status == InvoiceStatus.Issued)
                    .Sum(invoice => invoice.TotalCents)))
            .ToList();

        var counts = new StatusCounts(
            datedInPeriod.Count(invoice => invoice.Status == InvoiceStatus.Draft),
            datedInPeriod.Count(invoice => invoice.Status == InvoiceStatus.Issued),
            datedInPeriod.Count(invoice => invoice.Status == InvoiceStatus.Paid),
            datedInPeriod.Count(invoice => invoice.Status == InvoiceStatus.Void));

        var months = MonthsOf(period)
            .SelectMany(month => currencies.Select(currency => new MonthlyRevenue(
                MonthKey(month),
                currency,
                issuedInPeriod.Where(invoice => invoice.Currency == currency && IsInMonth(invoice.LocalDate(invoice.IssuedAt), month)).Sum(invoice => invoice.TotalCents),
                paidInPeriod.Where(invoice => invoice.Currency == currency && IsInMonth(invoice.LocalDate(invoice.PaidAt), month)).Sum(invoice => invoice.TotalCents),
                issuedInPeriod.Count(invoice => invoice.Currency == currency && IsInMonth(invoice.LocalDate(invoice.IssuedAt), month)))))
            .ToList();

        return new RevenueSummary(period.From, period.To, totals, counts, months);
    }

    private static IEnumerable<DateOnly> MonthsOf(SummaryPeriod period)
    {
        for (var month = new DateOnly(period.From.Year, period.From.Month, 1); month <= period.To; month = month.AddMonths(1))
        {
            yield return month;
        }
    }

    private static bool IsInMonth(DateOnly? day, DateOnly month) =>
        day is { } value && value.Year == month.Year && value.Month == month.Month;

    private static string MonthKey(DateOnly month) => month.ToString("yyyy-MM", CultureInfo.InvariantCulture);
}
