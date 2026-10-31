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
        InvoiceNumber.For(clinicId, null, 2026, 7).ShouldBe($"{prefix}-2026-000007");
        InvoiceNumber.For(clinicId, "   ", 2026, 7).ShouldBe($"{prefix}-2026-000007");
    }

    [Fact]
    public void Clinic_prefixes_spread_across_clinics()
    {
        var prefixes = Enumerable.Range(0, 50).Select(_ => ClinicPrefix.FromClinicId(Guid.NewGuid())).Distinct().Count();

        prefixes.ShouldBeGreaterThan(25);
    }

    [Theory]
    [InlineData("North Paws Veterinary Clinic", "NP")]
    [InlineData("Canal Street Vets", "CS")]
    [InlineData("Prairie Animal Clinic", "PR")]
    [InlineData("The Big Green Valley Animal Hospital", "BGV")]
    [InlineData("Paws and Claws of Zürich", "PCZ")]
    [InlineData("St. Mary's Vet Practice", "SM")]
    [InlineData("the vet clinic", "TVC")]
    [InlineData("Vets", "VE")]
    [InlineData("O Vet", "OV")]
    [InlineData("A1 Pets", "AP")]
    public void Clinic_prefix_uses_initials_of_significant_words(string clinicName, string prefix)
    {
        ClinicPrefix.FromClinicName(clinicName).ShouldBe(prefix);
        InvoiceNumber.For(Guid.NewGuid(), clinicName, 2026, 123).ShouldBe($"{prefix}-2026-000123");
    }

    [Theory]
    [InlineData(null)]
    [InlineData("")]
    [InlineData("  ")]
    [InlineData("--- !!")]
    [InlineData("X")]
    public void Clinic_names_without_usable_letters_fall_back_to_the_hash_prefix(string? clinicName)
    {
        var clinicId = Guid.NewGuid();

        ClinicPrefix.FromClinicName(clinicName).ShouldBeNull();
        ClinicPrefix.For(clinicId, clinicName).ShouldBe(ClinicPrefix.FromClinicId(clinicId));
    }

    [Fact]
    public void Clinic_names_are_trimmed_and_capped()
    {
        ClinicName.Normalize("  North Paws  ").ShouldBe("North Paws");
        ClinicName.Normalize(" ").ShouldBeNull();
        ClinicName.Normalize(new string('n', 300))!.Length.ShouldBe(ClinicName.MaxLength);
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

    [Theory]
    [InlineData("America/New_York", 2026, 10, 17)]
    [InlineData("Europe/Berlin", 2026, 10, 18)]
    [InlineData("Asia/Tokyo", 2026, 10, 18)]
    [InlineData(null, 2026, 10, 18)]
    [InlineData("Mars/Olympus_Mons", 2026, 10, 18)]
    public void Service_day_is_the_calendar_day_in_the_clinic_time_zone(string? timezone, int year, int month, int day)
    {
        ClinicTimeZone.LocalDate(new DateTimeOffset(2026, 10, 17, 23, 30, 0, TimeSpan.FromHours(-4)), timezone)
            .ShouldBe(new DateOnly(year, month, day));
    }

    [Fact]
    public void Day_start_is_local_midnight_in_utc()
    {
        ClinicTimeZone.StartOfDay(new DateOnly(2026, 10, 17), "America/New_York")
            .ShouldBe(new DateTimeOffset(2026, 10, 17, 4, 0, 0, TimeSpan.Zero));
        ClinicTimeZone.StartOfDay(new DateOnly(2026, 10, 17), null)
            .ShouldBe(new DateTimeOffset(2026, 10, 17, 0, 0, 0, TimeSpan.Zero));
        ClinicTimeZone.StartOfDay(new DateOnly(2026, 9, 6), "America/Santiago")
            .ShouldBe(new DateTimeOffset(2026, 9, 6, 4, 0, 0, TimeSpan.Zero));
    }

    [Fact]
    public void Unknown_time_zones_normalize_to_null()
    {
        ClinicTimeZone.Normalize(" Europe/Berlin ").ShouldBe("Europe/Berlin");
        ClinicTimeZone.Normalize("Mars/Olympus_Mons").ShouldBeNull();
        ClinicTimeZone.Normalize(null).ShouldBeNull();
    }

    [Fact]
    public void Announcement_time_is_now_for_fresh_facts_and_the_fact_time_for_stale_ones()
    {
        var now = new DateTimeOffset(2026, 10, 31, 12, 0, 0, TimeSpan.Zero);

        Billing.Api.Application.Outbox.AnnouncementTime.For(now.AddDays(-6), now).ShouldBe(now);
        Billing.Api.Application.Outbox.AnnouncementTime.For(now.AddDays(-8), now).ShouldBe(now.AddDays(-8));
    }
}
