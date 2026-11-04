using System.Globalization;
using Billing.Domain.Clinics;

namespace Billing.Domain.Invoices;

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
