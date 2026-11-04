using Billing.Domain.PriceLists;

namespace Billing.Application.PriceLists;

public interface IPriceListRepository
{
    Task<PriceList?> FindByClinicAsync(Guid clinicId, CancellationToken cancellationToken);

    void Add(PriceList priceList);
}
