using System.Security.Claims;
using Billing.Api.Auth;
using Billing.Api.Mapping;
using Billing.Application.Invoices;
using Billing.Application.PriceLists;
using Billing.Contracts.PriceLists;
using Billing.Domain;
using Billing.Domain.PriceLists;
using Microsoft.AspNetCore.Http.HttpResults;

namespace Billing.Api.Endpoints;

public static class PriceListEndpoints
{
    public static RouteGroupBuilder MapPriceListEndpoints(this RouteGroupBuilder api)
    {
        ArgumentNullException.ThrowIfNull(api);
        var priceList = api.MapGroup("/price-list").WithTags("Price list");
        priceList.MapGet("/", GetPriceListAsync)
            .WithName("GetPriceList")
            .RequireAuthorization(BillingPolicies.ClinicReporting);
        priceList.MapPut("/", ReplacePriceListAsync)
            .WithName("ReplacePriceList")
            .RequireAuthorization(BillingPolicies.ClinicStaff);
        return api;
    }

    private static async Task<Ok<PriceListResponse>> GetPriceListAsync(
        ClaimsPrincipal user,
        PriceListService priceLists,
        Guid? clinicId,
        CancellationToken cancellationToken)
    {
        var clinic = InvoiceVisibility.ClinicScope(user.ToCaller(), clinicId)
            ?? throw new DomainValidationException("clinicId", "Give the clinicId of the price list.");
        var priceList = await priceLists.GetAsync(clinic, cancellationToken);
        return TypedResults.Ok(priceList.ToResponse());
    }

    private static async Task<Ok<PriceListResponse>> ReplacePriceListAsync(
        ReplacePriceListRequest request,
        ClaimsPrincipal user,
        PriceListService priceLists,
        CancellationToken cancellationToken)
    {
        var caller = user.ToCaller();
        if (request.Items is null)
        {
            throw new DomainValidationException("items", "Give the full list of price list items.");
        }

        var items = request.Items
            .Select(item => new PriceListItem(item.Code?.Trim() ?? string.Empty, item.Name?.Trim() ?? string.Empty, item.UnitPriceCents))
            .ToList();
        var priceList = await priceLists.ReplaceItemsAsync(caller.ClinicId!.Value, items, cancellationToken);
        return TypedResults.Ok(priceList.ToResponse());
    }
}
