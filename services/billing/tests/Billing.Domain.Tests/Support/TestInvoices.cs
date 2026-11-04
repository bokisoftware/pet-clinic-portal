using Billing.Domain.Invoices;
using Billing.Domain.PriceLists;

namespace Billing.Domain.Tests.Support;

internal static class TestInvoices
{
    public static readonly DateTimeOffset CreatedAt = new(2026, 10, 17, 8, 31, 0, TimeSpan.Zero);

    public static InvoiceLineSpec Consult(int quantity = 1) => new(PriceCodes.Consult, "Consultation", quantity, DefaultPriceList.ConsultCents);

    public static Invoice Draft(string currency = "EUR", string petName = "Max")
    {
        var header = new InvoiceHeader(
            Guid.NewGuid(),
            "AB-2026-000001",
            Guid.NewGuid(),
            "North Paws Veterinary Clinic",
            "Europe/Berlin",
            Guid.NewGuid(),
            Guid.NewGuid(),
            petName,
            Guid.NewGuid(),
            currency,
            new DateOnly(2026, 10, 17),
            CreatedAt.AddMinutes(-1));
        return Invoice.CreateDraft(header, CreatedAt, CreatedAt);
    }

    public static Invoice DraftWithConsult()
    {
        var invoice = Draft();
        invoice.AddLine(Consult());
        return invoice;
    }

    public static Invoice Issued(DateTimeOffset? issuedAt = null)
    {
        var invoice = DraftWithConsult();
        invoice.Issue(issuedAt ?? CreatedAt);
        return invoice;
    }

    public static Invoice Paid(DateTimeOffset? paidAt = null)
    {
        var invoice = Issued();
        invoice.Pay(PaymentMethods.Card, "MOCK-1", paidAt ?? CreatedAt);
        return invoice;
    }
}
