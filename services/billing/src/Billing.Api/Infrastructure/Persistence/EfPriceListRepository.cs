using Billing.Api.Application.Persistence;
using Billing.Api.Domain;
using Microsoft.EntityFrameworkCore;

namespace Billing.Api.Infrastructure.Persistence;

internal sealed class EfPriceListRepository(BillingDbContext db) : IPriceListRepository
{
    public async Task<PriceList?> FindByClinicAsync(Guid clinicId, CancellationToken cancellationToken) =>
        db.PriceLists.Local.FirstOrDefault(priceList => priceList.ClinicId == clinicId)
        ?? await db.PriceLists.FirstOrDefaultAsync(priceList => priceList.ClinicId == clinicId, cancellationToken);

    public void Add(PriceList priceList) => db.PriceLists.Add(priceList);
}
