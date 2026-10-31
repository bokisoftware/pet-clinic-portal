using Billing.Api.Domain;

namespace Billing.Api.Application.Persistence;

public interface IPriceListRepository
{
    Task<PriceList?> FindByClinicAsync(Guid clinicId, CancellationToken cancellationToken);

    void Add(PriceList priceList);
}
