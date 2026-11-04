using Billing.Application.PriceLists;
using Billing.Domain.PriceLists;
using Microsoft.EntityFrameworkCore;

namespace Billing.Infrastructure.Persistence.Repositories;

internal sealed class EfPriceListRepository(BillingDbContext db) : IPriceListRepository
{
    public async Task<PriceList?> FindByClinicAsync(Guid clinicId, CancellationToken cancellationToken) =>
        db.PriceLists.Local.FirstOrDefault(priceList => priceList.ClinicId == clinicId)
        ?? await db.PriceLists.FirstOrDefaultAsync(priceList => priceList.ClinicId == clinicId, cancellationToken);

    public void Add(PriceList priceList) => db.PriceLists.Add(priceList);
}
