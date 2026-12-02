using System.Globalization;
using Billing.Core.Dtos;
using Billing.Core.Entities;
using Billing.Core.Interfaces;
using Billing.Core.Models;

namespace Billing.Core.Services;

public sealed class RevenueSummaryService(IInvoiceQueries queries, TimeProvider timeProvider)
{
    public async Task<RevenueSummary> GetAsync(
        Caller caller,
        DateOnly? from,
        DateOnly? to,
        Guid? clinicId,
        CancellationToken cancellationToken)
    {
        var period = SummaryPeriod.Resolve(from, to, timeProvider.GetUtcNow());
        var clinic = InvoiceAccess.ReportingClinic(caller, clinicId);
        var figures = await queries.FiguresAsync(clinic, period, cancellationToken);
        return RevenueSummaryCalculator.Calculate([.. figures], period);
    }
}

public static class RevenueSummaryCalculator
{
    public static RevenueSummary Calculate(IReadOnlyCollection<InvoiceFigures> invoices, SummaryPeriod period)
    {
        var issued = invoices
            .Where(invoice => invoice.Status is InvoiceStatus.Issued or InvoiceStatus.Paid && period.Contains(IssuedDay(invoice)))
            .ToList();
        var paid = invoices
            .Where(invoice => invoice.Status == InvoiceStatus.Paid && period.Contains(PaidDay(invoice)))
            .ToList();
        var dated = invoices
            .Where(invoice => period.Contains(invoice.LocalDate(invoice.IssuedAt ?? invoice.CreatedAt)))
            .ToList();
        var currencies = issued.Concat(paid).Concat(dated)
            .Select(invoice => invoice.Currency)
            .Distinct(StringComparer.Ordinal)
            .Order(StringComparer.Ordinal)
            .ToList();

        return new RevenueSummary(
            period.From,
            period.To,
            [.. currencies.Select(currency => TotalsFor(currency, issued, paid))],
            CountsOf(dated),
            [.. MonthsOf(period).SelectMany(month => currencies.Select(currency => MonthFor(month, currency, issued, paid)))]);
    }

    private static CurrencyTotals TotalsFor(string currency, List<InvoiceFigures> issued, List<InvoiceFigures> paid)
    {
        var issuedInCurrency = InCurrency(issued, currency).ToList();
        return new CurrencyTotals(
            currency,
            SumOf(issuedInCurrency),
            SumOf(InCurrency(paid, currency)),
            SumOf(issuedInCurrency.Where(invoice => invoice.Status == InvoiceStatus.Issued)));
    }

    private static StatusCounts CountsOf(List<InvoiceFigures> dated) =>
        new(
            dated.Count(invoice => invoice.Status == InvoiceStatus.Draft),
            dated.Count(invoice => invoice.Status == InvoiceStatus.Issued),
            dated.Count(invoice => invoice.Status == InvoiceStatus.Paid),
            dated.Count(invoice => invoice.Status == InvoiceStatus.Void));

    private static MonthlyRevenue MonthFor(DateOnly month, string currency, List<InvoiceFigures> issued, List<InvoiceFigures> paid)
    {
        var issuedInMonth = InCurrency(issued, currency).Where(invoice => IsInMonth(IssuedDay(invoice), month)).ToList();
        var paidInMonth = InCurrency(paid, currency).Where(invoice => IsInMonth(PaidDay(invoice), month));
        return new MonthlyRevenue(MonthKey(month), currency, SumOf(issuedInMonth), SumOf(paidInMonth), issuedInMonth.Count);
    }

    private static IEnumerable<InvoiceFigures> InCurrency(IEnumerable<InvoiceFigures> invoices, string currency) =>
        invoices.Where(invoice => invoice.Currency == currency);

    private static long SumOf(IEnumerable<InvoiceFigures> invoices) => invoices.Sum(invoice => invoice.TotalCents);

    private static DateOnly? IssuedDay(InvoiceFigures invoice) => invoice.LocalDate(invoice.IssuedAt);

    private static DateOnly? PaidDay(InvoiceFigures invoice) => invoice.LocalDate(invoice.PaidAt);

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
