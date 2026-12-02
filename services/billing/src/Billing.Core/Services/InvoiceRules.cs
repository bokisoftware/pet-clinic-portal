using System.Globalization;
using PetPortal.Primitives;

namespace Billing.Core.Services;

public static class InvoiceNumber
{
    public const int MaxLength = 32;

    public static string Format(string clinicPrefix, int year, long sequence)
    {
        ArgumentException.ThrowIfNullOrWhiteSpace(clinicPrefix);
        ArgumentOutOfRangeException.ThrowIfNegativeOrZero(sequence);
        return string.Create(
            CultureInfo.InvariantCulture,
            $"{clinicPrefix}-{year:D4}-{sequence:D6}");
    }

    public static string For(Guid clinicId, string? clinicName, int year, long sequence) =>
        Format(ClinicPrefix.For(clinicId, clinicName), year, sequence);
}

public static class PaymentReference
{
    private const int RandomPartLength = 10;

    public static string ForCard(DateTimeOffset paidAt) =>
        string.Create(
            CultureInfo.InvariantCulture,
            $"MOCK-{paidAt:yyyyMMdd}-{Guid.NewGuid().ToString("N")[..RandomPartLength].ToUpperInvariant()}");

    public static string ForDemo(string invoiceNumber) => $"DEMO-{invoiceNumber}";
}

public static class AnnouncementTime
{
    public static readonly TimeSpan FreshnessWindow = TimeSpan.FromDays(7);

    public static DateTimeOffset For(DateTimeOffset occurredAt, DateTimeOffset now) =>
        occurredAt >= now - FreshnessWindow ? now : occurredAt;
}

public static class NotFound
{
    public static ResourceNotFoundException Invoice(Guid invoiceId) => new($"Invoice {invoiceId} was not found.");
}
