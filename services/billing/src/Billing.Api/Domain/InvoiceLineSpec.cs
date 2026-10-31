namespace Billing.Api.Domain;

public sealed record InvoiceLineSpec(
    string? Code,
    string Description,
    int Quantity,
    long UnitPriceCents,
    string? SourceKey = null)
{
    public const int MaxDescriptionLength = 200;
    public const int MaxQuantity = 1000;

    public static InvoiceLineSpec FromPriceList(
        PriceList priceList,
        string code,
        int quantity = 1,
        string? description = null,
        string? sourceKey = null)
    {
        ArgumentNullException.ThrowIfNull(priceList);
        var item = priceList.ItemFor(code);
        return new InvoiceLineSpec(item.Code, description ?? item.Name, quantity, item.UnitPriceCents, sourceKey);
    }

    public void Validate()
    {
        var errors = new Dictionary<string, string[]>();
        if (string.IsNullOrWhiteSpace(Description) || Description.Length > MaxDescriptionLength)
        {
            errors["description"] = [$"Description must be 1 to {MaxDescriptionLength} characters."];
        }

        if (Quantity is < 1 or > MaxQuantity)
        {
            errors["quantity"] = [$"Quantity must be between 1 and {MaxQuantity}."];
        }

        if (UnitPriceCents is < 0 or > PriceListRules.MaxUnitPriceCents)
        {
            errors["unitPriceCents"] = ["Unit price must be zero or more."];
        }

        if (errors.Count > 0)
        {
            throw new DomainValidationException(errors);
        }
    }
}
