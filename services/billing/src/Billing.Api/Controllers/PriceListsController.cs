using System.Net.Mime;
using Billing.Api.Auth;
using Billing.Api.Mapping;
using Billing.Api.Routing;
using Billing.Application.Invoices;
using Billing.Application.PriceLists;
using Billing.Contracts.PriceLists;
using Billing.Domain;
using Billing.Domain.PriceLists;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Billing.Api.Controllers;

[Tags("Price list")]
public sealed class PriceListsController(PriceListService priceLists) : BillingControllerBase
{
    [HttpGet(ApiRoutes.PriceList, Name = OperationNames.GetPriceList)]
    [Authorize(Policy = BillingPolicies.ClinicReporting)]
    [ProducesResponseType<PriceListResponse>(StatusCodes.Status200OK, MediaTypeNames.Application.Json)]
    public async Task<ActionResult<PriceListResponse>> GetPriceList(Guid? clinicId, CancellationToken cancellationToken)
    {
        var clinic = InvoiceVisibility.ClinicScope(User.ToCaller(), clinicId)
            ?? throw new DomainValidationException("clinicId", "Give the clinicId of the price list.");
        var priceList = await priceLists.GetAsync(clinic, cancellationToken);
        return priceList.ToResponse();
    }

    [HttpPut(ApiRoutes.PriceList, Name = OperationNames.ReplacePriceList)]
    [Authorize(Policy = BillingPolicies.ClinicManager)]
    [Consumes(MediaTypeNames.Application.Json)]
    [ProducesResponseType<PriceListResponse>(StatusCodes.Status200OK, MediaTypeNames.Application.Json)]
    public async Task<ActionResult<PriceListResponse>> ReplacePriceList(ReplacePriceListRequest request, CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(request);
        var caller = User.ToCaller();
        if (request.Items is null)
        {
            throw new DomainValidationException("items", "Give the full list of price list items.");
        }

        var items = request.Items
            .Select(item => new PriceListItem(item.Code?.Trim() ?? string.Empty, item.Name?.Trim() ?? string.Empty, item.UnitPriceCents))
            .ToList();
        var priceList = await priceLists.ReplaceItemsAsync(caller.ClinicId!.Value, items, request.Currency, cancellationToken);
        return priceList.ToResponse();
    }
}
