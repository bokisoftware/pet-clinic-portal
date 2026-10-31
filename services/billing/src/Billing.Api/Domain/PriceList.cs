namespace Billing.Api.Domain;

public sealed class PriceList
{
    private readonly List<PriceListItem> _items = [];

    private PriceList()
    {
        Currency = string.Empty;
    }

    private PriceList(Guid id, Guid clinicId, string currency, DateTimeOffset createdAt)
    {
        Id = id;
        ClinicId = clinicId;
        Currency = currency;
        UpdatedAt = createdAt;
    }

    public Guid Id { get; private set; }

    public Guid ClinicId { get; private set; }

    public string Currency { get; private set; }

    public string? ClinicName { get; private set; }

    public DateTimeOffset UpdatedAt { get; private set; }

    public IReadOnlyList<PriceListItem> Items => _items;

    public static PriceList CreateDefault(Guid clinicId, string currency, DateTimeOffset createdAt, string? clinicName = null)
    {
        var priceList = new PriceList(Guid.CreateVersion7(createdAt), clinicId, currency, createdAt)
        {
            ClinicName = Domain.ClinicName.Normalize(clinicName),
        };
        priceList._items.AddRange(DefaultPriceList.CreateItems());
        return priceList;
    }

    public void RenameClinic(string? clinicName)
    {
        var normalized = Domain.ClinicName.Normalize(clinicName);
        if (normalized is not null)
        {
            ClinicName = normalized;
        }
    }

    public PriceListItem ItemFor(string code) =>
        _items.FirstOrDefault(item => item.Code == code) ?? DefaultPriceList.ItemFor(code);

    public PriceListItem? FindItem(string code) => _items.FirstOrDefault(item => item.Code == code);

    public void ReplaceItems(IReadOnlyList<PriceListItem> items, DateTimeOffset updatedAt)
    {
        PriceListRules.Validate(items);
        _items.Clear();
        _items.AddRange(items);
        UpdatedAt = updatedAt;
    }
}
