using System.Globalization;

namespace Billing.Domain.Invoices;

public static class PaymentReference
{
    private const int RandomPartLength = 10;

    public static string ForCard(DateTimeOffset paidAt) =>
        string.Create(
            CultureInfo.InvariantCulture,
            $"MOCK-{paidAt:yyyyMMdd}-{Guid.NewGuid().ToString("N")[..RandomPartLength].ToUpperInvariant()}");

    public static string ForDemo(string invoiceNumber) => $"DEMO-{invoiceNumber}";
}
