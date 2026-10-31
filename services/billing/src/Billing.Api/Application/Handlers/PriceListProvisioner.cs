using Billing.Api.Application.Persistence;
using Billing.Api.Domain;

namespace Billing.Api.Application.Handlers;

public sealed class PriceListProvisioner(IBillingStore store)
{
    public async Task<PriceList> EnsureForClinicAsync(
        Guid clinicId,
        string clinicTimezone,
        DateTimeOffset at,
        CancellationToken cancellationToken)
    {
        var existing = await store.PriceLists.FindByClinicAsync(clinicId, cancellationToken);
        if (existing is not null)
        {
            return existing;
        }

        var created = PriceList.CreateDefault(clinicId, ClinicCurrency.FromTimezone(clinicTimezone), at);
        store.PriceLists.Add(created);
        return created;
    }
}
