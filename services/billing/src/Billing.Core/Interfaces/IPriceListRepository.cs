using Billing.Core.Entities;

namespace Billing.Core.Interfaces;

public interface IPriceListRepository
{
    Task<PriceList?> FindByClinicAsync(Guid clinicId, CancellationToken cancellationToken);

    void Add(PriceList priceList);
}
