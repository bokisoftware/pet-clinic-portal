using System.Globalization;

namespace Billing.Api.Domain;

public static class InvoiceNumber
{
    public static string Format(string clinicPrefix, int year, long sequence)
    {
        ArgumentException.ThrowIfNullOrWhiteSpace(clinicPrefix);
        ArgumentOutOfRangeException.ThrowIfNegativeOrZero(sequence);
        return string.Create(
            CultureInfo.InvariantCulture,
            $"{clinicPrefix}-{year:D4}-{sequence:D6}");
    }

    public static string For(Guid clinicId, int year, long sequence) =>
        Format(ClinicPrefix.FromClinicId(clinicId), year, sequence);
}
