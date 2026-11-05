namespace Billing.Contracts.PriceLists;

public static class PriceListLimits
{
    public const int Items = 200;
    public const int Code = 32;
    public const string CodePattern = "^[A-Z0-9_]+$";
    public const int Name = 120;
    public const long UnitPriceCents = 100_000_000;
}
