namespace Billing.Api.Domain;

public static class ClinicCurrency
{
    public const string UnitedStatesDollar = "USD";
    public const string Euro = "EUR";

    public static string FromTimezone(string? clinicTimezone) =>
        clinicTimezone is not null && clinicTimezone.StartsWith("America/", StringComparison.Ordinal)
            ? UnitedStatesDollar
            : Euro;
}
