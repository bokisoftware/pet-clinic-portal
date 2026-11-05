using Billing.Contracts.PriceLists;
using Billing.Domain.PriceLists;

namespace Billing.Api.Tests.Contracts;

public sealed class PriceListLimitsTests
{
    [Fact]
    public void The_published_limits_are_the_limits_the_domain_enforces()
    {
        PriceListLimits.Items.ShouldBe(PriceListRules.MaxItems);
        PriceListLimits.Code.ShouldBe(PriceListRules.MaxCodeLength);
        PriceListLimits.CodePattern.ShouldBe(PriceListRules.CodePatternText);
        PriceListLimits.Name.ShouldBe(PriceListRules.MaxNameLength);
        PriceListLimits.UnitPriceCents.ShouldBe(PriceListRules.MaxUnitPriceCents);
    }
}
