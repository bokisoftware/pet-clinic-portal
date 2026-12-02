using Billing.Core.Entities;
using Billing.Core.Interfaces;
using Billing.Core.Models;
using PetPortal.Primitives;

namespace Billing.Core.Services;

public sealed class PriceListService(IBillingStore store, TimeProvider timeProvider)
{
    public async Task<PriceList> GetForAsync(Caller caller, Guid? requestedClinicId, CancellationToken cancellationToken)
    {
        var clinicId = InvoiceAccess.ReportingClinic(caller, requestedClinicId)
            ?? throw new DomainValidationException("clinicId", "Give the clinicId of the price list.");
        return await GetAsync(clinicId, cancellationToken);
    }

    public async Task<PriceList> GetAsync(Guid clinicId, CancellationToken cancellationToken) =>
        await store.PriceLists.FindByClinicAsync(clinicId, cancellationToken)
        ?? PriceList.CreateForClinic(clinicId, null, null, timeProvider.GetUtcNow());

    public Task<PriceList> ReplaceForAsync(Caller caller, ReplacePriceListCommand command, CancellationToken cancellationToken)
    {
        if (caller.Role != CallerRole.Vet || !caller.IsManager || caller.ClinicId is not { } clinicId)
        {
            throw new ResourceNotFoundException("The clinic was not found.");
        }

        if (command.Items is null)
        {
            throw new DomainValidationException("items", "Give the full list of price list items.");
        }

        var items = command.Items
            .Select(item => new PriceListItem(item.Code?.Trim() ?? string.Empty, item.Name?.Trim() ?? string.Empty, item.UnitPriceCents))
            .ToList();
        return ReplaceItemsAsync(clinicId, items, command.Currency, cancellationToken);
    }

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

        return existing;
    }
}
