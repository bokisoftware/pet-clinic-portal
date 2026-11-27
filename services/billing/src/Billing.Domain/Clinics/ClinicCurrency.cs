namespace Billing.Domain.Clinics;

public static class ClinicCurrency
{
    public const string UnitedStatesDollar = "USD";
    public const string Euro = "EUR";
    public const int CodeLength = 3;

    public static readonly IReadOnlyList<string> Supported =
    [
        "EUR", "USD", "GBP", "CHF", "RSD", "PLN", "CZK", "HUF", "RON", "BGN", "SEK", "NOK", "DKK", "CAD", "AUD",
    ];

    public static bool IsSupported(string? code) => code is not null && Supported.Contains(code);

    public static string FromTimezone(string? clinicTimezone) =>
        clinicTimezone is not null && clinicTimezone.StartsWith("America/", StringComparison.Ordinal)
            ? UnitedStatesDollar
            : Euro;
}
