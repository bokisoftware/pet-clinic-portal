using Billing.Api.Domain;

namespace Billing.UnitTests.Domain;

public sealed class NumberingAndCurrencyTests
{
    [Fact]
    public void Invoice_number_has_prefix_year_and_six_digit_sequence()
    {
        InvoiceNumber.Format("NP", 2026, 123).ShouldBe("NP-2026-000123");
    }

    [Fact]
    public void Invoice_number_requires_a_positive_sequence()
    {
        Should.Throw<ArgumentOutOfRangeException>(() => InvoiceNumber.Format("NP", 2026, 0));
    }

    [Fact]
    public void Clinic_prefix_is_two_stable_capital_letters()
    {
        var clinicId = Guid.Parse("0c000000-0000-4000-8000-000000000001");

        var prefix = ClinicPrefix.FromClinicId(clinicId);

        prefix.ShouldMatch("^[A-Z]{2}$");
        ClinicPrefix.FromClinicId(clinicId).ShouldBe(prefix);
        InvoiceNumber.For(clinicId, 2026, 7).ShouldBe($"{prefix}-2026-000007");
    }

    [Fact]
    public void Clinic_prefixes_spread_across_clinics()
    {
        var prefixes = Enumerable.Range(0, 50).Select(_ => ClinicPrefix.FromClinicId(Guid.NewGuid())).Distinct().Count();

        prefixes.ShouldBeGreaterThan(25);
    }

    [Theory]
    [InlineData("America/New_York", "USD")]
    [InlineData("America/Los_Angeles", "USD")]
    [InlineData("Europe/Berlin", "EUR")]
    [InlineData("Asia/Tokyo", "EUR")]
    [InlineData(null, "EUR")]
    public void Currency_follows_the_clinic_timezone(string? timezone, string currency)
    {
        ClinicCurrency.FromTimezone(timezone).ShouldBe(currency);
    }

    [Fact]
    public void Service_day_is_the_utc_calendar_day()
    {
        ServiceDay.Of(new DateTimeOffset(2026, 10, 17, 23, 30, 0, TimeSpan.FromHours(-5)))
            .ShouldBe(new DateOnly(2026, 10, 18));
    }
}
