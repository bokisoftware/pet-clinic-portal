using Billing.Api.Application.Persistence;
using Billing.Api.Domain;

namespace Billing.Api.Application.PriceLists;

public sealed class PriceListService(IBillingStore store, TimeProvider timeProvider)
{
    public async Task<PriceList> GetAsync(Guid clinicId, CancellationToken cancellationToken) =>
        await store.PriceLists.FindByClinicAsync(clinicId, cancellationToken)
        ?? PriceList.CreateDefault(clinicId, ClinicCurrency.Euro, timeProvider.GetUtcNow());

    public async Task<PriceList> ReplaceItemsAsync(
        Guid clinicId,
        IReadOnlyList<PriceListItem> items,
        CancellationToken cancellationToken)
    {
        var now = timeProvider.GetUtcNow();
        var priceList = await store.PriceLists.FindByClinicAsync(clinicId, cancellationToken);
        if (priceList is null)
        {
            priceList = PriceList.CreateDefault(clinicId, ClinicCurrency.Euro, now);
            priceList.ReplaceItems(items, now);
            store.PriceLists.Add(priceList);
        }
        else
        {
            priceList.ReplaceItems(items, now);
        }

        await store.SaveChangesAsync(cancellationToken);
        return priceList;
    }
}
