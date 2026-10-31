using Billing.Api.Application.Persistence;
using Billing.Api.Domain;

namespace Billing.Api.Application.Handlers;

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
            var created = PriceList.CreateDefault(
                clinicId,
                ClinicCurrency.FromTimezone(clinicTimezone),
                at,
                clinicName,
                clinicTimezone);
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
