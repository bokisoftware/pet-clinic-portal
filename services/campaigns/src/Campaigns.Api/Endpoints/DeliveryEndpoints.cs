using System.Security.Claims;
using Campaigns.Api.Auth;
using Campaigns.Application.Tracking;
using Campaigns.Contracts.Deliveries;
using Microsoft.AspNetCore.Http.HttpResults;

namespace Campaigns.Api.Endpoints;

public static class DeliveryEndpoints
{
    public static RouteGroupBuilder MapDeliveryEndpoints(this RouteGroupBuilder api)
    {
        ArgumentNullException.ThrowIfNull(api);
        api.MapPost("/v1/deliveries/{id:guid}/click", ClickAsync)
            .WithTags("Deliveries")
            .WithName("recordDeliveryClick")
            .RequireAuthorization(CampaignsPolicies.AnyUser);
        return api;
    }

    private static async Task<NoContent> ClickAsync(
        Guid id,
        DeliveryClickRequest? request,
        ClaimsPrincipal user,
        TrackingService service,
        CancellationToken cancellationToken)
    {
        await service.RecordInAppClickAsync(user.ToCaller(), id, request?.Link, cancellationToken);
        return TypedResults.NoContent();
    }
}
