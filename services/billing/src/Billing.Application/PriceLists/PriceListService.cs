using Billing.Application.Persistence;
using Billing.Domain.PriceLists;

namespace Billing.Application.PriceLists;

public sealed class PriceListService(IBillingStore store, TimeProvider timeProvider)
{
    public async Task<PriceList> GetAsync(Guid clinicId, CancellationToken cancellationToken) =>
        await store.PriceLists.FindByClinicAsync(clinicId, cancellationToken)
        ?? PriceList.CreateForClinic(clinicId, null, null, timeProvider.GetUtcNow());

    public async Task<PriceList> ReplaceItemsAsync(
        Guid clinicId,
        IReadOnlyList<PriceListItem> items,
        string? currency,
        CancellationToken cancellationToken)
    {
        var now = timeProvider.GetUtcNow();
        var existing = await store.PriceLists.FindByClinicAsync(clinicId, cancellationToken);
        var priceList = existing ?? PriceList.CreateForClinic(clinicId, null, null, now);
        priceList.ReplaceItems(items, now);
        if (currency is not null)
        {
            priceList.ChangeCurrency(currency, now);
        }

        if (existing is null)
        {
            store.PriceLists.Add(priceList);
        }

        await store.SaveChangesAsync(cancellationToken);
        return priceList;
    }
}
