using Billing.Application.Persistence;
using Billing.Domain.PriceLists;

namespace Billing.Application.PriceLists;

public sealed class PriceListProvisioner(IBillingStore store)
{
    public async Task<PriceList> EnsureForClinicAsync(
        Guid clinicId,
        string? clinicName,
        string? clinicTimezone,
        DateTimeOffset at,
        CancellationToken cancellationToken)
    {
        var existing = await store.PriceLists.FindByClinicAsync(clinicId, cancellationToken);
        if (existing is null)
        {
            var created = PriceList.CreateForClinic(clinicId, clinicName, clinicTimezone, at);
            store.PriceLists.Add(created);
            return created;
        }

        existing.UpdateClinic(clinicName, clinicTimezone);
        if (!existing.CurrencyMatchesTimezone()
            && !await store.Invoices.AnyForClinicAsync(clinicId, cancellationToken))
        {
            existing.AlignCurrencyWithTimezone();
        }

        return existing;
    }
}
