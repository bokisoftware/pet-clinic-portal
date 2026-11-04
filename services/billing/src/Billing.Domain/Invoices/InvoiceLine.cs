namespace Billing.Domain.Invoices;

public sealed class InvoiceLine
{
    private InvoiceLine()
    {
        Description = string.Empty;
    }

    internal InvoiceLine(Guid id, int position, InvoiceLineSpec spec)
    {
        Id = id;
        Position = position;
        Code = spec.Code;
        Description = spec.Description.Trim();
        Quantity = spec.Quantity;
        UnitPriceCents = spec.UnitPriceCents;
        SourceKey = spec.SourceKey;
    }

    public Guid Id { get; private set; }

    public int Position { get; private set; }

    public string? Code { get; private set; }

    public string Description { get; private set; }

    public int Quantity { get; private set; }

    public long UnitPriceCents { get; private set; }

    public string? SourceKey { get; private set; }

    public long TotalCents => Quantity * UnitPriceCents;
}
