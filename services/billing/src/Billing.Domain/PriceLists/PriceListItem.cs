namespace Billing.Domain.PriceLists;

public sealed class PriceListItem
{
    private PriceListItem()
    {
        Code = string.Empty;
        Name = string.Empty;
    }

    public PriceListItem(string code, string name, long unitPriceCents)
    {
        Code = code;
        Name = name;
        UnitPriceCents = unitPriceCents;
    }

    public string Code { get; private set; }

    public string Name { get; private set; }

    public long UnitPriceCents { get; private set; }
}
