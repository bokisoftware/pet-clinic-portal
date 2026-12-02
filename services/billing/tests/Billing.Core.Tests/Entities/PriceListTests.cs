using Billing.Core.Constants;
using Billing.Core.Entities;
using Billing.Core.Services;
using PetPortal.Primitives;

namespace Billing.Core.Tests.Entities;

public sealed class PriceListTests
{
    private static readonly DateTimeOffset Now = new(2026, 10, 31, 9, 0, 0, TimeSpan.Zero);

    [Fact]
    public void Default_price_list_has_the_seven_standard_items()
    {
        var priceList = PriceList.CreateDefault(Guid.NewGuid(), "EUR", Now);

        priceList.Items.Select(item => (item.Code, item.UnitPriceCents)).ShouldBe(
        [
            (PriceCodes.Consult, 4500L),
            (PriceCodes.Vaccine, 3500L),
            (PriceCodes.Medication, 1500L),
            (PriceCodes.NoShow, 2500L),
            (PriceCodes.Lab, 4000L),
            (PriceCodes.Imaging, 9000L),
            (PriceCodes.Procedure, 12000L),
        ]);
    }

    [Fact]
    public void Replacing_items_validates_and_swaps_the_list()
    {
        var priceList = PriceList.CreateDefault(Guid.NewGuid(), "EUR", Now);

        priceList.ReplaceItems([new PriceListItem("CONSULT", "Consultation", 5000), new PriceListItem("XRAY", "X-ray", 0)], Now.AddDays(1));

        priceList.Items.Count.ShouldBe(2);
        priceList.FindItem("XRAY")!.UnitPriceCents.ShouldBe(0);
        priceList.UpdatedAt.ShouldBe(Now.AddDays(1));
    }

    [Fact]
    public void Duplicate_codes_are_rejected()
    {
        var priceList = PriceList.CreateDefault(Guid.NewGuid(), "EUR", Now);

        var error = Should.Throw<DomainValidationException>(() => priceList.ReplaceItems(
            [new PriceListItem("CONSULT", "A", 1), new PriceListItem("CONSULT", "B", 2)],
            Now));

        error.Errors.ShouldContainKey("items.code");
        priceList.Items.Count.ShouldBe(7);
    }

    [Fact]
    public void Negative_prices_bad_codes_and_empty_names_are_rejected()
    {
        var priceList = PriceList.CreateDefault(Guid.NewGuid(), "EUR", Now);

        var error = Should.Throw<DomainValidationException>(() => priceList.ReplaceItems(
            [new PriceListItem("CONSULT", "Consultation", -1), new PriceListItem("bad code", "", 10)],
            Now));

        error.Errors.Keys.ShouldBe(["items[0]", "items[1]"], ignoreOrder: true);
        error.Errors["items[0]"].ShouldBe([PriceListRules.UnitPriceError]);
        error.Errors["items[1]"].Length.ShouldBe(2);
    }

    [Theory]
    [InlineData("")]
    [InlineData("lower")]
    [InlineData("ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456")]
    public void Codes_must_be_short_upper_case_words(string code)
    {
        Should.Throw<DomainValidationException>(() => PriceListRules.Validate([new PriceListItem(code, "Item", 1)]))
            .Errors.ShouldContainKey("items[0]");
    }

    [Fact]
    public void Too_many_items_are_rejected()
    {
        var items = Enumerable.Range(0, PriceListRules.MaxItems + 1)
            .Select(index => new PriceListItem($"CODE_{index}", "Item", 1))
            .ToList();

        Should.Throw<DomainValidationException>(() => PriceListRules.Validate(items)).Errors.ShouldContainKey("items");
    }

    [Fact]
    public void Missing_codes_fall_back_to_the_default_price()
    {
        var priceList = PriceList.CreateDefault(Guid.NewGuid(), "EUR", Now);
        priceList.ReplaceItems([new PriceListItem("XRAY", "X-ray", 9000)], Now);

        priceList.ItemFor(PriceCodes.Vaccine).UnitPriceCents.ShouldBe(DefaultPriceList.VaccineCents);
        priceList.ItemFor("UNKNOWN").UnitPriceCents.ShouldBe(0);
        priceList.FindItem(PriceCodes.Vaccine).ShouldBeNull();
    }

    [Fact]
    public void Line_spec_from_price_list_uses_item_name_and_price()
    {
        var priceList = PriceList.CreateDefault(Guid.NewGuid(), "EUR", Now);

        var spec = InvoiceLineSpec.FromPriceList(priceList, PriceCodes.Vaccine, description: "Rabies", sourceKey: "r1");

        spec.ShouldBe(new InvoiceLineSpec(PriceCodes.Vaccine, "Rabies", 1, 3500, "r1"));
    }

    [Fact]
    public void The_clinic_chooses_its_currency_from_the_supported_list()
    {
        var priceList = PriceList.CreateForClinic(Guid.CreateVersion7(), "North Paws", "Europe/Belgrade", Now);
        priceList.Currency.ShouldBe("EUR");

        priceList.ChangeCurrency("RSD", Now.AddDays(1));

        priceList.Currency.ShouldBe("RSD");
        priceList.UpdatedAt.ShouldBe(Now.AddDays(1));
        Should.Throw<DomainValidationException>(() => priceList.ChangeCurrency("XXX", Now)).Errors.Keys.ShouldBe(["currency"]);
    }
}
