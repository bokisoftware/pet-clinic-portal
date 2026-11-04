namespace Billing.Domain.Clinics;

public static class ClinicName
{
    public const int MaxLength = 200;

    public static string? Normalize(string? clinicName)
    {
        var trimmed = clinicName?.Trim();
        if (string.IsNullOrEmpty(trimmed))
        {
            return null;
        }

        return trimmed.Length > MaxLength ? trimmed[..MaxLength] : trimmed;
    }
}
