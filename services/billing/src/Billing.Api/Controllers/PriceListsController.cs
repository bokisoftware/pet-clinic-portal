using System.Net.Mime;
using Billing.Api.Auth;
using Billing.Api.Routing;
using Billing.Core.Dtos;
using Billing.Core.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Billing.Api.Controllers;

[Tags("Price list")]
public sealed class PriceListsController(PriceListService priceLists) : BillingControllerBase
{
    [HttpGet(ApiRoutes.PriceList, Name = OperationNames.GetPriceList)]
    [Authorize(Policy = BillingPolicies.ClinicReporting)]
    [ProducesResponseType<PriceListResponse>(StatusCodes.Status200OK, MediaTypeNames.Application.Json)]
    public async Task<ActionResult<PriceListResponse>> GetPriceList(Guid? clinicId, CancellationToken cancellationToken) =>
        (await priceLists.GetForAsync(User.ToCaller(), clinicId, cancellationToken)).ToResponse();

    [HttpPut(ApiRoutes.PriceList, Name = OperationNames.ReplacePriceList)]
    [Authorize(Policy = BillingPolicies.ClinicManager)]
    [Consumes(MediaTypeNames.Application.Json)]
    [ProducesResponseType<PriceListResponse>(StatusCodes.Status200OK, MediaTypeNames.Application.Json)]
    public async Task<ActionResult<PriceListResponse>> ReplacePriceList(ReplacePriceListRequest request, CancellationToken cancellationToken) =>
        (await priceLists.ReplaceForAsync(User.ToCaller(), request.ToCommand(), cancellationToken)).ToResponse();
}
